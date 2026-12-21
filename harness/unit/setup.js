// Shared fixtures for the unit tests: the app's rule functions taken straight from the built app/expense-app.html
// (harness/calc.js), with the clock fixed at 2026-12-18 (Fri) 14:00 local time. Every expected value in the tests is
// worked out by hand in the comment next to it (docs/CALCULATIONS.md).
const { load } = require("../calc");

const NOW = new Date(2026, 11, 18, 14, 0);
const c = load(NOW);
const TRIP = { stdHours: 8, breakMin: 60 };
const D = "2026-12-17";
const day = (x) => c.workOf([], x, TRIP);
const iss = (date, time, endTime, more = {}) => ({ date, time, endTime, ...more });
const ms = (d, t) => Date.parse(`${d}T${t}`);

module.exports = { load, NOW, c, TRIP, D, day, iss, ms };
