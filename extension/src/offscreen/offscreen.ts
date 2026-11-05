/**
 * Offscreen document: owns the MediaRecorder for chrome.tabCapture streams
 * (service workers can't touch getUserMedia). Streams WebM chunks back to the
 * background worker as base64.
 */
let recorder: MediaRecorder | null = null;
let stream: MediaStream | null = null;
let audioCtx: AudioContext | null = null;
let seq = 0;

function toB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg?.target !== "offscreen") return false;
  (async () => {
    try {
      if (msg.type === "start") {
        if (recorder?.state === "recording") throw new Error("already recording");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: msg.streamId } } as any,
          video: {
            mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: msg.streamId, maxWidth: 1920, maxHeight: 1080, maxFrameRate: msg.fps ?? 30 },
          } as any,
        });
        // keep the tab audible while captured
        audioCtx = new AudioContext();
        audioCtx.createMediaStreamSource(stream).connect(audioCtx.destination);
        const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m))!;
        recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
        seq = 0;
        recorder.ondataavailable = async (e) => {
          if (!e.data.size) return;
          const b64 = toB64(await e.data.arrayBuffer());
          chrome.runtime.sendMessage({ target: "background", type: "record-chunk", seq: seq++, b64, mime });
        };
        recorder.onstop = () => {
          stream?.getTracks().forEach((t) => t.stop());
          audioCtx?.close();
          // let the final dataavailable flush first
          setTimeout(() => chrome.runtime.sendMessage({ target: "background", type: "record-done", mime, chunks: seq }), 250);
        };
        recorder.start(1000);
        sendResponse({ ok: true, mime });
      } else if (msg.type === "stop") {
        if (!recorder || recorder.state === "inactive") throw new Error("not recording");
        recorder.stop();
        sendResponse({ ok: true });
      }
    } catch (e: any) {
      sendResponse({ ok: false, error: e?.message ?? String(e) });
    }
  })();
  return true;
});
