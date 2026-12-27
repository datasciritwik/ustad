// Our own sounds for sharing: the stamp's thud and his two warm notes. Never the song.
/** @type {AudioContext | null} */ let ctx = null;

/** Call inside a tap, so the browser lets us be heard. Null where there's no sound at all. */
export function wake() {
  try { ctx ??= new AudioContext(); ctx.resume().catch(() => {}); } catch {}
  return ctx;
}

/** @param {AudioContext} sound @param {AudioNode} out @param {OscillatorType} type @param {number} from @param {number} to @param {number} at @param {number} seconds @param {number} loud */
function tone(sound, out, type, from, to, at, seconds, loud) {
  const osc = sound.createOscillator(), gain = sound.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at); osc.stop(at + seconds);
}

/** A rubber stamp hitting a table. `wait` in seconds; `out` is the speakers unless a recording wants it. @param {number} [wait] @param {AudioNode} [out] */
export function thud(wait = 0, out) {
  if (!ctx) return;
  const at = ctx.currentTime + wait, to = out ?? ctx.destination;
  tone(ctx, to, "sine", 150, 42, at, 0.32, 0.65);
  tone(ctx, to, "triangle", 420, 90, at, 0.09, 0.3); // the slap on the paper, which a phone's speaker can play
}

/** Two notes, going up. */
export function chime() {
  const sound = wake();
  if (!sound) return;
  const at = sound.currentTime + 0.05;
  for (const [note, wait, seconds] of [[392, 0, 0.5], [587.33, 0.2, 0.9]]) {
    tone(sound, sound.destination, "triangle", note, note, at + wait, seconds, 0.28);
    tone(sound, sound.destination, "sine", note * 2, note * 2, at + wait, seconds * 0.6, 0.07);
  }
}

/** A sound output a recorder can take, or null. */
export function tape() {
  return wake()?.createMediaStreamDestination() ?? null;
}
