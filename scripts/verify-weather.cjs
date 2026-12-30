const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const sourcePath = path.join(__dirname, "../src/lib/weather.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const loaded = { exports: {} };
new Function("exports", "require", "module", compiled)(loaded.exports, require, loaded);
const {
  getWeatherCacheStatus,
  getWeatherCondition,
  parseWeatherApiResponse,
  parseWeatherReading,
  WEATHER_CACHE_TTL_MS,
} = loaded.exports;

const sample = {
  current: {
    time: "2026-12-30T15:45",
    temperature_2m: 29,
    apparent_temperature: 29.4,
    relative_humidity_2m: 40,
    precipitation: 0,
    weather_code: 3,
    wind_speed_10m: 5.4,
  },
};

assert.deepEqual(parseWeatherApiResponse(sample), {
  temperatureC: 29,
  feelsLikeC: 29.4,
  humidityPercent: 40,
  precipitationMm: 0,
  windSpeedKmh: 5.4,
  weatherCode: 3,
  observedAtLocal: "2026-12-30T15:45",
});

assert.equal(getWeatherCondition(0).label, "ท้องฟ้าแจ่มใส");
assert.equal(getWeatherCondition(3).kind, "cloudy");
assert.equal(getWeatherCondition(61).label, "ฝนเล็กน้อย");
assert.equal(getWeatherCondition(95).kind, "thunderstorm");
assert.equal(getWeatherCondition(999).kind, "cloudy");

assert.throws(() => parseWeatherApiResponse({}), /no current conditions/);
assert.throws(() => parseWeatherApiResponse({ current: { ...sample.current, temperature_2m: null } }), /unexpected format/);
assert.throws(() => parseWeatherReading({ ...parseWeatherApiResponse(sample), humidityPercent: 101 }), /unexpected format/);
assert.throws(() => parseWeatherReading({ ...parseWeatherApiResponse(sample), observedAtLocal: "not-a-date" }), /unexpected format/);

const now = 1_000_000_000;
assert.deepEqual(getWeatherCacheStatus(now - WEATHER_CACHE_TTL_MS + 1, now), {
  expiresAt: now + 1,
  isFresh: true,
});
assert.deepEqual(getWeatherCacheStatus(now - WEATHER_CACHE_TTL_MS, now), {
  expiresAt: now,
  isFresh: false,
});
assert.equal(getWeatherCacheStatus(now - WEATHER_CACHE_TTL_MS - 1, now).isFresh, false);
assert.equal(getWeatherCacheStatus(now + 1, now).isFresh, false);

console.log("PASS: Open-Meteo current payload validation and local timestamp");
console.log("PASS: representative WMO codes map to Thai labels and icon kinds");
console.log("PASS: malformed, missing, and out-of-range values are rejected");
console.log("PASS: cache expiry is anchored to fetchedAt and expires exactly at the TTL");
