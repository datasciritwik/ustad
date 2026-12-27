# Ustad

A strict, funny gym trainer for people who don't want to work out. He watches your squats through the camera and shouts at you when you do half, in 10 Indian languages.

### [Try it: ustad.meetdev.in](https://ustad.meetdev.in)

This is an early test version. Turn the sound on, put your phone at knee height or lower, and step back until it sees your feet.

Pick your language, answer three quick questions or skip them, choose Gym or Calisthenics, then an exercise and how many sets. For your first go, try the bodyweight squat.

1. Do a few squats. His moustache rides down the bar with you. Touch the white floor, then come up.
2. Do a half one. He won't count it.
3. Do nothing. He'll have something to say about that too.
4. Talk to him while you squat. Ask "Ustad, kitne hue?"
5. Tap Stop halfway through a set. He won't like it.

Something broke, or he counted wrong? Tap **Copy results** on the last screen and [open an issue](https://github.com/datasciritwik/ustad/issues).

## Your privacy

Your video never leaves your device. The body tracking runs in your browser.

We save which exercise you did, how many he counted and refused, when, and for how long, so he can compare today with last time. It's kept under a random number your browser makes up, with no name, email, voice or video. "Delete my results" removes it all.

Your language, your answers to the three opening questions, your exercise plan with its weights, the days you came and your last count stay in your browser. The server doesn't get them, and "Delete my results" clears them too. The lettering comes from Google Fonts.

Your voice goes to Sarvam while he's listening, so it can become words and an answer. We don't store it. We only count how many minutes were used in a day, across everyone.

Songs play in YouTube's own player, so YouTube knows a video was played, as it does on any site.

## What works today

- **20 exercises, 10 for the gym and 10 with just your body.** You choose the sets, reps and kilos
- Counts bodyweight and barbell squats, quick or slow, and refuses half ones. Lifting one knee doesn't count
- **For the other 18 he can't see you, and says so.** A drawn figure sets the pace, and he trusts you to keep up
- Rests you for 45 seconds between sets, with the song still on. Pause any time, or say something hurts
- Plays a workout song during the set, pauses it while either of you talks, and starts the next one by itself. If your browser blocks YouTube, the workout carries on without music. On a phone, swipe between the song and the camera. The song keeps playing on both, and he counts on both. Ustad runs the music too: ask him for another song, a minute ahead or the start again, or watch him change it himself when you do half squats, slow down or get eight good ones in a row
- Shouts in Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia, using Sarvam's Bulbul v4 Flash. Native speakers haven't checked them all yet, so corrections are welcome
- **Remembers your last workout.** When you stop, you see today against last time, and he tells you if it's your best
- **Attendance.** A calendar of the days you came. Missed days cost you nothing
- **A picture to share** with your numbers on it. No video, no name, no song
- **Live conversation.** Tap Start once, then just talk. You can interrupt him. He answers about a second after you stop
- **He shouts during the rep, not after it.** A half squat gets a recorded "Aur neeche!" straight from your device, with no network in the way. If it would come late, he stays quiet
- **He knows when you aren't talking to him,** and checks on you if you go quiet
- **If something hurts, he drops the act** and tells you to stop. For clear emergencies he says to call 112, and the screen shows it too. It never dials by itself. He isn't a doctor, and he can miss things

Every screen is in English and all ten languages. The translations were written with AI and native speakers haven't checked them yet, so corrections are welcome there too: each language is one file in [`frontend/words`](frontend/words).

## Run it yourself

You need Node 24 or newer.

```sh
npm install
npm run db
npm run dev
```

Open http://localhost:8130. Squats work without a key.

To talk to him, or to record new lines, copy `.env.example` to `.env` and add a [Sarvam API key](https://indus.sarvam.ai/key-management). `npm run voices` records everything in [`frontend/lines.js`](frontend/lines.js). `npm run hear` checks the recordings: Saaras writes down what it hears and Sarvam Translate puts it in English. The key stays on the server.

`npm test` runs the tests. They don't use your key.

## How the conversation works

[`backend/live.ts`](backend/live.ts) joins three Sarvam services over one connection from your browser: Saaras v4 hears you as you speak, Gemma 4 on Token Factory writes the reply, and Bulbul v4 Flash says it. `?mind=105b` tries Sarvam 105B instead. Talking stops at 3 minutes a session and 60 minutes a day across everyone, so nobody can use up the credit.

## How it counts

[`frontend/squat.js`](frontend/squat.js) compares how high your hips are above your knees with how you stand. It's plain rules, not AI, so the same squat always gets the same answer. From higher than knee height, a deep squat looks shallow, which is why the phone goes low.

If your device freezes or the camera loses you for a moment, he won't refuse a squat he didn't fully see.

The body points come from MediaPipe Pose.

---

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026. MIT licence.
