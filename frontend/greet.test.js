import test from "node:test";
import assert from "node:assert/strict";
import { homeLine } from "./greet.js";

const noon = new Date(2027, 0, 10, 12), night = new Date(2027, 0, 10, 23);
const line = (days, today = noon, last = { counted: 5 }) => homeLine({ last, days, today }).line;
const cases = [
  ["pain beats a long gap", () => assert.equal(line(["2027-01-01"], night, { hurt: true }), "homePain")],
  ["three days away is a gap, and says how long", () => assert.deepEqual(homeLine({ days: ["2027-01-07"], today: noon }), { line: "homeGap", n: 3 })],
  ["two days away is not", () => assert.equal(line(["2027-01-08"]), "homeAgain")],
  ["a broken run is not scolded", () => assert.equal(line(["2027-01-06", "2027-01-08", "2027-01-09"]), "homeAgain")],
  ["a streak is not said twice: home shows it big instead", () => assert.equal(line(["2027-01-07", "2027-01-08", "2027-01-09"]), "homeAgain")],
  ["after ten at night", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 22)), "homeLate")],
  ["before four", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 3, 59)), "homeLate")],
  ["four in the morning isn't late", () => assert.equal(line(["2027-01-09"], new Date(2027, 0, 10, 4)), "homeAgain")],
  ["a first visit", () => assert.equal(homeLine({ days: [], today: noon }).line, "homeLine")],
];
for (const [name, run] of cases) test(name, run);
