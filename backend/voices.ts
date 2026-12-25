// Records Ustad's lines into frontend/voice, using Bulbul: `npm run voices`, or `npm run voices ta bn` for some languages.
// Saved lines play instantly, and visitors never spend Sarvam credit.
import { mkdir, writeFile } from "node:fs/promises";
import { LANGUAGES, SPOKEN } from "../frontend/lines.js";
import { speak } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("Put SARVAM_API_KEY in .env first");
const wanted = process.argv.slice(2);
for (const [code, lines] of Object.entries(LANGUAGES)) {
  if (wanted.length && !wanted.includes(code)) continue;
  const folder = new URL(`../frontend/voice/${code}/`, import.meta.url);
  await mkdir(folder, { recursive: true });
  await Promise.all(SPOKEN.map(async (name) => writeFile(new URL(`${name}.mp3`, folder), await speak(lines[name], key, fetch, `${code}-IN`))));
  console.log(lines.name);
}
