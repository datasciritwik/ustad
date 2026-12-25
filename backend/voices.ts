// Records everything Ustad says into frontend/voice, using Bulbul. Run `npm run voices` after changing a line.
// Saved lines play instantly, and visitors never spend Sarvam credit.
import { writeFile } from "node:fs/promises";
import { LINES } from "./lines.ts";
import { speak } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("Put SARVAM_API_KEY in .env first");
await Promise.all(Object.entries(LINES).map(async ([name, text]) => {
  await writeFile(new URL(`../frontend/voice/${name}.mp3`, import.meta.url), await speak(text, key));
  console.log(name);
}));
