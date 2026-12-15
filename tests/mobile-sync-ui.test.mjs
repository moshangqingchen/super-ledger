import test from 'node:test';
import assert from 'node:assert/strict';
import { createMobileSyncUI } from '../mobile-sync-ui.js';

const flush = () => new Promise(resolve => setImmediate(resolve));
const active = () => ({
  active: true, qrPayload: 'pairing', expiresAt: Date.now() + 600000, host: '192.168.1.2',
  networkChoices: [{ address: '192.168.1.2', label: 'Wi-Fi' }, { address: '10.1.2.3', label: 'USB' }],
});
const stopped = { active: false, reason: 'stopped', networkChoices: [] };

function fixture(t, respond) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const panel = { setAttribute() {}, contains: () => false, querySelector: () => null };
  const nodes = { 'mobile-sync-panel': panel };
  globalThis.document = { getElementById: id => nodes[id], querySelector: () => null };
  globalThis.window = { addEventListener() {} };
  const calls = [];
  const refresh = t.mock.fn(async () => {});
  const ui = createMobileSyncUI({
    api: async (url, options) => {
      const endpoint = url.split('/').at(-1);
      calls.push({ endpoint, panelId: options.headers['X-Sync-Panel'], ...options });
      return respond(endpoint, options);
    },
    modal() {}, refresh,
  });
  t.after(async () => {
    ui.onModalClosed();
    await flush();
    delete globalThis.window;
    delete globalThis.document;
  });
  return {
    ui, calls, panel, nodes, refresh,
    click: syncAction => panel.onclick({ target: { closest: () => ({ dataset: { syncAction } }) } }),
    tick: async ms => { t.mock.timers.tick(ms); await flush(); },
  };
}

test('temporary failures hide stale pairing data, back off status reads, then refresh the ledger once', async t => {
  const connected = active();
  const result = { deviceName: '<b>Phone</b>', syncedAt: Date.now(), summary: { added: 2 } };
  let polls = 0;
  const f = fixture(t, endpoint => {
    if (endpoint === 'start') return connected;
    if (endpoint === 'stop') return stopped;
    if (++polls === 1) throw new Error('connection lost');
    return { ...connected, lastResult: result };
  });
  await f.ui.open();
  assert.match(f.panel.innerHTML, /等待手机扫码/);
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /正在重试/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas/);
  await f.tick(3999);
  assert.equal(polls, 1);
  await f.tick(1);
  assert.match(f.panel.innerHTML, /已配对/);
  assert.match(f.panel.innerHTML, /&lt;b&gt;Phone&lt;\/b&gt;/);
  await f.tick(2000);
  assert.equal(polls, 3);
  assert.equal(f.refresh.mock.callCount(), 1);
  assert.ok(f.calls.every(call => call.panelId === f.calls[0].panelId && call.signal instanceof AbortSignal));
});

test('a stop overrides an in-flight status read and a restart honors the selected interface', async t => {
  const pending = Promise.withResolvers();
  const f = fixture(t, endpoint => {
    if (endpoint === 'status') return pending.promise;
    return endpoint === 'start' ? active() : stopped;
  });
  await f.ui.open();
  await f.tick(2000);
  await f.click('stop');
  pending.resolve(active());
  await f.tick(10000);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas/);
  assert.deepEqual(f.calls.map(call => call.endpoint), ['start', 'status', 'stop']);
  f.nodes['mobile-sync-network'] = { value: '10.1.2.3' };
  await f.click('start');
  assert.deepEqual(JSON.parse(f.calls.at(-1).body), { address: '10.1.2.3' });
});

test('network loss invalidates the QR, detects reconnection and waits for an explicit restart', async t => {
  const offline = { ...stopped, reason: 'network-changed' };
  let current = offline;
  const f = fixture(t, endpoint => {
    if (endpoint === 'start') return active();
    return endpoint === 'status' ? current : stopped;
  });
  await f.ui.open();
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /未连接局域网/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas/);
  current = { ...offline, networkChoices: active().networkChoices };
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /重新生成二维码/);
  await f.tick(10000);
  assert.deepEqual(f.calls.map(call => call.endpoint), ['start', 'status', 'status']);
  await f.click('start');
  assert.match(f.panel.innerHTML, /<canvas/);
});

test('closing while pairing queues a final refresh before any results can be missed', async t => {
  const pending = Promise.withResolvers();
  const f = fixture(t, endpoint => endpoint === 'start' ? pending.promise : stopped);
  const first = f.ui.open();
  f.ui.onModalClosed();
  const second = f.ui.open();
  pending.resolve(active());
  await Promise.all([first, second]);
  assert.deepEqual(f.calls.map(call => call.endpoint), ['start', 'stop', 'start']);
  assert.equal(f.calls[0].panelId, f.calls[1].panelId);
  assert.notEqual(f.calls[0].panelId, f.calls[2].panelId);
  assert.equal(f.calls[1].keepalive, true);
  assert.equal(f.refresh.mock.callCount(), 1);
  assert.match(f.panel.innerHTML, /等待手机扫码/);
});

