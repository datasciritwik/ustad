// The songs, and when they may play. YouTube's own player does the playing.
/** `for`: whose taste it is, besides Ustad's: f Fauji, m Mummy, y Yaar. @typedef {{ id: string, title: string, by: string, for?: string }} Song */
/** Workout songs only, checked by hand. @type {Song[]} */
export const SONGS = [
  { id: "sWTLNHPrRrk", title: "Sultan", by: "Sukhwinder Singh" },
  { id: "OQVU_cJdxxU", title: "Chak De India", by: "Sukhwinder Singh", for: "f" },
  { id: "TDF_KVcC4Qg", title: "Kar Har Maidaan Fateh", by: "Sukhwinder Singh", for: "m" },
  { id: "_r8k7tXvDuQ", title: "Ziddi Dil", by: "Vishal Dadlani", for: "m" },
  { id: "Oyu1myRjhZg", title: "Zinda", by: "Siddharth Mahadevan" },
  { id: "bp-KoLN-6G0", title: "Dangal", by: "Daler Mehndi" },
  { id: "hLar2soqAlc", title: "Malhari", by: "Vishal Dadlani", for: "y" },
  { id: "UBhXquUhomY", title: "Apna Time Aayega", by: "Ranveer Singh, DIVINE", for: "y" },
  { id: "4882Hi-TtHM", title: "Get Ready To Fight", by: "Benny Dayal" },
  { id: "Jo-R_DYhrQM", title: "Jee Karda", by: "Divya Kumar" },
  { id: "AgbS2WsZK_A", title: "Khalibali", by: "Shivam Pathak", for: "y" },
  { id: "uyLDzc0V0OU", title: "Brothers Anthem", by: "Vishal Dadlani" },
  { id: "3IIaOLK2aNY", title: "Challa", by: "Romy", for: "f" },
  { id: "cR-1jP33kqA", title: "Lakshya", by: "Shankar Mahadevan", for: "f" },
  { id: "IoAEPxv2ZHA", title: "Ghamand Kar", by: "Sachet-Parampara" },
  { id: "4wlePfO-fps", title: "Dhaakad", by: "Raftaar" },
  { id: "c3P3lKFqYYM", title: "Mundian To Bach Ke", by: "Panjabi MC", for: "y" },
  { id: "RBPAiikfT58", title: "Singh Is Kinng", by: "Snoop Dogg, RDB", for: "y" },
  { id: "_d5fP57qc34", title: "Jagga Jiteya", by: "Daler Mehndi", for: "f" },
  { id: "CGlVHsCbbSQ", title: "Rang De Basanti", by: "Daler Mehndi", for: "f" },
  { id: "FGjQIHVUECk", title: "Kandhon Se Milte Hain Kandhe", by: "Sonu Nigam", for: "f" },
  { id: "x5fYTPvrz4g", title: "Manzar Hai Yeh Naya", by: "Shantanu Sudame", for: "f" },
  { id: "xwwAVRyNmgQ", title: "Jai Ho", by: "A.R. Rahman", for: "f" },
  { id: "bmyv0nRkDmc", title: "Aashayein", by: "KK, Salim Merchant", for: "m" },
  { id: "mzxHflxI-es", title: "Zindagi Ek Safar Hai Suhana", by: "Kishore Kumar", for: "m" },
  { id: "eEeX2QMlSlo", title: "Yun Hi Chala Chal", by: "Udit Narayan", for: "m" },
  { id: "jCEdTq3j-0U", title: "Gallan Goodiyaan", by: "From Dil Dhadakne Do", for: "my" },
  { id: "k4yXQkG2s1E", title: "Kala Chashma", by: "Amar Arshi, Badshah", for: "y" },
];

/** What plays when this trainer runs the workout. Ustad likes them all. @param {string} who */
export const songsOf = (who) => { const own = SONGS.filter((s) => s.for?.includes(who[0])); return own.length && who !== "ustad" ? own : SONGS; };

/** A new order each workout, and no song twice until all have played. @param {() => number} random */
export function* shuffled(songs = SONGS, random = Math.random) {
  /** @type {Song | undefined} */ let last;
  for (;;) {
    const left = [...songs];
    while (left.length) {
      let i = Math.floor(random() * left.length);
      if (left[i] === last && left.length > 1) i = (i + 1) % left.length;
      [last] = left.splice(i, 1);
      yield last;
    }
  }
}

const RESUME = 500, STUCK = 4000, TRIES = 5; // ms, ms, broken songs in a row
/**
 * Plays only while a workout is on and nobody is talking. Every reason to be quiet is held by name, so
 * one voice ending can't bring the song back over another.
 * @param {{ play(): void, pause(): void, load(song: Song): void, cue(song: Song): void, seek?(to: number): void, at?(): number, length?(): number }} player
 * @param {{ songs?: Iterator<Song>, show?: (song: Song) => void, stuck?: (yes: boolean) => void, gone?: () => void, later?: (f: () => void, ms: number) => any, cancel?: (id: any) => void }} [options]
 */
