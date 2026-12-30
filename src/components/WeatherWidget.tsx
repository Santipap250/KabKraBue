"use client";

import { useEffect, useRef, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { villageCoordinates } from "@/lib/map";
import {
  readWeatherCache,
  getWeatherCacheStatus,
  getWeatherCondition,
  parseWeatherApiResponse,
  WEATHER_CACHE_TTL_MS,
  type WeatherKind,
  type WeatherReading,
} from "@/lib/weather";

const WEATHER_CACHE_KEY = "kabkrabue-weather-v1";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

function readCachedWeather() {
  try {
    return readWeatherCache(window.sessionStorage, WEATHER_CACHE_KEY, Date.now());
  } catch {
    return null;
  }
}

function saveCachedWeather(reading: WeatherReading): number {
  const fetchedAt = Date.now();
  try {
    window.sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ fetchedAt, reading }));
  } catch {
    // Weather remains usable when browser storage is disabled or full.
  }
  return fetchedAt;
}

function formatNumber(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat("th-TH", { maximumFractionDigits: maxFractionDigits }).format(value);
}

function formatLocalTime(value: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[1]}:${match[2]} น.` : "เวลาไทย";
}

function ConditionIcon({ kind }: { kind: WeatherKind }) {
  const className = "h-8 w-8 text-gold sm:h-10 sm:w-10";
  switch (kind) {
    case "clear": return <Sun className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "partly-cloudy": return <CloudSun className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "fog": return <CloudFog className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "drizzle": return <CloudDrizzle className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "rain": return <CloudRain className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "snow": return <CloudSnow className={className} strokeWidth={1.35} aria-hidden="true" />;
    case "thunderstorm": return <CloudLightning className={className} strokeWidth={1.35} aria-hidden="true" />;
    default: return <Cloud className={className} strokeWidth={1.35} aria-hidden="true" />;
  }
}

function WeatherMetric({
  icon,
  label,
  value,
}: {
  icon: "feels-like" | "humidity" | "wind" | "rain";
  label: string;
  value: string;
}) {
  const iconClass = "mb-2 h-4 w-4 text-paddy/80";
  const Icon = icon === "feels-like" ? Thermometer : icon === "humidity" ? Droplets : icon === "wind" ? Wind : CloudRain;
  return (
    <div className="min-w-0 border-l border-ink/10 pl-4 first:border-l-0 first:pl-0 sm:pl-5">
      <Icon className={iconClass} strokeWidth={1.5} aria-hidden="true" />
      <dt className="text-xs text-ink/60 sm:text-sm">{label}</dt>
      <dd className="mt-1 font-display text-lg text-ink sm:text-xl">{value}</dd>
    </div>
  );
}

export function WeatherWidget() {
  const [reading, setReading] = useState<WeatherReading | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const readingRef = useRef<WeatherReading | null>(null);
  const readingFetchedAtRef = useRef<number | null>(null);

  useEffect(() => {
    let disposed = false;
    let requestInFlight = false;
    let controller: AbortController | null = null;
    let refreshTimer: number | undefined;

    const clearRefreshTimer = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      refreshTimer = undefined;
    };

    let loadWeather: (force?: boolean) => Promise<void>;
    const scheduleRefreshAt = (expiresAt: number) => {
      clearRefreshTimer();
      if (disposed || document.visibilityState === "hidden") return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        void loadWeather();
      }, Math.max(0, expiresAt - Date.now()));
    };

    const commitReading = (next: WeatherReading, fetchedAt: number) => {
      readingRef.current = next;
      readingFetchedAtRef.current = fetchedAt;
      setReading(next);
    };

    loadWeather = async (force = false) => {
      if (disposed || requestInFlight || document.visibilityState === "hidden") return;

      const cached = readCachedWeather();
      if (cached) commitReading(cached.reading, cached.fetchedAt);
      else if (readingRef.current && readingFetchedAtRef.current !== null) {
        const previousStatus = getWeatherCacheStatus(readingFetchedAtRef.current, Date.now());
        if (!previousStatus.isFresh) {
          readingRef.current = null;
          readingFetchedAtRef.current = null;
          setReading(null);
          setIsStale(false);
        }
      }
      const fetchedAt = cached?.fetchedAt ?? readingFetchedAtRef.current;
      const cacheStatus = fetchedAt === null ? null : getWeatherCacheStatus(fetchedAt, Date.now());

      if (readingRef.current && cacheStatus) {
        setIsStale(!cacheStatus.isFresh);
        if (cacheStatus.isFresh && !force) {
          setIsLoading(false);
          setIsRefreshing(false);
          setHasError(false);
          scheduleRefreshAt(cacheStatus.expiresAt);
          return;
        }
      }

      requestInFlight = true;
      controller = new AbortController();
      if (readingRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      setHasError(false);

      const params = new URLSearchParams({
        latitude: String(villageCoordinates.lat),
        longitude: String(villageCoordinates.lng),
        current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
        temperature_unit: "celsius",
        wind_speed_unit: "kmh",
        precipitation_unit: "mm",
        timezone: "Asia/Bangkok",
      });

      try {
        const response = await fetch(`${WEATHER_URL}?${params.toString()}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
        const next = parseWeatherApiResponse(await response.json());
        if (disposed) return;
        const savedAt = saveCachedWeather(next);
        commitReading(next, savedAt);
        setIsStale(false);
        setHasError(false);
        scheduleRefreshAt(savedAt + WEATHER_CACHE_TTL_MS);
      } catch {
        if (disposed || controller?.signal.aborted) return;
        setHasError(true);
        const lastFetchedAt = readingFetchedAtRef.current;
        const lastCacheStatus = lastFetchedAt === null ? null : getWeatherCacheStatus(lastFetchedAt, Date.now());
        const hasFreshReading = Boolean(readingRef.current && lastCacheStatus?.isFresh);
        setIsStale(Boolean(readingRef.current && !hasFreshReading));
        scheduleRefreshAt(
          hasFreshReading && lastCacheStatus
            ? lastCacheStatus.expiresAt
            : Date.now() + WEATHER_CACHE_TTL_MS,
        );
      } finally {
        requestInFlight = false;
        if (!disposed) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    void loadWeather(retryKey > 0);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void loadWeather();
      else clearRefreshTimer();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const onPageShow = () => {
      if (document.visibilityState === "visible") void loadWeather();
    };
    window.addEventListener("pageshow", onPageShow);

    return () => {
      disposed = true;
      controller?.abort();
      clearRefreshTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [retryKey]);

  const condition = reading ? getWeatherCondition(reading.weatherCode) : null;

  return (
    <section
      id="weather"
      lang="th"
      aria-labelledby="weather-heading"
      aria-busy={isLoading && !reading}
      className="border-y border-border bg-mist/35"
    >
      <div className="container-content py-8 sm:py-10">
        <div className="relative overflow-hidden border border-ink/10 bg-rice shadow-xl shadow-ink/5">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-paddy/10 blur-3xl" />
          <div className="relative grid gap-8 px-6 py-6 sm:px-9 sm:py-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.4fr)] lg:items-center lg:gap-10">
            <div className="min-w-0">
              <p lang="en" className="font-mono text-[10px] uppercase tracking-[0.22em] text-paddy">Local weather · Surin, Thailand</p>
              <h2 id="weather-heading" className="mt-2 font-display text-2xl text-ink sm:text-3xl">อากาศที่กาบกระบือ</h2>
              <p className="mt-1 text-sm text-ink/60">สภาพอากาศโดยประมาณบริเวณหมู่บ้าน</p>

              {reading && condition ? (
                <div className="mt-6 flex items-center gap-4">
                  <ConditionIcon kind={condition.kind} />
                  <div>
                    <p className="font-display text-5xl leading-none tracking-tight text-ink sm:text-6xl">
                      {formatNumber(Math.round(reading.temperatureC))}<span className="ml-1 align-top text-2xl text-paddy sm:text-3xl">°C</span>
                    </p>
                    <p className="mt-2 text-sm text-ink/70 sm:text-base">{condition.label}</p>
                  </div>
                </div>
              ) : isLoading ? (
                <p role="status" className="mt-6 flex min-h-14 items-center gap-3 text-sm text-ink/65">
                  <RefreshCw className="h-4 w-4 animate-spin text-paddy" aria-hidden="true" /> กำลังโหลดข้อมูลอากาศ…
                </p>
              ) : (
                <div role="status" className="mt-6">
                  <p className="text-sm text-ink/70">ยังโหลดข้อมูลอากาศไม่ได้ในขณะนี้</p>
                  <button
                    type="button"
                    onClick={() => setRetryKey((key) => key + 1)}
                    className="mt-3 inline-flex min-h-11 items-center gap-2 border border-paddy/40 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-paddy transition-colors hover:bg-paddy/5"
                  >
                    ลองอีกครั้ง <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div className="min-w-0">
              {reading ? (
                <>
                  <div className="flex min-h-7 items-center justify-between gap-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/55">
                      {isStale ? "ข้อมูลล่าสุดที่บันทึกไว้" : "สภาพอากาศปัจจุบัน"}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRetryKey((key) => key + 1)}
                      disabled={isRefreshing}
                      aria-label="รีเฟรชข้อมูลสภาพอากาศ"
                      title="รีเฟรชข้อมูล"
                      className="inline-flex min-h-11 min-w-11 items-center justify-center text-paddy transition-colors hover:text-clay disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </div>
                  <dl aria-label="รายละเอียดสภาพอากาศ" className="mt-3 grid grid-cols-2 gap-y-5 sm:grid-cols-4 sm:gap-y-0">
                    <WeatherMetric icon="feels-like" label="รู้สึกเหมือน" value={`${formatNumber(Math.round(reading.feelsLikeC))}°C`} />
                    <WeatherMetric icon="humidity" label="ความชื้น" value={`${formatNumber(Math.round(reading.humidityPercent))}%`} />
                    <WeatherMetric icon="wind" label="ความเร็วลม" value={`${formatNumber(reading.windSpeedKmh, 1)} กม./ชม.`} />
                    <WeatherMetric icon="rain" label="ฝนในชั่วโมงล่าสุด" value={`${formatNumber(reading.precipitationMm, 1)} มม.`} />
                  </dl>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-ink/10 pt-4 text-xs text-ink/60">
                    <time dateTime={`${reading.observedAtLocal}:00+07:00`}>
                      ข้อมูล ณ {formatLocalTime(reading.observedAtLocal)}
                    </time>
                    {hasError && <span>เชื่อมต่อไม่ได้ · กำลังแสดงข้อมูลที่บันทึกไว้</span>}
                  </div>
                </>
              ) : (
                <div className="grid min-h-36 grid-cols-2 gap-5 sm:grid-cols-4 sm:content-center">
                  {["รู้สึกเหมือน", "ความชื้น", "ความเร็วลม", "ปริมาณฝน"].map((label) => (
                    <div key={label} className="border-l border-ink/10 pl-4 first:border-l-0 first:pl-0 sm:pl-5">
                      <span className="block h-3 w-16 animate-pulse bg-ink/10" aria-hidden="true" />
                      <span className="mt-3 block h-5 w-20 animate-pulse bg-ink/10" aria-hidden="true" />
                      <span className="sr-only">{label}: กำลังโหลด</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="relative flex flex-col gap-1 border-t border-ink/10 px-6 py-3 font-mono text-[9px] leading-relaxed tracking-[0.04em] text-ink/50 sm:flex-row sm:items-center sm:justify-between sm:px-9">
            <span>ข้อมูลแบบจำลองตำแหน่งโดยประมาณ · แปลเงื่อนไขอากาศและปัดอุณหภูมิเป็นองศาเต็ม</span>
            <span>
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline decoration-ink/25 underline-offset-2 hover:text-paddy">ข้อมูลจาก Open-Meteo</a>
              {" · "}
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline decoration-ink/25 underline-offset-2 hover:text-paddy">CC BY 4.0</a>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
