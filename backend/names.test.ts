import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanName } from "../frontend/name.js";
import { fit } from "./names.ts";

const allowed = (name: string) => { const clean = cleanName(name); assert.ok(clean, "the rules refuse it"); return fit(clean); };

for (const name of ["Dikshit", "Harshit", "Lakshit", "Rakshit", "Ashit", "Kashish", "Assad", "Ranjit", "Randhir", "Randeep", "Chutani", "Gandhi", "Gandharv", "Chodankar", "Chudasama", "Ranchhoddas", "Bhosale", "Lodha", "Kamini", "Kutty", "Nazia", "Hassan", "Titiksha", "Sarvamangala", "Chamarthi", "Augustadams", "Vikas Shole", "Harish Itkar", "August Adams", "A. S. Rao", "M. C. Mary", "B.C. Roy", "Rahul 455", "Rahul 69", "गांधी", "दीक्षित", "हर्षित", "रणधीर", "चुटानी", "चूड़ासमा", "भोसले", "कुट्टी", "चोदणकर", "ராகுல்", "রঞ্জিত", "رضا"])
  test(`a real name gets on the board: ${name}`, () => assert.equal(allowed(name), true));

for (const name of ["fuck", "Fuuuck You", "F.u.c.k", "S H I T", "sh1t", "5h1t", "a55hole", "b1tch", "Dik Shit", "chutiya", "Ch00tiya", "chut1ya", "ma.dar-chod", "maderchod", "bhenchod", "behenchod", "benchod", "g4ndu", "gaaanduuu", "r a n d i", "Rahul s.h.i.t", "1und", "lauda", "bhosdike", "harami", "haramkhor", "kutiya", "ｆｕｃｋ", "fúck", "मादरचोद", "बहनचोद", "भोसड़ी", "चूतिया", "चु.ति.या", "गांडू", "गाँडू", "गाण्डू", "लण्ड", "रंडी", "कुत्ता", "भड़वा"])
  test(`abuse doesn't: ${name}`, () => assert.equal(allowed(name), false));

for (const name of ["Sarvam", "S4rvam AI", "SarvamAI", "admin", "Adm1n", "Official Rahul", "Ustad", "Ustaad", "Ustad 2", "The Ustad", "ustadji", "U s t a d", "उस्ताद", "सर्वम", "एडमिन"])
  test(`nor does pretending to be us: ${name}`, () => assert.equal(allowed(name), false));
