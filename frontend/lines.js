// Everything Ustad says and shows while you squat, in each language he speaks.
// `npm run voices` records `half`, `idle` and `short`. `npm run hear` checks the recordings.
/** @typedef {{ name: string, half: string, idle: string, short: string, down: string, more: string, up: string, shown?: { half: string, idle: string } }} Language */
/** @type {Record<string, Language>} */
export const LANGUAGES = {
  hi: { name: "हिन्दी", half: "नहीं गिना! आधा था। फिर से।", idle: "क्या देख रहे हो? मैं नहीं करूँगा, तुम करोगे! नीचे जाओ!", short: "और नीचे!", down: "Neeche", more: "Thoda aur", up: "Upar!",
    shown: { half: "Nahi gina. Aadha tha.", idle: "Kya dekh rahe ho? Neeche jao!" } },
  bn: { name: "বাংলা", half: "হলো না! অর্ধেক ছিল। আবার করো!", idle: "কী দেখছ? আমি করব না, তুমি করবে! নিচে নামো!", short: "আরেকটু!", down: "নিচে", more: "আরেকটু", up: "উপরে!" },
  ta: { name: "தமிழ்", half: "இது கணக்குல வராது! பாதிதான் பண்ணின. திரும்பப் பண்ணு!", idle: "என்ன பாக்குற? நான் பண்ண மாட்டேன், நீதான் பண்ணணும்! கீழ போ!", short: "இன்னும்!", down: "கீழ", more: "இன்னும்", up: "மேல!" },
  te: { name: "తెలుగు", half: "ఇది లెక్కలోకి రాదు! సగమే దిగావ్. మళ్ళీ చెయ్!", idle: "ఏం చూస్తున్నావ్? నేను చెయ్యను, నువ్వే చెయ్యాలి! కిందకి దిగు!", short: "ఇంకొంచెం!", down: "కిందకి", more: "ఇంకొంచెం", up: "పైకి!" },
  mr: { name: "मराठी", half: "नाही मोजलं! अर्धं होतं. पुन्हा करा!", idle: "काय बघताय? मी नाही करणार, तुम्ही करणार! खाली जा!", short: "अजून थोडं!", down: "खाली", more: "अजून थोडं", up: "वर!" },
  gu: { name: "ગુજરાતી", half: "નહીં ગણું! અડધું હતું. ફરીથી કરો!", idle: "શું જુઓ છો? હું નહીં કરું, તમે કરશો! નીચે જાઓ!", short: "હજી થોડું!", down: "નીચે", more: "હજી થોડું", up: "ઉપર!" },
  kn: { name: "ಕನ್ನಡ", half: "ಇದು ಲೆಕ್ಕಕ್ಕಿಲ್ಲ! ಅರ್ಧನೇ ಮಾಡಿದ್ದು. ಮತ್ತೆ ಮಾಡು!", idle: "ಏನ್ ನೋಡ್ತಿದ್ದೀಯಾ? ನಾನು ಮಾಡಲ್ಲ, ನೀನೇ ಮಾಡಬೇಕು! ಕೆಳಗೆ ಹೋಗು!", short: "ಇನ್ನೂ ಸ್ವಲ್ಪ!", down: "ಕೆಳಗೆ", more: "ಇನ್ನೂ ಸ್ವಲ್ಪ", up: "ಮೇಲೆ!" },
  ml: { name: "മലയാളം", half: "ഇത് കണക്കിൽ കൂട്ടില്ല! പകുതിയേ താഴ്ന്നുള്ളൂ. ഒന്നുകൂടി ചെയ്യ്!", idle: "എന്താ നോക്കുന്നത്? ഞാൻ ചെയ്യില്ല, നീ തന്നെ ചെയ്യണം! താഴേക്ക് പോ!", short: "കുറച്ചുകൂടി!", down: "താഴേക്ക്", more: "കുറച്ചുകൂടി", up: "പൊങ്ങ്!" },
  pa: { name: "ਪੰਜਾਬੀ", half: "ਨਹੀਂ ਗਿਣਿਆ! ਅੱਧਾ ਸੀ। ਫੇਰ ਕਰੋ!", idle: "ਕੀ ਵੇਖ ਰਹੇ ਹੋ? ਮੈਂ ਨਹੀਂ ਕਰਾਂਗਾ, ਤੁਸੀਂ ਕਰੋਗੇ! ਥੱਲੇ ਜਾਓ!", short: "ਥੋੜ੍ਹਾ ਹੋਰ!", down: "ਥੱਲੇ", more: "ਥੋੜ੍ਹਾ ਹੋਰ", up: "ਉੱਪਰ!" },
  od: { name: "ଓଡ଼ିଆ", half: "ଗଣିଲି ନାହିଁ! ଅଧା ଥିଲା। ଆଉ ଥରେ କର!", idle: "କଣ ଦେଖୁଛ? ମୁଁ କରିବି ନାହିଁ, ତୁମେ କରିବ! ତଳକୁ ଯାଅ!", short: "ଆଉ ଟିକେ!", down: "ତଳକୁ", more: "ଆଉ ଟିକେ", up: "ଉଠ!" },
};
export const SPOKEN = /** @type {const} */ (["half", "idle", "short"]);

/** The first language we have from a list like ["ta-IN", "en"], or Hindi. @param {readonly (string | null)[]} wanted */
export const pick = (wanted) => wanted.map((w) => (w ?? "").toLowerCase().split("-")[0].replace(/^or$/, "od")).find((c) => Object.hasOwn(LANGUAGES, c)) ?? "hi";
