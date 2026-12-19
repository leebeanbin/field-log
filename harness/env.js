// Shared settings for the browser tests.
// CHROMIUM_PATH: a Chromium/Chrome binary (or run `npx playwright install chromium` and leave it unset).
// APP_URL: where `npm run serve` serves the app with the mock runtime.
const fs = require("fs");
for (const d of ["shots", "tour"]) fs.mkdirSync(d, { recursive: true });
const BASE = process.env.APP_URL || "http://localhost:8765/";
module.exports = { EXE: process.env.CHROMIUM_PATH || undefined, BASE, ORIGIN: new URL(BASE).origin };
