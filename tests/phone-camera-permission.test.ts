import assert from 'node:assert/strict';
import test from 'node:test';
import { acquirePhoneSession, PhoneUnavailable, selectedPhones } from '../scripts/physical-phones.mjs';

const origin = 'http://stepworks-test-token.localhost:4787';
const otherOrigin = 'http://127.0.0.1:4787';
const chrome = 'com.android.chrome';
const [device] = selectedPhones(['--device=samsung-s24'], { STEPWORKS_S24_SERIAL: 'mock-s24' });
type State = 'granted' | 'denied' | 'prompt';

function prompt(address = new URL(origin).host, label = 'Allow this time', pkg = chrome) {
  return `<hierarchy><node package="${pkg}" resource-id="${pkg}:id/modal_dialog_view">
    <node package="${pkg}" text="${address} wants to use your camera" />
    <node package="${pkg}" class="android.widget.Button" text="Allow while visiting the site" clickable="true" enabled="true" bounds="[12,80][116,120]" />
    <node package="${pkg}" class="android.widget.Button" text="${label}" clickable="true" enabled="true" bounds="[12,20][116,80]" />
  </node></hierarchy>`;
}

function mockPhone(initial: State, {
  tree = prompt(),
  lostOwnership = false,
  anotherOriginPage = false,
  closeError,
}: { tree?: string; lostOwnership?: boolean; anotherOriginPage?: boolean; closeError?: Error } = {}) {
  const cameras = new Map([[origin, initial], [otherOrigin, 'granted']]);
  const actions: string[] = [];
  let testUrl = '';
  let visible = true;
  let closed = false;
  let foreground = device.launcher;
  let oneTime = false;
  async function evaluate<T>(callback: () => T) {
    const globals = {
      document: { visibilityState: visible ? 'visible' : 'hidden' },
      location: { origin: new URL(testUrl).origin },
      navigator: { permissions: { query: async (permission: { name: string }) => {
        assert.deepEqual(permission, { name: 'camera' });
        return { state: cameras.get(origin) };
      } } },
    };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, key, { configurable: true, value });
    }
    try {
      return await callback();
    } finally {
      for (const [key, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    }
  }
  const page = {
    url: () => testUrl,
    evaluate,
    close: async () => {
      actions.push('close owned tab');
      if (closeError) throw closeError;
      closed = true;
      if (oneTime) cameras.set(origin, 'prompt');
    },
  };
  const io = {
    reverse: async () => 'UsbFfs tcp:4787 tcp:4787',
    forward: async (target: typeof device) => target.serial+' tcp:'+target.port+' localabstract:chrome_devtools_remote',
    shell: async (_device: typeof device, ...args: string[]) => {
      if (args[0] === 'ps') return 'NAME\ninit\nsystem_server';
      if (args[0] === 'pidof') return '12345';
      if (args[0] === 'dumpsys') {
        return `topResumedActivity=ActivityRecord{123 u0 ${foreground}/.Activity t1}`;
      }
      if (args[0] === 'am') {
        actions.push('launch owned tab');
        testUrl = args[args.indexOf('-d') + 1];
        assert.equal(new URL(testUrl).origin, origin);
        foreground = chrome;
        return '';
      }
      if (args[1] === 'tap') {
        assert.deepEqual(args, ['input', 'tap', '64', '50']);
        actions.push('allow this time');
        cameras.set(origin, 'granted');
        oneTime = true;
        return '';
      }
      if (args[2] === 'KEYCODE_HOME') {
        actions.push('return Home');
        foreground = device.launcher;
        return '';
      }
      assert.deepEqual(args, ['input', 'keyevent', 'KEYCODE_WAKEUP']);
      return '';
    },
    readUi: async () => {
      actions.push('read native prompt');
      if (lostOwnership) visible = false;
      return tree;
    },
    readVersion: async () => ({ webSocketDebuggerUrl: 'ws://mock' }),
    connect: async () => ({
      contexts: () => [{
        pages: () => [
          { url: () => anotherOriginPage ? origin : otherOrigin },
          ...(closed ? [] : [page]),
        ],
      }],
      close: async () => { actions.push('disconnect'); },
    }),
  };
  return {
    actions,
    cameras,
    acquire: () => acquirePhoneSession(device, origin, io),
    request: async () => { actions.push('request camera'); },
  };
}

