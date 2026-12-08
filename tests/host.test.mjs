import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { promisify } from 'node:util';

// Replace the process boundary before importing the host, never open a screenshot UI.
const originalExecFile = childProcess.execFile;
let scenario, dispose, killed = 0;
const calls = [];
function fakeExecFile() { throw new Error('must use promisified boundary'); }
fakeExecFile[promisify.custom] = (...args) => {
  calls.push(args);
  const result = Promise.resolve(scenario(...args));
  result.child = { killed: false, kill() { this.killed = true; killed++; } };
  return result;
};
childProcess.execFile = fakeExecFile;
syncBuiltinESMExports();
try {
  const { apply, pythonExecutable } = await import('../index.js');
  assert.match(pythonExecutable(), /python(?:\.exe)?$/i);
  let route;
  apply({ on(event, fn) { assert.equal(event, 'dispose'); dispose = fn; }, connection: { fetch: { register(value) { route = value; } } } });
  assert.equal(route.path, '/api/composer-screenshot/capture');
  assert.deepEqual(route.methods, ['POST']);
  const request = () => new Request('http://localhost/api/composer-screenshot/capture', {method: 'POST'});
  const png = Buffer.from([137,80,78,71,13,10,26,10,0,1]);
  scenario = async () => ({stdout: JSON.stringify({dataUrl:'data:image/png;base64,'+png.toString('base64')})});
  let response = await route.fetch(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  assert.equal(calls.at(-1)[2].windowsHide, true);
  assert.equal(calls.at(-1)[2].timeout, 180000);
  assert.ok(calls.at(-1)[2].signal instanceof AbortSignal);
  assert.deepEqual(calls.at(-1)[1].slice(-2), ['--owner-pid', String(process.pid)]);
  scenario = async () => ({stdout: '{"cancelled":true}'});
  response = await route.fetch(request());
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
  scenario = async () => ({stdout: '{"error":"native capture failed"}'});
  response = await route.fetch(request());
  assert.equal(response.status, 500);
  assert.match(await response.text(), /native capture failed/);
  for (const stdout of ['not json', '{"dataUrl":"data:image/png;base64,aGVsbG8="}', '{"dataUrl":null}']) {
    scenario = async () => ({stdout});
    response = await route.fetch(request());
    assert.equal(response.status, 500);
  }
  scenario = async () => { throw Object.assign(new Error('killed'), {killed: true}); };
  response = await route.fetch(request());
  assert.equal(response.status, 500);
  assert.match(await response.text(), /超时/);
  let resolvePending;
  scenario = () => new Promise(resolve => { resolvePending = resolve; });
  const pending = route.fetch(request());
  response = await route.fetch(request());
  assert.equal(response.status, 409);
  resolvePending({stdout: '{"cancelled":true}'});
  assert.equal((await pending).status, 204);
  scenario = async () => ({stdout: '{"cancelled":true}'});
  assert.equal((await route.fetch(request())).status, 204, 'lock releases after cancellation/error');
  const controller = new AbortController(); controller.abort();
  const callCount = calls.length;
  assert.equal((await route.fetch(new Request('http://localhost/api/composer-screenshot/capture', {method:'POST',signal:controller.signal}))).status, 204);
  assert.equal(calls.length, callCount);
  scenario = () => new Promise(resolve => { resolvePending = resolve; });
  const shuttingDown = route.fetch(request());
  dispose(); assert.equal(killed, 1);
  resolvePending({stdout:'{"cancelled":true}'});
  assert.equal((await shuttingDown).status, 204);
  assert.equal((await route.fetch(request())).status, 503);
  console.log('PASS: host PNG response, no-store, subprocess options, cancel, native error, invalid output, timeout, concurrent lock, lock release, aborted request, host disposal');
} finally {
  childProcess.execFile = originalExecFile;
  syncBuiltinESMExports();
}
