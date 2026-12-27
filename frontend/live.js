// The browser's side of a call: send the mic, play what comes back, and shut up instantly when told.

/** Plays pieces of his voice back to back, and can be cut mid-word. @param {AudioContext} sound */
export function speaker(sound, rate = 24000) {
  const volume = sound.createGain();
  volume.connect(sound.destination);
  /** @type {Set<AudioBufferSourceNode>} */ const queued = new Set();
  let turn = 0, stopped = 0, from = 0, next = 0, total = 0, ended = false, drained = () => {};
  const level = (/** @type {number} */ v) => volume.gain.setTargetAtTime(v, sound.currentTime, 0.03);
  const played = () => Math.round(Math.max(0, Math.min(total, sound.currentTime - from)) * 1000);
  const check = () => { if (ended && !queued.size) drained(); };
  /** @param {number} id silence this turn and every earlier one, now */
  const cut = (id) => {
    stopped = Math.max(stopped, id);
    if (turn > stopped) return;
    ended = false; total = played() / 1000; // the clock stops here: the rest was never heard
    for (const node of queued) { node.onended = null; node.stop(); }
    queued.clear();
  };
  return {
    level, played, cut,
    get turn() { return turn; },
    /** @param {number} id @param {Int16Array} pcm */
    add(id, pcm) {
      if (id <= stopped || id < turn) return false; // late sound from a turn we've left
      if (id > turn) { cut(turn); turn = id; total = 0; ended = false; level(1); from = next = sound.currentTime + 0.03; }
      const buffer = sound.createBuffer(1, pcm.length, rate), out = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32768;
      const node = sound.createBufferSource();
      node.buffer = buffer; node.connect(volume);
      if (next < sound.currentTime) { from += sound.currentTime - next; next = sound.currentTime; } // a gap: don't count it as heard
      node.start(next);
      next += buffer.duration; total += buffer.duration;
      queued.add(node);
      node.onended = () => { queued.delete(node); check(); };
      return true;
    },
    /** He has no more to send for this turn; call back when the last of it has played. @param {() => void} done */
    end(done) { ended = true; drained = done; check(); },
  };
}

/** Where the words begin: recordings open with a little silence, and a shout can't wait for it. @param {AudioBuffer} buffer */
export const onset = (buffer) => Math.max(0, buffer.getChannelData(0).findIndex((v) => Math.abs(v) > 0.02)) / buffer.sampleRate;

/**
 * @param {{ sound: AudioContext, mic: MediaStream, lang: string, mind?: string, ex?: string, on: (event: any) => void }} options
 */
export async function call({ sound, mic, lang, mind, ex, on }) {
  /** @type {WebSocket | undefined} */ let line;
  /** @type {AudioBufferSourceNode | undefined} */ let shouting;
  let over = false;
  await sound.audioWorklet.addModule("/mic.js");
  const mouth = speaker(sound);
  const ears = new AudioWorkletNode(sound, "mic"), hush = sound.createGain();
  hush.gain.value = 0; // Safari only runs a node that leads to the speakers
  sound.createMediaStreamSource(mic).connect(ears).connect(hush).connect(sound.destination);
  const hangUp = (reason = "", again = false) => {
    if (over) return;
    over = true;
    line?.close();
    mouth.cut(Infinity);
    ears.disconnect(); ears.port.close();
    on({ type: "over", reason, again });
  };
  const q = new URLSearchParams({ lang, ...(mind && { mind }), ...(ex && { ex }) });
  line = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/live?${q}`);
  line.binaryType = "arraybuffer";
  const send = (/** @type {object} */ m) => { if (line?.readyState === 1) line.send(JSON.stringify(m)); };
  const tell = (/** @type {string} */ type, /** @type {number} */ turn) => send({ type, turn, ms: mouth.played() });
  let ready = false;
  ears.port.onmessage = (e) => { if (ready && line?.readyState === 1) line.send(e.data); };
  line.onmessage = ({ data }) => {
    if (over) return;
    if (typeof data !== "string") return void mouth.add(new DataView(data).getUint32(0, true), new Int16Array(data, 4));
    const m = JSON.parse(data);
    if (m.type === "ready") ready = true;
    else if (m.type === "duck") mouth.level(0.2);
    else if (m.type === "unduck") mouth.level(1);
    else if (m.type === "stop") { if (mouth.turn === m.turn) tell("played", m.turn); mouth.cut(m.turn); }
    else if (m.type === "end") mouth.end(() => tell("done", m.turn));
    else if (m.type === "bye") return hangUp(m.reason, m.again);
    on(m);
  };
  line.onclose = () => hangUp(ready ? "He lost the line." : "Ustad can't hear you right now.", ready);
  return {
    hangUp: () => hangUp(),
    /**
     * A recorded shout, now, with no network: it cuts whatever he's saying, and the server is told after.
     * @param {AudioBuffer} buffer @param {string} [said] its words, so he doesn't answer his own echo
     */
    interject(buffer, said = "") {
      if (over) return;
      const turn = mouth.turn, ms = mouth.played();
      mouth.cut(turn);
      shouting?.stop();
      shouting = sound.createBufferSource();
      shouting.buffer = buffer; shouting.connect(sound.destination); shouting.start(0, onset(buffer));
      send({ type: "interject", turn, ms, lasts: Math.round(buffer.duration * 1000), said });
    },
    /** The song, and where it is, so he can control it and knows whose words those are. @param {string} id empty when none can play @param {boolean} [playing] @param {number} [at] seconds @param {number} [length] seconds */
    song: (id, playing = false, at = 0, length = 0) => send({ type: "song", id, playing, at: Math.round(at), length: Math.round(length) }),
    /** Which set this is and how far along. `done` and `target` are for this set. @param {{ set: number, sets: number, target: number, state: "set" | "rest" | "pause", done: number }} now */
    plan: (now) => send({ type: "plan", ...now }),
    /** Something he may react to. @param {"still" | "gone" | "streak" | "halves" | "slowing"} kind */
    quiet: (kind) => send({ type: "quiet", kind }),
    /** What the camera just saw. Only facts for his next reply. @param {"counted" | "refused" | "short"} kind @param {number} counted @param {number} refused */
    rep: (kind, counted, refused) => send({ type: "rep", kind, counted, refused }),
  };
}