export function jukebox(player, { songs = shuffled(), show = () => {}, stuck = () => {}, gone = () => {}, later = setTimeout, cancel = clearTimeout } = {}) {
  /** @type {Map<string, any>} */ const quiet = new Map();
  let on = false, broken = 0, playing = false, loaded = false, refused = false, asked = false, song = /** @type {Song} */ (songs.next().value);
  let resume = /** @type {any} */ (0), watch = /** @type {any} */ (0);
  const wanted = () => on && !refused && !quiet.size && broken < TRIES;
  /** YouTube reports a pause a moment later. Remember that it was ours, or it looks as if you paused it. */
  const pause = () => { asked = playing; player.pause(); };
  const start = () => {
    if (!wanted()) return;
    player.play();
    cancel(watch); watch = later(() => { if (wanted() && !playing) loaded ? stuck(true) : gone(); }, STUCK);
  };
  const next = (/** @type {Song} */ to = /** @type {Song} */ (songs.next().value)) => {
    if (to === song) to = /** @type {Song} */ (songs.next().value); // he may have picked it out of turn
    song = to; playing = false;
    if (!refused) show(song);
    if (on) { player.load(song); if (wanted()) start(); else pause(); } else player.cue(song); // ready for the next workout, silent
  };
  const release = (/** @type {string} */ why) => {
    if (!quiet.has(why)) return;
    cancel(quiet.get(why)); quiet.delete(why);
    cancel(resume); resume = later(start, RESUME); // a breath first, so it doesn't jump in between two sentences
  };
  return {
    get song() { return song; },
    get playing() { return playing && wanted(); },
    /** Call this inside the tap, or phones won't allow the sound. */
    start() { on = true; broken = 0; quiet.clear(); if (refused) return gone(); show(song); start(); },
    stop() { on = playing = false; cancel(resume); cancel(watch); for (const t of quiet.values()) cancel(t); quiet.clear(); stuck(false); player.pause(); next(); },
    next() { broken = 0; next(); },
    /** Another trainer's songs from now on. Call it before the workout starts. @param {Song[]} list */
    taste(list) { songs = shuffled(list); if (!list.includes(song)) next(); },
    /**
     * Ustad at the controls. It only moves things: a song still waits until nobody is talking.
     * @param {{ do: string, id?: string, by?: number }} order @returns {boolean} whether anything changed
     */
    order({ do: what, id, by = 0 }) {
      if (!on || refused || broken >= TRIES) return false;
      const go = () => { if (what !== "off") release("tapped"); return true; };
      const wish = what === "play" && SONGS.find((s) => s.id === id);
      if (what === "off") { this.hold("tapped"); return true; } // like a pause of your own: a tap on the player brings it back
      if (what === "on") return go();
      if (what === "next" || (wish && wish !== song)) { broken = 0; next(wish || undefined); return go(); }
      if (what === "start" || wish) { player.seek?.(0); return go(); }
      if (what !== "jump" || !Number.isFinite(by) || !by) return false;
      const at = (player.at?.() ?? 0) + by, length = player.length?.() ?? 0;
      if (length && at > length - 5) next(); else player.seek?.(Math.max(0, at));
      return go();
    },
    /** Quiet for this reason, until released or `ms` have passed. @param {string} why @param {number} [ms] */
    hold(why, ms) {
      if (!on) return;
      cancel(quiet.get(why)); cancel(resume);
      if (!quiet.size) pause();
      quiet.set(why, ms ? later(() => release(why), ms) : 0);
    },
    release,
    /** The player has loaded, perhaps after you tapped Start. */
    ready() { loaded = true; if (on && !refused) show(song); start(); },
    /** What YouTube's player says: 0 ended, 1 playing, 2 paused. @param {number} state */
    state(state) {
      if (state === 0) { if (on) next(); }
      else if (state === 1) {
        playing = true; asked = false; broken = 0; stuck(false);
        quiet.delete("tapped");
        if (!wanted()) pause(); // it started late, over someone talking
      } else if (state === 2) {
        const ours = asked;
        playing = asked = false;
        if (wanted() && !ours) quiet.set("tapped", 0); // you paused it yourself: it waits for you
      }
    },
    /** This one won't play here. 153: YouTube refuses this whole browser, often because of a blocker, so another song won't help. @param {number} [code] */
    broken(code) {
      broken++; playing = false;
      if (code === 153) refused = true;
      if (!refused && broken < TRIES) return next();
      cancel(watch); gone();
    },
  };
}

/** YouTube's player inside an iframe that's already on the page. @param {HTMLIFrameElement} frame @param {{ ready(): void, state(s: number): void, broken(code: number): void }} on */
export async function youtube(frame, on) {
  const w = /** @type {any} */ (window);
  if (!w.YT?.Player) await new Promise((done, fail) => {
    w.onYouTubeIframeAPIReady = done;
    document.head.append(Object.assign(document.createElement("script"), { src: "https://www.youtube.com/iframe_api", onerror: fail }));
  });
  const player = new w.YT.Player(frame, { events: { onReady: on.ready, onStateChange: (/** @type {any} */ e) => on.state(e.data), onError: (/** @type {any} */ e) => on.broken(e.data) } });
  return player;
}
/** @param {string} id */
export const embed = (id) => `https://www.youtube-nocookie.com/embed/${id}?${new URLSearchParams({ enablejsapi: "1", controls: "0", playsinline: "1", rel: "0", disablekb: "1", origin: location.origin })}`;
