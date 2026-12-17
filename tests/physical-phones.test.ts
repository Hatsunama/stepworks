import assert from 'node:assert/strict';
import test from 'node:test';
import {PhoneUnavailable, selectedPhones, selectedPhoneGames, acquirePhoneSession} from '../scripts/physical-phones.mjs';

const base = 'http://127.0.0.1:4787';
const chrome = 'com.android.chrome';
const mockEnv = {STEPWORKS_S24_SERIAL: 'mock-s24', STEPWORKS_SEEKER_SERIAL: 'mock-seeker'};
const [device, seeker] = selectedPhones([], mockEnv);

test('environment serials override local phone settings', () => {
  assert.ok(device.serial === mockEnv.STEPWORKS_S24_SERIAL);
  assert.ok(seeker.serial === mockEnv.STEPWORKS_SEEKER_SERIAL);
});

test('a missing serial blocks ADB before opening a session', async () => {
  const env = {...mockEnv, STEPWORKS_SEEKER_SERIAL: ' '};
  const [missing] = selectedPhones(['--device=seeker'], env);
  assert.equal(missing.serial, '');
  await assert.rejects(acquirePhoneSession(missing, base), /STEPWORKS_SEEKER_SERIAL/);
});

function mockPhone(initialForeground: string | string[] = device.launcher) {
  const actions: string[] = [];
  let foreground = initialForeground;
  let testUrl = 'about:blank';
  let visibility = 'visible';
  const testTab = {
    url: () => testUrl,
    evaluate: async () => visibility,
    close: async () => {actions.push('close-test-tab');},
  };
  const otherTab = {
    url: () => 'http://127.0.0.1:60935/planner.html',
    close: async () => {actions.push('close-other-tab');},
  };
  const io = {
    reverse: async () => 'UsbFfs tcp:4787 tcp:4787',
    forward: async (target: typeof device) => target.serial+' tcp:'+target.port+' localabstract:chrome_devtools_remote',
    shell: async (_device: typeof device, ...args: string[]) => {
      if (args[0] === 'ps') return 'NAME\ninit\nsystem_server';
      if (args[0] === 'pidof') return '12345';
      if (args[0] === 'dumpsys') {
        return [foreground].flat().map(name => `topResumedActivity=ActivityRecord{123 u0 ${name}/.Activity t1}`).join('\n');
      }
      if (args[0] === 'am') {
        actions.push('open-test-tab');
        testUrl = args[args.indexOf('-d') + 1];
        assert.ok(testUrl.startsWith(`${base}/?stepworks-phone-qa=`));
        foreground = chrome;
      } else if (args[2] === 'KEYCODE_WAKEUP') {
        actions.push('wake');
      } else if (args[2] === 'KEYCODE_HOME') {
        actions.push('home');
        foreground = device.launcher;
      } else {
        assert.fail(`Unexpected shell command: ${args.join(' ')}`);
      }
      return '';
    },
    readVersion: async () => ({webSocketDebuggerUrl: 'ws://mock'}),
    connect: async () => ({
      contexts: () => [{pages: () => [otherTab, testTab]}],
      close: async () => {actions.push('disconnect');},
    }),
  };
  return {
    actions,
    io,
    setForeground: (packageName: string) => {foreground = packageName;},
    hideTestTab: () => {visibility = 'hidden';},
  };
}

test('unknown and ambiguous device selections are rejected', () => {
  assert.deepEqual(selectedPhones([], mockEnv).map(phone => phone.name), ['samsung-s24', 'seeker']);
  assert.deepEqual(selectedPhones(['--device=seeker'], mockEnv).map(phone => phone.name), ['seeker']);
  assert.throws(() => selectedPhones(['--device=unknown']));
  assert.throws(() => selectedPhones(['--device', 'seeker']));
  assert.throws(() => selectedPhones(['--device=seeker', '--device=samsung-s24']));
});

test('focused games require a unique comma-separated list of catalog IDs', () => {
  const catalog = [{id: 'petri-match'}, {id: 'step-soup'}];
  assert.equal(selectedPhoneGames(catalog, []), null);
  assert.deepEqual(selectedPhoneGames(catalog, ['--games=step-soup,petri-match']), ['step-soup', 'petri-match']);
  for (const args of [['--games='], ['--games=unknown'], ['--games=step-soup,step-soup'], ['--games', 'step-soup'], ['--games=step-soup', '--games=petri-match']]) {
    assert.throws(() => selectedPhoneGames(catalog, args));
  }
});

test('a phone in another app receives no wake, launch or Home', async () => {
  const phone = mockPhone('com.example.other');
  await assert.rejects(acquirePhoneSession(device, base, phone.io), PhoneUnavailable);
  assert.deepEqual(phone.actions, []);
});

