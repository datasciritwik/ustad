// Turns the microphone into what Saaras wants: 16-bit mono at 16 kHz, in 40 ms pieces.
// Runs in an AudioWorklet; the resampler is also used by the tests.

/** Feed it samples at `from` Hz, get back 640-sample pieces at 16 kHz. @param {number} from */
export const resampler = (from) => {
  const step = from / 16000;
  let at = 0, sum = 0, n = 0, out = new Int16Array(640), filled = 0;
  return (/** @type {Float32Array} */ input) => {
    /** @type {Int16Array[]} */ const ready = [];
    for (const sample of input) {
      sum += sample; n++; at++;
      if (at < step) continue;
      at -= step;
      out[filled++] = Math.max(-1, Math.min(1, sum / n)) * 32767; // the average is also a gentle low-pass
      sum = n = 0;
      if (filled === out.length) { ready.push(out); out = new Int16Array(640); filled = 0; }
    }
    return ready;
  };
};

const worklet = /** @type {any} */ (globalThis);
if (worklet.registerProcessor) {
  worklet.registerProcessor("mic", class extends worklet.AudioWorkletProcessor {
    feed = resampler(worklet.sampleRate);
    process(/** @type {Float32Array[][]} */ [[input]]) {
      if (input) for (const piece of this.feed(input)) this.port.postMessage(piece.buffer, [piece.buffer]);
      return true;
    }
  });
}
