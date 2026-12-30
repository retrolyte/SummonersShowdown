// Records the game as it plays, picture and sound together, and hands you a video file. From The Bell and the Cage and The Bell and the Veil.
// The picture is copied from your canvas right after each frame is drawn, so the page's buttons and bars are not in it. A title can go on top.
//   const rec = createRecorder({ source: renderer.domElement, sound, onEnd: file => file && saveFile(file.blob, 'replay.' + file.ext) })
//   rec.can                false where the browser can't record. Hide the button then
//   rec.start(1920)        how wide the video is. 1280 on slow machines
//   rec.grab()             after every frame you draw
//   rec.finish()           stop and keep it: onEnd gets { blob, ext }.   rec.cancel(): stop and throw it away (onEnd gets null)
// area() -> [x, y, w, h]: the part of the canvas to keep, in canvas pixels from its bottom left. Leave it out for all of it.
// title() -> { text, alpha } or null, drawn near the bottom in `font` and `color`.
// sound: from createSound(). Leave it out for a silent video. Recording pauses while the page is hidden.
const KINDS = [['video/mp4;codecs=avc1.640033,mp4a.40.2', 'mp4'], ['video/mp4;codecs=avc1.4d0033,mp4a.40.2', 'mp4'], ['video/mp4;codecs=avc1.640033,opus', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm', 'webm']];
export function createRecorder({ source, sound = null, area = () => [0, 0, source.width, source.height], title = () => null, onEnd = () => {}, font = 'Georgia, serif', color = '#ffffff', fps = 60 }) {
  let kind = null; try { kind = globalThis.MediaRecorder && globalThis.HTMLCanvasElement?.prototype.captureStream ? KINDS.find(k => MediaRecorder.isTypeSupported(k[0])) : null; } catch { kind = null; }
  let rec = null, sheet = null, g = null, parts = [], tap = null, keep = false;
  const end = () => {
    if (tap) { try { sound.output.disconnect(tap); } catch { /* already gone */ } tap = null; }
    rec?.stream.getTracks().forEach(t => t.stop()); const was = rec; rec = null;
    onEnd(keep && parts.length ? { blob: new Blob(parts, { type: was.mimeType }), ext: kind[1] } : null); parts = [];
  };
  globalThis.document?.addEventListener('visibilitychange', () => { if (!rec) return; if (document.hidden && rec.state === 'recording') rec.pause(); else if (!document.hidden && rec.state === 'paused') rec.resume(); });
  return {
    get can() { return !!kind; }, get on() { return !!rec; },
    start(width = 1920) {
      if (!kind || rec) return false; const [, , w, h] = area(), k = width / Math.max(w, h);
      sheet = document.createElement('canvas'); sheet.width = Math.round(w * k / 2) * 2; sheet.height = Math.round(h * k / 2) * 2; g = sheet.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high';
      const stream = sheet.captureStream(fps), c = sound?.context;
      if (c) { try { const squash = c.createDynamicsCompressor(), out = c.createMediaStreamDestination(); sound.output.connect(squash); squash.connect(out); tap = squash; stream.addTrack(out.stream.getAudioTracks()[0]); } catch { tap = null; } }
      parts = []; keep = false;
      try { rec = new MediaRecorder(stream, { mimeType: kind[0], videoBitsPerSecond: width > 1500 ? 14e6 : 8e6, audioBitsPerSecond: 192e3 }); } catch { rec = null; return false; }
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; rec.onstop = end; rec.onerror = () => { keep = false; if (rec?.state !== 'inactive') rec.stop(); }; rec.start(1000); return true;
    },
    grab() {
      if (!rec) return; const [x, y, w, h] = area(), W = sheet.width, H = sheet.height, k = Math.min(W / w, H / h);
      if (Math.abs(W / w - H / h) > .01) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } // the window changed shape halfway: keep the picture whole
      g.drawImage(source, x, source.height - y - h, w, h, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
      const t = title(); if (t && t.alpha > .01) { g.globalAlpha = t.alpha; g.font = `500 ${H * .09}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = color; g.shadowColor = '#000'; g.shadowBlur = H * .05; g.fillText(t.text, W / 2, H * .74); g.shadowBlur = 0; g.globalAlpha = 1; }
    },
    finish() { keep = true; if (rec && rec.state !== 'inactive') rec.stop(); }, cancel() { keep = false; if (rec && rec.state !== 'inactive') rec.stop(); },
  };
}
// Offers a file to the player as a download. Inside a claude.ai artifact, use the page's own downloads capability if it has one.
export function saveFile(blob, name) {
  try { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4e4); return true; } catch { return false; }
}