test('a second resumed app blocks a phone that also reports Home', async () => {
  const phone = mockPhone([device.launcher, 'com.example.other']);
  await assert.rejects(acquirePhoneSession(device, base, phone.io), PhoneUnavailable);
  assert.deepEqual(phone.actions, []);
});

test('a phone at Home opens only the marked test tab and returns Home before closing it', async () => {
  const phone = mockPhone();
  const session = await acquirePhoneSession(device, base, phone.io);
  await session.checkForeground();
  await session.close();
  assert.deepEqual(phone.actions, ['wake', 'open-test-tab', 'home', 'close-test-tab', 'disconnect']);
});

test('an app that moves to the foreground is left active', async () => {
  const phone = mockPhone();
  const session = await acquirePhoneSession(device, base, phone.io);
  phone.setForeground('com.example.other');
  await assert.rejects(session.checkForeground(), PhoneUnavailable);
  await session.close();
  assert.deepEqual(phone.actions, ['wake', 'open-test-tab', 'close-test-tab', 'disconnect']);
});

test('a different Chrome tab coming forward is preserved', async () => {
  const phone = mockPhone();
  const session = await acquirePhoneSession(device, base, phone.io);
  phone.hideTestTab();
  await assert.rejects(session.checkForeground(), PhoneUnavailable);
  await session.close();
  assert.deepEqual(phone.actions, ['wake', 'open-test-tab', 'close-test-tab', 'disconnect']);
});

function mockSeekerProcessFallback() {
  const phone = mockPhone(seeker.launcher);
  let seed = '';
  let standardProbes = 0;
  const io = {
    ...phone.io,
    shell: async (device: typeof seeker, ...args: string[]) => {
      if (args[0] === 'pidof') return '12345';
      if (args[0] === 'am') seed = args[args.indexOf('-d') + 1];
      return phone.io.shell(device, ...args);
    },
    readUi: async () => {
      phone.actions.push('verify-owned-tab');
      return `<node text="Stepworks"/><node text="${seed.replace('http://', '')}"/>`;
    },
    forward: async (_device: typeof seeker, ...args: string[]) => {
      if (args[0] === '--list') return phone.io.forward(seeker);
      if (args[0] === '--remove') {
        assert.deepEqual(args, ['--remove', 'tcp:54130']);
        phone.actions.push('remove-forward');
        return '';
      }
      assert.deepEqual(args, ['tcp:0', 'localabstract:chrome_devtools_remote_12345']);
      phone.actions.push('add-forward');
      return '54130';
    },
    readVersion: async (endpoint: string) => {
      if (endpoint.includes(':9224/')) {
        if (standardProbes++ === 0) throw new Error('empty standard response');
        return {webSocketDebuggerUrl: 'ws://unexpected-standard-retry'};
      }
      assert.equal(endpoint, 'http://127.0.0.1:54130/json/version');
      return {webSocketDebuggerUrl: 'ws://process-specific'};
    },
    connect: async (url: string) => {
      assert.equal(url, 'ws://process-specific');
      return phone.io.connect();
    },
  };
  return {seeker, phone, io};
}

test('Seeker validates its marked page before opening and later removing a PID forward', async () => {
  const {seeker, phone, io} = mockSeekerProcessFallback();
  const session = await acquirePhoneSession(seeker, base, io);
  await session.close();
  assert.deepEqual(phone.actions, [
    'wake', 'open-test-tab', 'verify-owned-tab', 'add-forward',
    'home', 'close-test-tab', 'disconnect', 'remove-forward',
  ]);
});

test('Seeker does not forward or press Home when its marker cannot be verified', async () => {
  const {seeker, phone, io} = mockSeekerProcessFallback();
  await assert.rejects(acquirePhoneSession(seeker, base, {
    ...io,
    readUi: async () => '<node text="Stepworks"/><node text="127.0.0.1:4787/?stepworks-phone-qa=other-tab"/>',
  }), PhoneUnavailable);
  assert.deepEqual(phone.actions, ['wake', 'open-test-tab']);
});

test('Seeker removes its temporary forward when attaching to its known page fails', async () => {
  const {seeker, phone, io} = mockSeekerProcessFallback();
  await assert.rejects(acquirePhoneSession(seeker, base, {
    ...io,
    connect: async () => {throw new Error('could not attach');},
  }), /could not attach/);
  assert.deepEqual(phone.actions, [
    'wake', 'open-test-tab', 'verify-owned-tab', 'add-forward', 'verify-owned-tab', 'home', 'remove-forward',
  ]);
});

