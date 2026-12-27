// Records Ustad's lines into frontend/voice, using Bulbul: `npm run voices`, or `npm run voices ta bn` for some languages.
// Name a trainer to record their own lines, or his where they have none, into frontend/voice/<language>/<trainer>: `npm run voices hi mummy yaar`. Without a name, only Ustad.
// Saved lines play instantly, and visitors never spend Sarvam credit.
import { mkdir, writeFile } from "node:fs/promises";
import { LANGUAGES, SPOKEN } from "../frontend/lines.js";
import { TRAINER_IDS, shoutsOf } from "../frontend/trainers.js";
import { speak } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("Put SARVAM_API_KEY in .env first");
const asked = process.argv.slice(2), who = TRAINER_IDS.filter((id) => asked.includes(id)), wanted = asked.filter((a) => Object.hasOwn(LANGUAGES, a));
const odd = asked.filter((a) => !Object.hasOwn(LANGUAGES, a) && !TRAINER_IDS.some((id) => id === a));
if (odd.length) throw new Error(`No language or trainer called ${odd.join(", ")}`); // a typo mustn't record, and pay for, everything
for (const [code, lines] of Object.entries(LANGUAGES)) {
  if (wanted.length && !wanted.includes(code)) continue;
  for (const id of who.length ? who : TRAINER_IDS.slice(0, 1)) {
    const folder = new URL(`../frontend/voice/${code}/${id === "ustad" ? "" : `${id}/`}`, import.meta.url);
    await mkdir(folder, { recursive: true });
    await Promise.all(SPOKEN.map(async (name) => writeFile(new URL(`${name}.mp3`, folder), await speak((shoutsOf(code, id) ?? lines)[name], key, fetch, `${code}-IN`, "usual", id))));
    console.log(`${lines.name}, ${id}`);
  }
}
