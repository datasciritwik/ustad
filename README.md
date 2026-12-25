# Ustad

A strict, funny gym trainer for people who don't want to work out. He watches your squats through the camera and shouts at you when you do half, in 10 Indian languages.

### [Try it: ustad.meetdev.in](https://ustad.meetdev.in)

This is an early test version. Turn the sound on, put your phone at knee height or lower, and step back until it sees your feet.

1. Do 5 squats. The bar shows how low to go and when to come up.
2. Do a half one. He won't count it.
3. Do nothing. He'll have something to say about that too.

Something broke, or he counted wrong? Tap **Copy results** and [open an issue](https://github.com/datasciritwik/ustad/issues).

## Your privacy

Your video never leaves your device, and we save nothing. The body tracking runs in your browser.

## What works today

- Counts squats, quick or slow, and refuses half ones
- Shouts in Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia, using Sarvam's Bulbul v4 Flash. Native speakers haven't checked them all yet, so corrections are welcome
- Understands Hindi and Hinglish, using Sarvam's Saaras v4. This is only on the test page (`/test`) when you run it yourself

Next: talking to him during a workout, music that waits when he speaks, and more exercises.

## Run it yourself

You need Node 24 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:8130. Squats work without a key.

To let him hear you, or to record new lines, copy `.env.example` to `.env` and add a [Sarvam API key](https://indus.sarvam.ai/key-management). `npm run voices` records everything in [`frontend/lines.js`](frontend/lines.js). `npm run hear` checks the recordings: Saaras writes down what it hears and Sarvam Translate puts it in English. The key stays on the server.

`npm test` runs the tests. They don't use your key.

## How it counts

[`frontend/squat.js`](frontend/squat.js) compares how high your hips are above your knees with how you stand. It's plain rules, not AI, so the same squat always gets the same answer. From higher than knee height, a deep squat looks shallow, which is why the phone goes low.

The body points come from MediaPipe Pose.

---

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026. MIT licence.
