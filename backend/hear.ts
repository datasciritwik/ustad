// Checks the recordings in languages we don't speak: Saaras writes down what it hears, then Sarvam Translate puts it in English.
import { readFile } from "node:fs/promises";
import { LANGUAGES, SPOKEN } from "../frontend/lines.js";
import { hear, toEnglish } from "./sarvam.ts";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("Put SARVAM_API_KEY in .env first");
await Promise.all(Object.entries(LANGUAGES).map(async ([code, lines]) => {
  for (const name of SPOKEN) {
    const file = await readFile(new URL(`../frontend/voice/${code}/${name}.mp3`, import.meta.url));
    const heard = await hear(new Blob([file], { type: "audio/mpeg" }), key, fetch, `${code}-IN`);
    console.log(`${code} ${name}\n  wrote   ${lines[name]}\n  heard   ${heard}\n  English ${await toEnglish(heard, `${code}-IN`, key)}`);
  }
}));
