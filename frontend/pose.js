// Finds body points in the camera picture, on this device. The video is never sent anywhere.
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const CRAWL = { every: 4000, bytes: 100_000 }; // fewer bytes than this in that many ms: the connection is stuck

/** Downloads a file. If it stops or crawls, a fresh try races it, four at most. `onBytes` gets the most any has so far. */
export function download(url, onBytes = () => {}, crawl = CRAWL, get = fetch) {
  return new Promise((resolve, reject) => {
    const stop = new AbortController(), got = [];
    let failed = 0, best = 0, before = 0, watch;
    const finish = (settle, value) => { clearInterval(watch); stop.abort(); settle(value); };
    const again = () => { if (got.length < 4) attempt(got.length); };
    const attempt = async (i) => {
      got[i] = 0;
      const parts = [];
      try {
        const res = await get(url, { signal: stop.signal, cache: i ? "no-store" : "default" }); // don't queue behind the stuck one
        if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
        for (const reader = res.body.getReader(); ;) {
          const { done, value } = await reader.read();
          if (done) return finish(resolve, new Blob(parts));
          parts.push(value); got[i] += value.length;
          if (got[i] > best) onBytes((best = got[i]));
        }
      } catch (e) {
        if (stop.signal.aborted) return;
        if (++failed === 4) finish(reject, e);
        else if (failed === got.length) again(); // nothing else is running
      }
    };
    attempt(0);
    watch = setInterval(() => {
      const all = got.reduce((a, b) => a + b, 0);
      if (all - before < crawl.bytes) again();
      before = all;
    }, crawl.every);
  });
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
  // Apple's engine on a Mac freezes the whole page for 10 to 20 seconds while the graphics chip warms up. The processor starts in one.
  const asked = new URLSearchParams(globalThis.location?.search).get("body"), mac = navigator.vendor?.startsWith("Apple") && !navigator.maxTouchPoints;
  const start = () => (asked === "cpu" || (mac && asked !== "gpu") ? make("CPU") : make("GPU").catch(() => make("CPU")));
  let pose = await start(), last = -1, bad = 0, mending = false;
  // Phones can take the graphics chip away mid-set. Don't stop: after a few bad frames, start the model again.
  const mend = async () => {
    mending = true;
    try { const broken = pose; pose = await start(); bad = 0; broken.close(); }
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
