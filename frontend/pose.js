// Finds body points in the camera picture, on this device. The video is never sent anywhere.
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const STALL = 4000; // ms without a single byte: that connection is stuck, and a fresh one is usually quick

/** Downloads a file, starting again if it stalls. `onBytes` gets how much we have so far. */
export async function download(url, onBytes = () => {}, stall = STALL, get = fetch) {
  for (let left = 5; ; left--) {
    const stop = new AbortController(), parts = [];
    let got = 0, timer;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), stall); };
    try {
      alive();
      const res = await get(url, { signal: stop.signal, cache: left < 5 ? "no-store" : "default" }); // don't wait on the stuck one
      if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
      for (const reader = res.body.getReader(); ;) {
        const { done, value } = await reader.read();
        if (done) return new Blob(parts);
        alive(); parts.push(value); onBytes((got += value.length));
      }
    } catch (e) { if (left <= 1) throw e; onBytes(0); await new Promise((r) => setTimeout(r, Math.min(300, stall))); }
    finally { clearTimeout(timer); }
  }
}

/** The model is 5 MB. Keep it, so the next visit is quick. */
async function getModel(onBytes) {
  const kept = await globalThis.caches?.open("pose").catch(() => null), saved = await kept?.match(MODEL);
  const model = saved ? await saved.blob() : await download(MODEL, onBytes);
  if (!saved) kept?.put(MODEL, new Response(model)).catch(() => {}); // no room: fine, download it next time
  return new Uint8Array(await model.arrayBuffer());
}

/** Calls `onBody(points or undefined, time)` for every new camera frame. `onTrouble` hears about failures. */
export async function watchBody(video, onBody, onTrouble = () => {}, onProgress = () => {}) {
  const have = [0, 0], report = (i) => (n) => { have[i] = n; onProgress(Math.min(1, (have[0] + have[1]) / 19_600_000)); }; // both, unpacked
  const [{ PoseLandmarker }, model, engine] = await Promise.all([import(`${CDN}/vision_bundle.mjs`), getModel(report(0)), download(`${CDN}/wasm/vision_wasm_internal.wasm`, report(1))]);
  const files = { wasmLoaderPath: `${CDN}/wasm/vision_wasm_internal.js`, wasmBinaryPath: URL.createObjectURL(new Blob([engine], { type: "application/wasm" })) };
  const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: "VIDEO", numPoses: 1 });
  let pose = await make("GPU").catch(() => make("CPU")), last = -1, bad = 0, mending = false;
  // Phones can take the graphics chip away mid-set. Don't stop: after a few bad frames, start the model again.
  const mend = async () => {
    mending = true;
    try { const broken = pose; pose = await make("GPU").catch(() => make("CPU")); bad = 0; broken.close(); }
    catch (e) { onTrouble(`restart failed: ${e.message}`); await new Promise((r) => setTimeout(r, 2000)); }
    mending = false;
  };
  const look = () => {
    requestAnimationFrame(look); // first, so nothing below can end the loop
    if (mending || video.currentTime === last || !video.videoWidth) return;
    last = video.currentTime;
    const now = performance.now();
    let body;
    try { body = pose.detectForVideo(video, now).landmarks[0]; bad = 0; }
    catch (e) { if (!bad++) onTrouble(`vision failed: ${e.message}`); if (bad >= 5) mend(); return; }
    onBody(body, now);
  };
  look();
}
