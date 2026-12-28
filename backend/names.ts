// Names we won't show on the public board. A short list of common swear words, slurs and names that pretend to be us, in English, Hindi and Hinglish.
// It is NOT complete, and can't be: other languages, new spellings and look-alike letters from other alphabets get through.
// It leans towards letting real names in. "Chutia" is an Assamese surname, so that spelling passes; "M.C." and "B.C." are initials.

/** Each letter also matches when it's repeated, so "gandu" finds "gaanduuu". Two in the list means at least two. */
const loose = (words: string) => words.trim().split(/\s+/).map((w) => w.replace(/(\[[^\]]+\]|[\p{L}\p{M}])(\??)/gu, (_, letter, maybe) => letter + (maybe ? "*" : "+"))).join("|");

// Never part of a real name, so found anywhere, even across spaces.
const ANYWHERE = new RegExp(loose(`
  fuck phuck bitch nigger nigga faggot m[ao][td]h?[ae]?rch[ou]d bh[ae]i?nch[ou]d b[ae]h[ae]?nch[ou]d b[ae]kch[ou]d bhosd bhosad[iae] ch[uo]o?tiya harami?khor haram[iz]ada haramjad
  thev[iu]d[iu]ya thayoli lanjakod bokach[ou]d
  [मभब]ा?द?रचोद म[ाे]दरच[ोु]द [बभ]े?ह?े?नचोद भ[ैे]ंचोद बकचोद भोसड चू?ु?तिय हरामखोर हरामजाद`), "u");

// Real names contain or neighbour these (Dikshit, Randhir, Gandhi, Assad, Chodankar), so only a whole word counts.
const WORD = new RegExp(`^(?:${loose(`
  shit bullshit ass asshole arsehole arse bastard cunt dick dickhead cock pussy penis vagina whore slut wanker twat boob tit cum porn sex sexy anal dildo rape rapist fag retard pedo nazi hitler terrorist fuk fck
  b[ae]nch[ou]d bosdk ch[uo]o?tya chut choot chutad lund l[ao]u?da la[vw]da lodu gand gandu g[ao]ndu randi randwa raand chod chodu chudai bsdk harami kamina kaminey? kutta kutte kutiya bhad[vw]a bhad[vw]e jh?aa?ntu? jhaatu? suar hijda hijra chhinal chinal tatte phuddi chinki chamar bhangi katua
  च[ूु]त गांड गांड[ूु] लंड लौड[ाे] लवडा लोडा रंडी रांड चोद चोद[ूु] चुदाई हरामी कमीना कमीने कुत्ता कुत्ते कुतिया झांट भडव[ाे] हिजडा हिजडे छिनाल सुअर चमार भंगी फक सेक्स`)})s*$`, "u");

// Pretending to be us, or in charge.
const US = new RegExp(`^(?:${loose("sarvam admin administrator official ustad moderator उस्ताद सर्वम सर्वम् एडमिन ऑफिशियल")}|(?:the|real)?(?:u+s+t+a+d+|s+a+r+v+a+m+)(?:j+i+|a+i+|a+p+p+|t+e+a+m+|b+o+t+|o+f+i+c+i+a+l+|a+d+m+i+n+))$`, "u");

const DIGITS: Record<string, string> = { 0: "o", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g" };
/** Digits that stand for letters. A number by itself is only a number. */
const spell = (word: string, one: string) => (/\p{L}/u.test(word) ? word.replace(/\d/g, (d) => (d === "1" ? one : DIGITS[d] ?? d)) : word);

/** Can this name go on the public board? `name` has been through cleanName. */
export function fit(name: string): boolean {
  const plain = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u093c\u200c\u200d]/g, "").replace(/ँ/g, "ं").replace(/[णन]्(?=ड)/g, "ं");
  const words = plain.split(/[ '.-]+/).filter(Boolean);
  // "f.u.c.k" and "s h i t": letters one by one are read together.
  const spelled = plain.match(/(?<![\p{L}\p{M}\p{Nd}])[\p{L}\p{Nd}](?:[ '.-]+[\p{L}\p{Nd}](?![\p{L}\p{M}\p{Nd}]))+/gu)?.map((run) => run.replace(/[ '.-]/g, "")) ?? [];
  const whole = words.join("");
  return !["i", "l"].some((one) => ANYWHERE.test(spell(whole, one)) || [...words, ...spelled, whole].some((w) => WORD.test(spell(w, one)) || US.test(spell(w, one))));
}
