# Ustad

A fitness app for people who don't want to work out.

Open it for no reason. Somehow, you end up doing one push-up.

Ustad is a strict, funny trainer who watches through your camera, counts your reps and doesn't accept half ones.

**Try it:** https://ustad.meetdev.in (test version, sound on)

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026.

**Status:** day 1. He speaks with Sarvam's Bulbul v4 Flash and hears you with Saaras v4. `/test.html` checks that the camera, a song, his voice and the microphone work together on a phone. The page counts squats, refuses half ones and tells you off if you just stand there. Only one real person has tested it so far.

**Planned:** Sarvam for listening, thinking and speaking. Pose detection on your device, so your video never leaves it.

## Run it

You need Node 24 or newer and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```sh
npm install
cp .env.example .env   # then put your key in .env
npm run dev
```

Open http://localhost:8130. For squats, put the phone at knee height or lower: from higher up, a deep squat looks shallow. Run the tests with `npm test`; they don't use your key.

His lines are recorded in advance with `npm run voices`, so visitors never use your key. It's only needed on the server for listening. Voice clips are short, limited to 20 a minute, and never stored.