test('status retry bypasses the backoff without opening a second listener', async t => {
  let attempts = 0;
  const connected = active();
  const f = fixture(t, endpoint => {
    if (endpoint === 'stop') return stopped;
    if (endpoint === 'status' && !attempts++) throw new Error('network failure');
    return connected;
  });
  await f.ui.open();
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /立即重试/);
  await f.click('retry');
  assert.match(f.panel.innerHTML, /<canvas/);
  await f.tick(2000);
  await f.tick(2000);
  assert.deepEqual(f.calls.map(call => call.endpoint), ['start', 'status', 'status', 'status', 'status']);
});

test('virtual interfaces remaining after Wi-Fi loss do not hide reconnection', async t => {
  const virtual = { address: '172.17.0.2', label: 'vEthernet <WSL>', virtual: true };
  const offline = { ...stopped, reason: 'network-changed', networkChoices: [virtual] };
  let current = offline;
  const f = fixture(t, endpoint => endpoint === 'start' ? active() : current);
  await f.ui.open();
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /只检测到虚拟网卡/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas/);
  current = { ...offline, networkChoices: [...active().networkChoices, virtual] };
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /重新生成二维码/);
  assert.match(f.panel.innerHTML, /Wi-Fi/);
  assert.match(f.panel.innerHTML, /&lt;WSL&gt;/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas|data-sync-action="switch"/);
  await f.tick(5000);
  assert.deepEqual(f.calls.map(call => call.endpoint), ['start', 'status', 'status']);
});

test('a local refresh error retries the read, keeping the same authenticated QR and counts', async t => {
  const connected = active();
  const result = { deviceName: 'Phone', syncedAt: Date.now(), batches: 2, summary: { added: 3 } };
  const f = fixture(t, endpoint => endpoint === 'start' ? connected : { ...connected, lastResult: result });
  f.refresh.mock.mockImplementationOnce(async () => false);
  await f.ui.open();
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /账本视图刷新失败/);
  assert.match(f.panel.innerHTML, /共 2 批/);
  assert.match(f.panel.innerHTML, /<canvas/);
  assert.doesNotMatch(f.panel.innerHTML, /连接中断/);
  await f.tick(4000);
  assert.doesNotMatch(f.panel.innerHTML, /账本视图刷新失败/);
  await f.tick(2000);
  assert.equal(f.refresh.mock.callCount(), 2);
  assert.equal(f.calls.filter(c => c.endpoint === 'start').length, 1);
});

test('a failed start discovers the current network immediately, never displaying the old QR', async t => {
  const f = fixture(t, endpoint => {
    if (endpoint === 'start') throw Object.assign(new Error('no network'), { status: 409 });
    return { ...stopped, reason: 'network-changed' };
  });
  await f.ui.open();
  assert.match(f.panel.innerHTML, /未连接局域网/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas|no network/);
  assert.deepEqual(f.calls.map(c => c.endpoint), ['start', 'status']);
});

test('replacing a book removes its previous pairing details and triggers a fresh read', async t => {
  const f = fixture(t, endpoint => endpoint === 'start' ? active() : { ...stopped, reason: 'book-changed' });
  await f.ui.open();
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /电脑账本已更换/);
  assert.doesNotMatch(f.panel.innerHTML, /<canvas|等待手机扫码/);
  await f.tick(5000);
  assert.equal(f.refresh.mock.callCount(), 1);
});

test('pending selection survives status changes, a no-op switch stays disabled, and errors render as text', async t => {
  const first = active();
  const f = fixture(t, endpoint => endpoint === 'start' ? first : { ...first, lastError: '<b>请升级手机</b>' });
  await f.ui.open();
  assert.match(f.panel.innerHTML, /data-sync-action="switch" disabled/);
  const select = f.nodes['mobile-sync-network'] = { id: 'mobile-sync-network', value: '10.1.2.3' };
  const button = f.nodes['mobile-sync-switch'] = { disabled: true };
  f.panel.onchange({ target: select });
  assert.equal(button.disabled, false);
  await f.tick(2000);
  assert.match(f.panel.innerHTML, /value="10.1.2.3" selected/);
  assert.match(f.panel.innerHTML, /&lt;b&gt;请升级手机&lt;\/b&gt;/);
  assert.doesNotMatch(f.panel.innerHTML, /<b>请升级手机/);
});
