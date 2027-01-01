import assert from 'node:assert/strict';
import { createCameraController } from '../web/camera.mjs';

function fake() {
  const requests = [], errors = [];
  const video = { hidden: true, srcObject: null, play: async () => {} };
  const shot = { hidden: true }, button = { textContent: 'Use live camera' };
  const control = createCameraController({
    video, shot, button, reportError: (e) => errors.push(e),
    getStream: () => new Promise((resolve, reject) => requests.push({ resolve, reject }))
  });
  const stream = () => {
    const track = { stopped: false, stop() { this.stopped = true; } };
    return { track, getTracks: () => [track] };
  };
  return { ...control, requests, video, shot, button, errors, stream };
}
{
  const c = fake(), p = c.toggle(), s = c.stream();
  c.requests[0].resolve(s); await p;
  assert.equal(c.video.srcObject, s);
  assert.equal(c.shot.hidden, false);
  assert.equal(c.button.textContent, 'Stop camera');
  await c.toggle();
  assert.ok(s.track.stopped); assert.equal(c.video.srcObject, null);
  assert.equal(c.shot.hidden, true);
}
{
  const c = fake(), p = c.toggle(), s = c.stream();
  c.stop(); // leave scan while waiting for camera permission
  const next = c.toggle(), fresh = c.stream();
  c.requests[1].resolve(fresh); await next;
  c.requests[0].resolve(s); await p;
  assert.ok(s.track.stopped); assert.equal(fresh.track.stopped, false);
  assert.equal(c.video.srcObject, fresh); c.stop();
  assert.ok(fresh.track.stopped);
}
{
  const c = fake(); c.video.play = async () => { throw new Error('preview failure'); };
  const p = c.toggle(), s = c.stream(); c.requests[0].resolve(s); await p;
  assert.ok(s.track.stopped); assert.equal(c.errors.length, 1);
  assert.equal(c.button.textContent, 'Use live camera');
}
{
  const c = fake(), p = c.toggle(); c.stop();
  c.requests[0].reject(new Error('obsolete denied request')); await p;
  assert.equal(c.errors.length, 0);
}
console.log('PASS camera lifecycle on stop, permission race, preview failure and denial');
