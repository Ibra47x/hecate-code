// Keep one current camera request/stream. A request can resolve after leaving
// Scan (or after Stop), so a generation check disposes that obsolete stream.
export function createCameraController({ getStream, video, shot, button, reportError }) {
  let generation = 0, active = false, stream = null;
  const endStream = (s) => s?.getTracks().forEach((t) => t.stop());
  function stop() {
    generation++;
    active = false;
    endStream(stream);
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    shot.hidden = true;
    button.textContent = 'Use live camera';
  }
  async function toggle() {
    if (active) { stop(); return; }
    active = true;
    const request = ++generation;
    button.textContent = 'Stop camera';
    try {
      const next = await getStream();
      if (request !== generation) { endStream(next); return; }
      stream = next;
      video.srcObject = next;
      video.hidden = false;
      await video.play();
      if (request === generation) shot.hidden = false;
    } catch (e) {
      if (request === generation) { stop(); reportError(e); }
    }
  }
  return { stop, toggle };
}
