import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FileAssembler, importScript, parseMessage, safeName } from '../src/studio/bridge.ts';

test('an exported file arrives in parts and is reassembled in order', () => {
  const files = new FileAssembler();
  const send = (m: object) => files.receive(parseMessage(JSON.stringify(m))!);
  assert.equal(send({ type: 'file-start', id: 'a', name: 'Post-Roulette-1.mp4', mime: 'video/mp4', parts: 3 }), null);
  send({ type: 'file-chunk', id: 'a', index: 2, data: 'CC' });
  send({ type: 'file-chunk', id: 'a', index: 0, data: 'AA' });
  send({ type: 'file-chunk', id: 'a', index: 1, data: 'BB' });
  assert.deepEqual(send({ type: 'file-end', id: 'a', action: 'save' }), { name: 'Post-Roulette-1.mp4', mime: 'video/mp4', base64: 'AABBCC', action: 'save' });
});
test('a missing part is reported instead of saving a broken video', () => {
  const files = new FileAssembler();
  files.receive(parseMessage(JSON.stringify({ type: 'file-start', id: 'b', name: 'x.mp4', mime: 'video/mp4', parts: 2 }))!);
  files.receive(parseMessage(JSON.stringify({ type: 'file-chunk', id: 'b', index: 0, data: 'AA' }))!);
  assert.throws(() => files.receive(parseMessage(JSON.stringify({ type: 'file-end', id: 'b', action: 'share' }))!), /did not arrive/);
});
test('unknown or malformed messages from the web view are ignored', () => {
  assert.equal(parseMessage('not json'), null);
  assert.equal(parseMessage(JSON.stringify({ type: 'run-anything' })), null);
  assert.equal(parseMessage(JSON.stringify({ type: 'file-end', id: 'c', action: 'delete' })), null);
  assert.equal(parseMessage(JSON.stringify({ type: 'file-start', id: 'c', name: 'a.mp4', parts: 0 })), null);
});
test('file names cannot escape the cache folder', () => {
  assert.equal(safeName('../../etc/passwd.mp4'), 'etcpasswd.mp4');
  assert.match(safeName(''), /^Post-Roulette-\d+\.mp4$/);
});
test('photos handed to the editor are passed as data, not code', () => {
  const script = importScript([{ name: 'a");alert(1);//.jpg', mime: 'image/jpeg', base64: 'AA==' }]);
  assert.ok(script.startsWith('window.postRouletteImport && window.postRouletteImport([{"name":"a\\");alert(1);//.jpg"'));
});
