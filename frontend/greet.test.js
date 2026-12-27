import test from "node:test";
import assert from "node:assert/strict";
import { homeLine } from "./greet.js";

const noon = new Date(2027, 0, 10, 12), night = new Date(2027, 0, 10, 23);
const line = (days, today = noon, last = { counted: 5 }) => homeLine({ last, days, today }).line;
const cases = [
  ["pain beats a long gap", () => assert.equal(line(["2027-01-01"], night, { hurt: true }), "homePain")],
  ["three days away is a gap, and says how long", () => assert.deepEqual(homeLine({ days: ["2027-01-07"], today: noon }), { line: "homeGap", n: 3 })],
  ["two days away is not", () => assert.equal(line(["2027-01-08"]), "homeAgain")],
  ["three days in a row up to yesterday", () => assert.deepEqual(homeLine({ days: ["2027-01-07", "2027-01-08", "2027-01-09"], today: noon }), { line: "homeStreak", n: 3 })],
  ["a streak runs over a new year", () => assert.equal(homeLine({ days: ["2026-12-31", "2027-01-01", "2027-01-02"], today: new Date(2027, 0, 2, 9) }).line, "homeStreak")],
  ["a broken run is no streak", () => assert.equal(line(["2027-01-06", "2027-01-08", "2027-01-09"]), "homeAgain")],
  ["streak beats late", () => assert.equal(line(["2027-01-08", "2027-01-09", "2027-01-10"], night), "homeStreak")],
  ["after ten at night", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 22)), "homeLate")],
  ["before four", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 3, 59)), "homeLate")],
  ["four in the morning isn't late", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 4)), "homeAgain")],
  ["a first visit", () => assert.equal(homeLine({ days: [], today: noon }).line, "homeLine")],
];
for (const [name, run] of cases) test(name, run);
