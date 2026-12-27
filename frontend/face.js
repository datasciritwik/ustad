// Four faces from one kit: brows, eyes, mouth, and what each trainer has of their own. Ustad's is that moustache. Colours come from CSS: --i ink, --acc behind.
const MOODS = { beaming: [56, 30], glare: [40, 74], shout: [24, 88], calm: [52, 56], proud: [58, 36], doubt: [46, 70, 18, 34], worry: [74, 38] };
/** @typedef {keyof typeof MOODS} Mood */
const MOUTHS = {
  beaming: '<path fill="var(--i)" stroke="var(--i)" stroke-width="8" stroke-linejoin="round" d="M116 238Q195 266 274 238 264 326 195 330 126 326 116 238Z"/><path fill="#fff" d="M126 250Q195 272 264 250L258 286Q195 302 132 286Z"/>',
  shout: '<path fill="var(--i)" d="M132 236Q195 220 258 236 272 332 195 336 118 332 132 236Z"/><path fill="#fff" d="M144 250Q195 240 246 250L243 276Q195 266 147 276Z"/>',
  glare: '<path fill="#fff" stroke="var(--i)" stroke-width="7" d="M146 246h98v36q-49 10-98 0z"/><path stroke="var(--i)" stroke-width="5" d="M170 246v40M195 246v42M220 246v40"/>',
  calm: '<path stroke="var(--i)" stroke-width="11" stroke-linecap="round" d="M164 284h62"/>',
  doubt: '<path stroke="var(--i)" stroke-width="11" stroke-linecap="round" d="M162 290l64-12"/>',
  worry: '<path fill="none" stroke="var(--i)" stroke-width="11" stroke-linecap="round" d="M160 296q35-24 70 0"/>',
  proud: '<path fill="#fff" stroke="var(--i)" stroke-width="8" stroke-linejoin="round" d="M138 250Q195 270 252 250 244 312 195 312 146 312 138 250Z"/>',
};
/** The outline of his moustache, in the face's own 390×340. */
export const MOUSTACHE_D = "M195 194C226 164 274 172 304 200 330 222 356 212 362 172 392 226 356 274 302 266 254 262 214 250 195 224 176 250 136 262 88 266 34 274-2 226 28 172 34 212 60 222 86 200 116 172 164 164 195 194Z";
const MOUSTACHE = `<path class="mo" fill="var(--i)" d="${MOUSTACHE_D}"/>`;

/** Just the moustache. It rides down the depth bar with you. */
export const moustache = `<svg viewBox="-6 166 402 106" aria-hidden="true">${MOUSTACHE}</svg>`;

/** What each of the others has of their own: a frame with room for a cap or hair, and the parts drawn over the kit. */
const OWN = {
  fauji: '<path fill="var(--i)" d="M34 18Q44-74 196-76 356-78 384-20 392 10 350 20 270 0 196 2 110 2 34 18Z"/><path fill="var(--acc)" d="M92-34l12 22 24 3-18 17 5 24-23-12-22 12 4-24-17-17 24-3z"/><path class="mo" fill="var(--i)" d="M195 214Q236 198 292 224 240 236 195 228 150 236 98 224 154 198 195 214Z"/>',
  mummy: '<path fill="var(--i)" d="M8 210Q-14-78 195-80 404-78 382 210 366 40 195-16 24 40 8 210Z"/><path d="M195-78v58" stroke="#e0182d" stroke-width="11" stroke-linecap="round"/><circle cx="195" cy="40" r="12" fill="#e0182d"/><circle cx="222" cy="196" r="7" fill="#ffc21c"/><g fill="#ffc21c"><circle cx="20" cy="236" r="13"/><circle cx="370" cy="236" r="13"/><path d="M20 250l-13 28h26zM370 250l-13 28h26z"/></g>',
  yaar: '<path fill="var(--i)" d="M46 22Q50-78 195-80 340-78 344 22 270-6 195-6 120-6 46 22Z"/><path d="M128-20q67-34 134 0" fill="none" stroke="var(--acc)" stroke-width="12"/><path fill="var(--i)" d="M156 318Q195 306 234 318 226 340 195 340 164 340 156 318Z"/>',
};

let drawn = 0;
/** @param {Mood} mood @param {string} [who] a trainer; anyone we don't know looks like Ustad */
export function face(mood, who = "ustad") {
  const own = Object.hasOwn(OWN, who) ? OWN[/** @type {keyof typeof OWN} */ (who)] : "", mum = who === "mummy";
  const [o, i, o2 = o, i2 = i] = MOODS[mood], smile = mood === "proud" || mood === "beaming";
  /** Her brows are thinner, and she has lashes. */
  const thin = mum ? [6, 9, 8] : [0, 0, 0], lash = (/** @type {number} */ o) => (mum ? `<path d="M50 ${o + 38}l-22-8M58 ${o + 52}l-22 2" stroke="var(--i)" stroke-width="7" stroke-linecap="round"/>` : "");
  const half = (/** @type {number} */ o, /** @type {number} */ i, /** @type {string} */ id) => `<path fill="var(--i)" d="M22 ${o + thin[0]}Q92 ${o - 18 + thin[1]} 178 ${i + thin[2]}L171 ${i + 38}Q92 ${o + 22} 30 ${o + 28}Z"/>` + (smile
    ? `<path d="M58 ${o + 66}Q108 ${o + 20} 158 ${o + 66}" fill="none" stroke="var(--i)" stroke-width="13" stroke-linecap="round"/>`
    : `<clipPath id="${id}"><path d="M50 ${o + 37}L164 ${i + 42}Q152 ${Math.max(i + 80, o + 50)} 112 ${Math.max(i, o - 10) + 82}Q64 ${Math.max(o + 76, i + 68)} 50 ${o + 37}Z"/></clipPath><g clip-path="url(#${id})"><path fill="#fff" d="M0 0h195v240H0z"/><circle cx="121" cy="${Math.max(i, o - 16) + 56}" r="19" fill="#0d0c0c"/><circle cx="127" cy="${Math.max(i, o - 16) + 50}" r="5" fill="#fff"/></g>${lash(o)}`);
  const id = `face${drawn++}`;
  return `<svg class="f" viewBox="${own ? "0 -84 390 424" : "0 0 390 340"}" aria-hidden="true">${half(o, i, id)}<g transform="matrix(-1 0 0 1 390 0)">${half(o2, i2, `${id}r`)}</g>${MOUTHS[mood]}${own || MOUSTACHE}</svg>`;
}
