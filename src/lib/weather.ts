export type WeatherKind =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "thunderstorm";

export interface WeatherCondition {
  label: string;
  kind: WeatherKind;
}

export interface WeatherReading {
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  precipitationMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  observedAtLocal: string;
}

export const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

export interface WeatherCacheStatus {
  expiresAt: number;
  isFresh: boolean;
}

export function getWeatherCacheStatus(fetchedAt: number, now: number): WeatherCacheStatus {
  const validTimestamps = Number.isFinite(fetchedAt) && Number.isFinite(now) && fetchedAt >= 0 && fetchedAt <= now;
  const expiresAt = validTimestamps ? fetchedAt + WEATHER_CACHE_TTL_MS : now;
  return { expiresAt, isFresh: validTimestamps && now < expiresAt };
}

export interface WeatherCacheStorage {
  getItem(key: string): string | null;
  removeItem(key: string): void;
}

export interface CachedWeather {
  fetchedAt: number;
  reading: WeatherReading;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const WEATHER_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

export function parseWeatherReading(value: unknown): WeatherReading {
  if (!isRecord(value)) throw new Error("Weather data is missing.");

  const reading: WeatherReading = {
    temperatureC: value.temperatureC as number,
    feelsLikeC: value.feelsLikeC as number,
    humidityPercent: value.humidityPercent as number,
    precipitationMm: value.precipitationMm as number,
    windSpeedKmh: value.windSpeedKmh as number,
    weatherCode: value.weatherCode as number,
    observedAtLocal: value.observedAtLocal as string,
  };

  if (
    !isFiniteNumber(reading.temperatureC) || reading.temperatureC < -100 || reading.temperatureC > 70 ||
    !isFiniteNumber(reading.feelsLikeC) || reading.feelsLikeC < -120 || reading.feelsLikeC > 80 ||
    !isFiniteNumber(reading.humidityPercent) || reading.humidityPercent < 0 || reading.humidityPercent > 100 ||
    !isFiniteNumber(reading.precipitationMm) || reading.precipitationMm < 0 ||
    !isFiniteNumber(reading.windSpeedKmh) || reading.windSpeedKmh < 0 ||
    !Number.isInteger(reading.weatherCode) || reading.weatherCode < 0 || reading.weatherCode > 999 ||
    typeof reading.observedAtLocal !== "string" || !WEATHER_TIME_PATTERN.test(reading.observedAtLocal)
  ) {
    throw new Error("Weather data has an unexpected format.");
  }

  return reading;
}

export function readWeatherCache(
  storage: WeatherCacheStorage,
  key: string,
  now: number,
): CachedWeather | null {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  const removeEntry = () => {
    try {
      storage.removeItem(key);
    } catch {
      // The weather widget remains usable when browser storage is unavailable.
    }
  };

  try {
    const saved: unknown = JSON.parse(raw);
    if (!isRecord(saved) || !isFiniteNumber(saved.fetchedAt)) throw new Error("Invalid weather cache.");
    const reading = parseWeatherReading(saved.reading);
    if (!getWeatherCacheStatus(saved.fetchedAt, now).isFresh) {
      removeEntry();
      return null;
    }
    return { fetchedAt: saved.fetchedAt, reading };
  } catch {
    removeEntry();
    return null;
  }
}

export function parseWeatherApiResponse(payload: unknown): WeatherReading {
  if (!isRecord(payload) || !isRecord(payload.current)) {
    throw new Error("The weather service returned no current conditions.");
  }

  const current = payload.current;
  return parseWeatherReading({
    temperatureC: current.temperature_2m,
    feelsLikeC: current.apparent_temperature,
    humidityPercent: current.relative_humidity_2m,
    precipitationMm: current.precipitation,
    windSpeedKmh: current.wind_speed_10m,
    weatherCode: current.weather_code,
    observedAtLocal: current.time,
  });
}

const WEATHER_CONDITIONS: Record<number, WeatherCondition> = {
  0: { label: "ท้องฟ้าแจ่มใส", kind: "clear" },
  1: { label: "ฟ้าโปร่งเป็นส่วนใหญ่", kind: "partly-cloudy" },
  2: { label: "มีเมฆบางส่วน", kind: "partly-cloudy" },
  3: { label: "เมฆมาก", kind: "cloudy" },
  45: { label: "มีหมอก", kind: "fog" },
  48: { label: "มีหมอก", kind: "fog" },
  51: { label: "ฝนละอองเล็กน้อย", kind: "drizzle" },
  53: { label: "ฝนละอองปานกลาง", kind: "drizzle" },
  55: { label: "ฝนละอองหนาแน่น", kind: "drizzle" },
  56: { label: "ฝนละอองเยือกแข็ง", kind: "drizzle" },
  57: { label: "ฝนละอองเยือกแข็ง", kind: "drizzle" },
  61: { label: "ฝนเล็กน้อย", kind: "rain" },
  63: { label: "ฝนปานกลาง", kind: "rain" },
  65: { label: "ฝนตกหนัก", kind: "rain" },
  66: { label: "ฝนเยือกแข็งเล็กน้อย", kind: "rain" },
  67: { label: "ฝนเยือกแข็งหนัก", kind: "rain" },
  71: { label: "หิมะตกเล็กน้อย", kind: "snow" },
  73: { label: "หิมะตกปานกลาง", kind: "snow" },
  75: { label: "หิมะตกหนัก", kind: "snow" },
  77: { label: "เกล็ดหิมะ", kind: "snow" },
  80: { label: "ฝนซู่เล็กน้อย", kind: "rain" },
  81: { label: "ฝนซู่ปานกลาง", kind: "rain" },
  82: { label: "ฝนซู่รุนแรง", kind: "rain" },
  85: { label: "หิมะโปรย", kind: "snow" },
  86: { label: "หิมะโปรยหนัก", kind: "snow" },
  95: { label: "พายุฝนฟ้าคะนอง", kind: "thunderstorm" },
  96: { label: "พายุฝนฟ้าคะนองและลูกเห็บ", kind: "thunderstorm" },
  97: { label: "พายุฝนฟ้าคะนองรุนแรง", kind: "thunderstorm" },
  99: { label: "พายุฝนฟ้าคะนองและลูกเห็บ", kind: "thunderstorm" },
};

export function getWeatherCondition(code: number): WeatherCondition {
  return WEATHER_CONDITIONS[code] ?? { label: "สภาพอากาศแปรปรวน", kind: "cloudy" };
}
