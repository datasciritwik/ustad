// Finds body points in the camera picture, on this device. The video is never sent anywhere.
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/** Calls `onBody(points or undefined, time)` for every new camera frame. `onTrouble` hears about failures. */
export async function watchBody(video, onBody, onTrouble = () => {}) {
  const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numPoses: 1 });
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
