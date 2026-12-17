import {execFile} from 'node:child_process';
import assert from 'node:assert/strict';
import {beginEvidence, reportPath} from './release-evidence.mjs';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {promisify} from 'node:util';
import {chromium} from 'playwright-core';

const run = promisify(execFile);
const chrome = 'com.android.chrome';
const devices = [
  {name: 'samsung-s24', serialEnv: 'STEPWORKS_S24_SERIAL', port: 9223, launcher: 'com.sec.android.app.launcher'},
  {name: 'seeker', serialEnv: 'STEPWORKS_SEEKER_SERIAL', port: 9224, launcher: 'com.android.launcher3', allowProcessSocket: true},
];

export class PhoneUnavailable extends Error {}

function localSerials() {
  try {
    return JSON.parse(readFileSync(new URL('./phone-serials.local', import.meta.url), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error('Cannot read scripts/phone-serials.local as JSON');
  }
}

export function selectedPhones(args = process.argv.slice(2), env = process.env) {
  const flags = args.filter(arg => arg === '--device' || arg.startsWith('--device='));
  const selected = devices.filter(device => !flags.length || flags[0] === `--device=${device.name}`);
  if (!selected.length || flags.length > 1) throw new Error('Use --device=samsung-s24 or --device=seeker');
  let local;
  return selected.map(device => {
    const serial = env[device.serialEnv] ?? (local ??= localSerials())?.[device.name];
    return {...device, serial: typeof serial === 'string' ? serial.trim() : ''};
  });
}

export function selectedPhoneGames(catalog, args = process.argv.slice(2)) {
  const flags = args.filter(arg => arg === '--games' || arg.startsWith('--games='));
  if (flags.length === 0) return null;
  const games = flags[0].slice('--games='.length).split(',');
  const known = new Set(catalog.map(game => game.id));
  if (flags.length !== 1 || new Set(games).size !== games.length || games.some(id => !known.has(id))) {
    throw new Error('Use --games=game-id,another-game-id with unique catalog IDs');
  }
  return games;
}

export async function runPhoneChecks(check, base) {
  for (const device of selectedPhones()) {
    try {
      const result = await check(device, base);
      if (result.failures.length) process.exitCode = 1;
    } catch (error) {
      console.error(`${device.name}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

async function adb(device, ...args) {
  if (!device.serial) {
    throw new PhoneUnavailable(`Set ${device.serialEnv} or configure "${device.name}" in scripts/phone-serials.local`);
  }
  return (await run('adb', ['-s', device.serial, ...args], {timeout: 8000, windowsHide: true})).stdout;
}

const phoneIO = {
  shell: (device, ...args) => adb(device, 'shell', ...args),
  readUi: device => adb(device, 'exec-out', 'uiautomator', 'dump', '/dev/tty'),
  reverse: (device, ...args) => adb(device, 'reverse', ...args),
  forward: (device, ...args) => adb(device, 'forward', ...args),
  readVersion: endpoint => fetch(endpoint, {signal: AbortSignal.timeout(2500)}).then(res => res.json()),
  connect: url => chromium.connectOverCDP(url),
};

async function devToolsUrl(port, readVersion, retryMs) {
  const endpoint = `http://127.0.0.1:${port}/json/version`;
  const deadline = Date.now() + retryMs;
  do {
    try {
      const info = await readVersion(endpoint);
      if (typeof info?.webSocketDebuggerUrl === 'string' && info.webSocketDebuggerUrl) {
        return info.webSocketDebuggerUrl;
      }
    } catch {
      // Chrome may not yet be accepting connections after its activity opens.
    }
    if (Date.now() >= deadline) break;
    await delay(300);
  } while (Date.now() < deadline);
  return null;
}

async function foreground(device, shell) {
  const launchState = await shell(device, 'dumpsys', 'activity', 'activities');
  const activities = launchState.matchAll(/(?:topResumedActivity|mResumedActivity|ResumedActivity)(?:=|:\s*)ActivityRecord\{[^\n]*?\bu\d+\s+([^/\s]+)\//g);
  const packages = new Set(Array.from(activities, activity => activity[1]));
  // Android can report more than one resumed activity. Any other package blocks input.
  return packages.size ? [...packages].join(', ') : undefined;
}

function oneTimeCameraButton(tree, origin) {
  const requestText = [origin, new URL(origin).host].map(address => `${address} wants to use your camera`);
  const stack = [];
  const dialogs = [];
  for (const [tag] of tree.matchAll(/<\/?node\b[^>]*>/g)) {
    if (tag.startsWith('</')) {
      stack.pop();
      continue;
    }
    const attrs = Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), ([, key, value]) => [key, value]));
    let dialog = stack.at(-1);
    if (attrs.package === chrome && attrs['resource-id'] === `${chrome}:id/modal_dialog_view`) {
      dialog = { camera: false, buttons: [] };
      dialogs.push(dialog);
    }
    if (!tag.endsWith('/>')) stack.push(dialog);
    if (!dialog || attrs.package !== chrome) continue;
    const label = attrs.text?.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
    if (requestText.includes(label)) dialog.camera = true;
    if (label === 'Allow this time' && attrs.class === 'android.widget.Button' &&
      attrs.clickable === 'true' && attrs.enabled === 'true') {
      const bounds = attrs.bounds?.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/);
      if (!bounds) continue;
      const [left, top, right, bottom] = bounds.slice(1).map(Number);
      if (left < right && top < bottom) {
        dialog.buttons.push([Math.floor((left + right) / 2), Math.floor((top + bottom) / 2)]);
      }
    }
  }
  if (dialogs.length === 1 && dialogs[0].camera && dialogs[0].buttons.length === 1) {
    return dialogs[0].buttons[0];
  }
  return null;
}

export async function acquirePhoneSession(device, base, {shell, readUi, reverse, forward, readVersion, connect} = phoneIO) {
  const {name, launcher, port, allowProcessSocket} = device;
  const unavailable = detail => new PhoneUnavailable(`${name} unavailable: ${detail}`);
  const requireHome = async () => {
    const active = await foreground(device, shell);
    if (active !== launcher) throw unavailable(`foreground is ${active ?? 'unknown'}`);
  };
  await requireHome();
  const rows = output => output.trim().split(/\r?\n/).map(line => line.trim().split(/\s+/));
  const reverseRows = rows(await reverse(device, '--list'));
  if (!reverseRows.some(([, local, remote]) => local === 'tcp:4787' && remote === 'tcp:4787')) {
    throw unavailable('expected ADB reverse tcp:4787 tcp:4787');
  }
  const standard = rows(await forward(device, '--list')).some(([serial, local, remote]) =>
    serial === device.serial && local === 'tcp:'+port && remote === 'localabstract:chrome_devtools_remote');
  if (!standard && !allowProcessSocket) {
    throw unavailable('expected ADB forward tcp:'+port+' localabstract:chrome_devtools_remote');
  }
  await requireHome();
  await shell(device, 'input', 'keyevent', 'KEYCODE_WAKEUP');
  await requireHome();

  const origin = new URL(base).origin;
  const token = randomUUID();
  const seed = `${origin}/?stepworks-phone-qa=${token}`;
  let browser, context, page, temporaryPort;
  let openedSeed = false;
  let usedOneTimeCamera = false;

  function isAtOrigin(candidate) {
    try { return new URL(candidate.url()).origin === origin; }
    catch { return false; }
  }

  async function checkForeground() {
    const active = await foreground(device, shell);
    if (active !== chrome) throw unavailable(`foreground changed to ${active ?? 'unknown'}`);
    if (!isAtOrigin(page) || await page.evaluate(() => document.visibilityState) !== 'visible') {
      throw unavailable('test tab is no longer the active Chrome page');
    }
  }

  async function startCamera(requestAccess) {
    await checkForeground();
    const { pageOrigin, state } = await page.evaluate(async () => ({
      pageOrigin: location.origin,
      state: (await navigator.permissions.query({ name: 'camera' })).state,
    }));
    if (pageOrigin !== origin) throw unavailable('camera request origin changed');
    if (state !== 'prompt' && state !== 'granted') {
      throw new Error(`Chrome camera permission is ${state} for ${origin}`);
    }
    await requestAccess();
    if (state === 'prompt') {
      await checkForeground();
      const button = oneTimeCameraButton(await readUi(device), origin);
      if (!button) throw new Error(`Chrome did not show an identifiable one-time camera prompt for ${origin}`);
      await checkForeground();
      if (context.pages().some(candidate => candidate !== page && isAtOrigin(candidate))) {
        throw new Error(`Another Chrome page is already using the camera test origin ${origin}`);
      }
      usedOneTimeCamera = true;
      await shell(device, 'input', 'tap', ...button.map(String));
    }
    return state;
  }

  async function markedPageIsForeground() {
    if (await foreground(device, shell) !== chrome) return false;
    const address = seed.replace(/^https?:\/\//, '');
    const tree = await readUi(device);
    return tree.includes('text="Stepworks"') &&
      (tree.includes(`text="${address}"`) || tree.includes(`text="${seed}"`)) &&
      await foreground(device, shell) === chrome;
  }

  async function close() {
    const failures = [];
    try {
      if (page) {
        await checkForeground();
        await shell(device, 'input', 'keyevent', 'KEYCODE_HOME');
      } else if (openedSeed && await markedPageIsForeground()) {
        await shell(device, 'input', 'keyevent', 'KEYCODE_HOME');
      }
    } catch (error) {
      if (!(error instanceof PhoneUnavailable)) failures.push(`return Home: ${error.message}`);
    }
    try {
      if (page && isAtOrigin(page)) await page.close();
      if (usedOneTimeCamera && context.pages().some(isAtOrigin)) {
        failures.push(`a page is still open at the one-time camera origin ${origin}`);
      }
    } catch (error) {
      failures.push(`close test tab: ${error.message}`);
    }
    try {
      await browser?.close();
    } catch (error) {
      failures.push(`disconnect Chrome: ${error.message}`);
    }
    try {
      if (temporaryPort) await forward(device, '--remove', `tcp:${temporaryPort}`);
    } catch (error) {
      failures.push(`remove ADB forward: ${error.message}`);
    }
    if (failures.length) throw new Error(`Phone cleanup failed. ${failures.join('. ')}`);
  }

  try {
    // pidof alone cannot distinguish absence from a failed command or a restricted process list.
    let startup = 'unknown';
    try {
      const names = (await shell(device, 'ps', '-A', '-o', 'NAME')).split(/\s+/);
      if (names.includes(chrome)) startup = 'warm';
      else if (['NAME','init','system_server'].every(name => names.includes(name))) startup = 'cold';
    } catch { /* Incomplete process evidence cannot establish cold startup. */ }
    await requireHome();
    await shell(device, 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', seed, '-p', chrome,
      '--es', 'com.android.browser.application_id', `stepworks.phone.qa.${token}`);
    openedSeed = true;
    let socket = standard && await devToolsUrl(port, readVersion, allowProcessSocket ? 0 : 12000);
    if (!socket && allowProcessSocket) {
      if (!await markedPageIsForeground()) throw unavailable('cannot verify the marked Chrome test tab');
      const pid = (await shell(device, 'pidof', chrome)).trim();
      if (!/^\d+$/.test(pid)) throw unavailable('Chrome did not report a unique process ID');
      if (await foreground(device, shell) !== chrome) throw unavailable('Chrome lost foreground during DevTools setup');
      const mappedPort = (await forward(device, 'tcp:0', `localabstract:chrome_devtools_remote_${pid}`)).trim();
      if (!/^[1-9]\d{0,4}$/.test(mappedPort) || Number(mappedPort) > 65535) {
        throw unavailable('ADB did not return the temporary DevTools port');
      }
      temporaryPort = mappedPort;
      socket = await devToolsUrl(temporaryPort, readVersion, 12000);
    }
    if (!socket) throw unavailable('Chrome DevTools did not respond');
    browser = await connect(socket);
    context = browser.contexts()[0];
    const pageDeadline = Date.now() + 8000;
    while (!page && Date.now() < pageDeadline) {
      page = context.pages().find(candidate => candidate.url() === seed);
      if (!page) await delay(120);
    }
    if (!page) throw unavailable('marked Stepworks test tab did not open');
    await checkForeground();
    if (startup === 'cold') {
      try {
        if (!/^\d+$/.test((await shell(device, 'pidof', chrome)).trim())) startup = 'unknown';
      } catch { startup = 'unknown'; }
    }
    return {browser, context, page, checkForeground, startCamera, close, seed, startup};
  } catch (error) {
    try {
      await close();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], `${error.message}. ${cleanupError.message}`);
    }
    throw error;
  }
}

export async function assertPlayable(page) {
  assert.equal(await page.locator('[data-stage-error]').count(), 0, 'Stage failed');
}

// Inspect the navigation launched by Android. A successful retry cannot repair a failed startup.
export async function verifyMarkedLibrary({seed,page,checkForeground}, catalog) {
  await checkForeground();
  assert.equal(page.url(), seed);
  await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
  await assertPlayable(page);
  const titles = await page.locator('li [data-slot="card-title"]').allTextContents();
  assert.deepEqual(titles.sort(), catalog.map(game => game.title).sort());
  assert.equal(await page.locator('li button').count(), catalog.length);
  const {errors,type,resources} = await page.evaluate(() => {
    const [navigation] = performance.getEntriesByType('navigation');
    const assets = performance.getEntriesByType('resource').filter(entry =>
      /\.(js|css)$/.test(new URL(entry.name).pathname));
    return {
      errors: window.__phoneErrors,
      type: navigation.type,
      resources: [navigation,...assets].map(entry => ({
        url:entry.name, digest:entry.serverTiming.find(metric => metric.name === 'stepworks')?.description,
      })),
    };
  });
  assert.equal(errors, 0, 'Missing early observer or early page failure');
  assert.equal(type, 'navigate', 'Expected first marked navigation');
  assert.equal(resources[0].url, seed);
  const files = {};
  for (const [index,{url,digest}] of resources.entries()) {
    const address = new URL(url);
    assert.equal(address.origin, new URL(seed).origin);
    const file = index === 0 ? 'index.html' : address.pathname.slice(1);
    assert.match(file, /^(index\.html|assets\/[\w.-]+\.(js|css))$/);
    assert.match(digest ?? '', /^[0-9a-f]{64}$/, 'Missing digest of loaded bytes: '+file);
    const bytes = await readFile(path.join(process.env.DIST_DIR || 'dist', file));
    assert.equal(digest, createHash('sha256').update(bytes).digest('hex'), 'Different phone bytes: '+file);
    files[file] = digest;
  }
  for (const ext of ['.js','.css']) {
    assert.ok(Object.keys(files).some(file => file.endsWith(ext)), 'Missing loaded '+ext);
  }
  return files;
}

export async function verifyRide(page, cdp, tap, checkForeground, captureRight) {
  const box = await page.locator('canvas').boundingBox();
  assert.ok(box);
  const touch = (type,x,y) => cdp.send('Input.dispatchTouchEvent',{
    type, touchPoints:x === undefined ? [] : [{x:box.x+x*box.width,y:box.y+y*box.height}],
  });
  const button = name => page.getByRole('button',{name,exact:true});
  const ride = page.locator('.wall-ui');
  for (const side of [1,-1]) {
    await checkForeground();
    const x = .5+side*.3;
    await touch('touchStart',x,.55);
    try {
      await page.waitForFunction(direction => {
        const state = document.querySelector('.wall-ui[data-phase="running"]')?.dataset;
        return Number(state?.distance)>1 && Number(state?.x)*direction>.2;
      },side,{timeout:10000});
      if (side === 1) {
        await touch('touchMove',x,.83);
        await page.getByText('Boost',{exact:true}).waitFor({timeout:2500});
        await captureRight?.();
      }
    } finally {
      await touch(side === 1 ? 'touchEnd' : 'touchCancel');
    }
    await waitForCenter(page);
  }
  await checkForeground();
  await tap(button('Pause'));
  await page.locator('.wall-ui[data-phase="paused"]').waitFor();
  const distance = Number(await ride.getAttribute('data-distance'));
  await page.waitForTimeout(300);
  assert.equal(Number(await ride.getAttribute('data-distance')),distance);
  await checkForeground();
  await tap(button('Resume'));
  await page.waitForFunction(before =>
    Number(document.querySelector('.wall-ui[data-phase="running"]')?.dataset.distance)>before+1,
    distance,{timeout:8000});
  await assertPlayable(page);
}

export async function waitForCenter(page) {
  await page.waitForFunction(() =>
    Math.abs(Number(document.querySelector('.wall-ui[data-phase="running"]')?.dataset.x))<.05,
    null,{timeout:4000});
}

export async function backToLibrary(page, tap) {
  await assertPlayable(page);
  await tap(page.getByRole('button',{name:'Back',exact:true}));
  await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
  assert.equal(new URL(page.url()).pathname,'/');
  await assertPlayable(page);
}

export async function verifyPhoneRun({device,base,catalog,dir,scope,games,kind}, run) {
  const evidence = await beginEvidence('http://127.0.0.1:4787');
  const file = reportPath(dir,device.name+'-'+kind+'-'+scope,evidence);
  const screenshots = file.slice(0,-5);
  await mkdir(dir,{recursive:true});
  await mkdir(screenshots);
  const failures = [];
  const report = {
    device:device.name,kind,scope,games,screenshots,failures,
    artifactSha256:evidence.artifactSha256,runtimeSha256:evidence.runtimeSha256,
  };
  let session;
  try {
    session = await acquirePhoneSession(device,base);
    const {browser,page,startup} = session;
    report.browser = browser.version();
    report.startup = startup;
    page.on('pageerror',error => failures.push({label:'page error',error:error.message}));
    report.loadedSha256 = await verifyMarkedLibrary(session,catalog);
    if (kind === 'verification' && startup !== 'cold') {
      failures.push({label:'cold startup',error:'Chrome process state was '+startup});
    }
    await run(session,report,screenshots);
  } catch (error) {
    failures.push({label:'phone verification',error:error.message});
  } finally {
    try { await session?.close(); }
    catch (error) { failures.push({label:'phone cleanup',error:error.message}); }
    try { await evidence.verify(); }
    catch (error) { failures.push({label:'release evidence',error:error.message}); }
  }
  await writeFile(file, JSON.stringify(report,null,2),{flag:'wx'});
  console.log(file,failures);
  return report;
}