test('accepts only a native one-time grant for the owned test origin and expires it by closing the owned tab', async () => {
  const phone = mockPhone('prompt');
  const session = await phone.acquire();
  assert.equal(await session.startCamera(phone.request), 'prompt');
  assert.equal(phone.cameras.get(origin), 'granted');
  assert.equal(await session.startCamera(phone.request), 'granted');
  await session.close();
  assert.equal(phone.cameras.get(origin), 'prompt');
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions, [
    'launch owned tab', 'request camera', 'read native prompt', 'allow this time',
    'request camera', 'return Home', 'close owned tab', 'disconnect',
  ]);
});

test('an already granted setting is preserved without a native input action', async () => {
  const phone = mockPhone('granted');
  const session = await phone.acquire();
  assert.equal(await session.startCamera(phone.request), 'granted');
  await session.close();
  assert.equal(phone.cameras.get(origin), 'granted');
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions, ['launch owned tab', 'request camera', 'return Home', 'close owned tab', 'disconnect']);
});

test('a denied setting is preserved without requesting camera access', async () => {
  const phone = mockPhone('denied');
  const session = await phone.acquire();
  await assert.rejects(session.startCamera(phone.request), /Chrome camera permission is denied/);
  await session.close();
  assert.equal(phone.cameras.get(origin), 'denied');
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions, ['launch owned tab', 'return Home', 'close owned tab', 'disconnect']);
});

for (const [name, tree] of [
  ['a different origin', prompt(new URL(otherOrigin).host)],
  ['another Android package', prompt(new URL(origin).host, 'Allow this time', 'com.android.permissioncontroller')],
  ['a persistent option only', prompt(new URL(origin).host, 'Allow')],
  ['a one-time label outside the permission dialog', prompt().replace('</node></hierarchy>', '</node><node package="com.android.chrome" text="Allow this time" /></hierarchy>').replace('text="Allow this time" clickable=', 'text="Allow" clickable=')],
]) {
  test(`a prompt from ${name} receives no native tap`, async () => {
    const phone = mockPhone('prompt', { tree });
    const session = await phone.acquire();
    await assert.rejects(session.startCamera(phone.request), /identifiable one-time camera prompt/);
    await session.close();
    assert.equal(phone.cameras.get(origin), 'prompt');
    assert.equal(phone.cameras.get(otherOrigin), 'granted');
    assert.deepEqual(phone.actions, ['launch owned tab', 'request camera', 'read native prompt', 'return Home', 'close owned tab', 'disconnect']);
  });
}

test('losing the active tab while reading the prompt prevents a native tap or Home', async () => {
  const phone = mockPhone('prompt', { lostOwnership: true });
  const session = await phone.acquire();
  await assert.rejects(session.startCamera(phone.request), PhoneUnavailable);
  await session.close();
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions, ['launch owned tab', 'request camera', 'read native prompt', 'close owned tab', 'disconnect']);
});

test('no one-time permission is granted while another Chrome page uses the test origin', async () => {
  const phone = mockPhone('prompt', { anotherOriginPage: true });
  const session = await phone.acquire();
  await assert.rejects(session.startCamera(phone.request), /Another Chrome page is already using/);
  await session.close();
  assert.equal(phone.cameras.get(origin), 'prompt');
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions, ['launch owned tab', 'request camera', 'read native prompt', 'return Home', 'close owned tab', 'disconnect']);
});

test('failure to close the test tab is surfaced and Chrome still disconnects', async () => {
  const phone = mockPhone('prompt', { closeError: new Error('target did not close') });
  const session = await phone.acquire();
  await session.startCamera(phone.request);
  await assert.rejects(session.close(), /close test tab: target did not close/);
  assert.equal(phone.cameras.get(otherOrigin), 'granted');
  assert.deepEqual(phone.actions.slice(-3), ['return Home', 'close owned tab', 'disconnect']);
});
