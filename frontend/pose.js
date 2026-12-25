// Finds body points in the camera picture, on this device. The video is never sent anywhere.
const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/** Calls `onBody(points or undefined, time)` for every new camera frame. */
export async function watchBody(video, onBody) {
  const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numPoses: 1 });
  const pose = await make("GPU").catch(() => make("CPU"));
  let last = -1;
  const look = () => {
    if (video.currentTime !== last && video.videoWidth) {
      last = video.currentTime;
      const now = performance.now();
      onBody(pose.detectForVideo(video, now).landmarks[0], now);
    }
    requestAnimationFrame(look);
  };
  look();
}