for (const [description, reverse, forward] of [
  ['absent reverse', '', undefined],
  ['reverse points elsewhere', 'UsbFfs tcp:4787 tcp:8000', undefined],
  ['missing Samsung forward', undefined, ''],
  ['forward belongs to another device', undefined, 'x tcp:9223 localabstract:chrome_devtools_remote'],
  ['wrong socket', undefined, device.serial+' tcp:9223 localabstract:another_socket'],
]) {
  test(description+' blocks launch without changing mappings', async () => {
    const phone = mockPhone();
    await assert.rejects(acquirePhoneSession(device, base, {
      ...phone.io,
      reverse: async (_:unknown, ...args:string[]) => {assert.deepEqual(args,['--list']); return reverse ?? phone.io.reverse();},
      forward: async (_:unknown, ...args:string[]) => {assert.deepEqual(args,['--list']); return forward ?? phone.io.forward(device);},
    }), /ADB (reverse|forward)/);
    assert.deepEqual(phone.actions, []);
  });
}

for (const [processes, expected] of [
  ['NAME\ninit\nsystem_server', 'cold'],
  ['NAME\ninit\nsystem_server\ncom.android.chrome', 'warm'],
  ['NAME\ninit', 'unknown'],
]) {
  test('reports '+expected+' from process evidence before launch', async () => {
    const phone = mockPhone();
    const session = await acquirePhoneSession(device, base, {
      ...phone.io,
      shell: async (target: typeof device,...args:string[]) => {
        if (args[0] === 'ps') {
          assert.ok(!phone.actions.includes('open-test-tab'));
          return processes;
        }
        return phone.io.shell(target,...args);
      },
    });
    await session.close();
    assert.equal(session.startup,expected);
  });
}

test('Seeker without a standard mapping skips the port and uses the owned fallback', async () => {
  const {seeker,phone,io}=mockSeekerProcessFallback();
  const session=await acquirePhoneSession(seeker,base,{
    ...io,
    forward: async (target: typeof device,...args:string[]) => args[0]==='--list'?'':io.forward(target,...args),
    readVersion: async (endpoint:string)=>endpoint.includes(':9224/')?{webSocketDebuggerUrl:'ws://foreign'}:io.readVersion(endpoint),
  });
  await session.close();
  assert.ok(phone.actions.includes('remove-forward'));
});

test('early exception and rejection counts are scoped to the first marked page', async () => {
  const {readFile}=await import('node:fs/promises');
  const {runInNewContext}=await import('node:vm');
  const html=await readFile('index.html','utf8');
  const script=html.split('<script type="module"')[0].match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script);
  for(const search of ['', '?stepworks-phone-qa=token']) {
    const handlers=new Map();
    const window:any={};
    runInNewContext(script[1],{window,location:{search},URLSearchParams,addEventListener:(type:string,fn:Function)=>handlers.set(type,fn)});
    if(!search) assert.equal(handlers.size,0);
    else {
      handlers.get('error')({message:'private'});
      handlers.get('unhandledrejection')({reason:'private'});
      assert.equal(window.__phoneErrors,2);
    }
  }
});

test('only marked navigation and its script and stylesheet responses attest served bytes', {timeout:10000}, async t => {
  const {spawn}=await import('node:child_process');
  const {once}=await import('node:events');
  const {createHash}=await import('node:crypto');
  const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=await mkdtemp(join(tmpdir(),'phone-server-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const files=['index.html','a.js','a.css'];
  for(const file of files)await writeFile(join(dir,file),file);
  const server=spawn(process.execPath,['scripts/serve-release.mjs'],{
    env:{...process.env,DIST_DIR:dir,PORT:'0'},windowsHide:true,
  });
  t.after(()=>server.kill());
  const [line]=await once(server.stdout,'data');
  const origin=String(line).trim().split(' ').at(-1);
  const seed=origin+'/?stepworks-phone-qa=test';
  for(const file of files){
    const url=origin+'/'+file;
    assert.equal((await fetch(url)).headers.get('server-timing'),null);
    const response=file==='index.html'?await fetch(seed):await fetch(url,{headers:{referer:seed}});
    assert.equal(response.headers.get('server-timing'),'stepworks;desc="'+createHash('sha256').update(file).digest('hex')+'"');
  }
});

test('marked library rejects an early failure, reload, wrong bytes, and terminal Stage', async () => {
  const phone=await import('../scripts/physical-phones.mjs');
  const seed=base+'/?stepworks-phone-qa=token';
  const navigation={errors:0,type:'navigate',resources:[{url:seed,digest:'bad'}]};
  const page={
    url:()=>seed,
    getByRole:()=>({waitFor:async()=>{}}),
    evaluate:async()=>navigation,
    locator:(selector:string)=>({count:async()=>selector==='[data-stage-error]'?0:1,allTextContents:async()=>['Game']}),
  };
  const session={seed,page,checkForeground:async()=>{}};
  const check=()=>phone.verifyMarkedLibrary(session,[{title:'Game'}]);
  navigation.errors=1;
  await assert.rejects(check(),/early/);
  navigation.errors=0;
  navigation.type='reload';
  await assert.rejects(check(),/navigation/);
  navigation.type='navigate';
  await assert.rejects(check(),/bytes/);
  await assert.rejects(phone.assertPlayable({locator:()=>({count:async()=>1})}),/Stage/);
});
