"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import styles from "./CelestialTimepiece.module.css";
import { getCelestialClockSnapshot, type CelestialClockSnapshot } from "@/lib/celestial-time";

const COUNTDOWN_UNITS = [
  { key: "days", thai: "วัน", english: "DAYS" },
  { key: "hours", thai: "ชม.", english: "HOURS" },
  { key: "minutes", thai: "นาที", english: "MINUTES" },
  { key: "seconds", thai: "วิ", english: "SECONDS" },
] as const;

const NEW_YEAR_FIREWORKS = [
  { id: "gold-left", x: "8%", y: "19%", delay: "-0.3s", tone: "gold" },
  { id: "coral-right", x: "92%", y: "23%", delay: "-1.1s", tone: "coral" },
  { id: "sky-left", x: "12%", y: "76%", delay: "-2.2s", tone: "sky" },
  { id: "leaf-right", x: "88%", y: "79%", delay: "-0.6s", tone: "leaf" },
  { id: "violet-top", x: "37%", y: "5%", delay: "-1.8s", tone: "violet" },
  { id: "pink-top", x: "68%", y: "8%", delay: "-0.9s", tone: "pink" },
  { id: "cyan-mid", x: "25%", y: "48%", delay: "-2.6s", tone: "cyan" },
  { id: "amber-mid", x: "76%", y: "48%", delay: "-1.5s", tone: "amber" },
  { id: "rose-bottom", x: "51%", y: "94%", delay: "-2.0s", tone: "rose" },
  { id: "silver-center", x: "51%", y: "29%", delay: "-0.4s", tone: "silver" },
] as const;

type CelestialTimepieceProps = {
  motionEnabled: boolean;
};

function useBangkokClock(active: boolean): CelestialClockSnapshot | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (!active) return;

    let timer: number | undefined;
    const clearTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    };
    const tick = () => {
      clearTimer();
      if (document.visibilityState !== "visible") return;
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(tick, 1_000 - current.getMilliseconds());
    };
    const handleVisibilityChange = () => {
      clearTimer();
      if (document.visibilityState === "visible") tick();
    };

    tick();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active]);

  return now ? getCelestialClockSnapshot(now) : null;
}

export function CelestialTimepiece({ motionEnabled }: CelestialTimepieceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const celebrationTimerRef = useRef<number | undefined>(undefined);
  const [inViewport, setInViewport] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [userCelebration, setUserCelebration] = useState(false);
  const clockActive = inViewport && pageVisible;
  const snapshot = useBangkokClock(clockActive);

  useEffect(() => {
    const target = rootRef.current;
    if (!target) return;
    if (typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setInViewport(Boolean(entry?.isIntersecting));
    }, { threshold: 0.01 });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const syncVisibility = () => setPageVisible(document.visibilityState === "visible");
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  useEffect(() => () => {
    if (celebrationTimerRef.current !== undefined) window.clearTimeout(celebrationTimerRef.current);
    const audioContext = audioContextRef.current;
    if (audioContext && audioContext.state !== "closed") void audioContext.close().catch(() => undefined);
  }, []);

  const playNewYearSound = async () => {
    setUserCelebration(true);
    if (celebrationTimerRef.current !== undefined) window.clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = window.setTimeout(() => setUserCelebration(false), 4_200);

    if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return;
    try {
      let audioContext = audioContextRef.current;
      if (!audioContext || audioContext.state === "closed") {
        audioContext = new window.AudioContext();
        audioContextRef.current = audioContext;
      }
      if (audioContext.state === "suspended") await audioContext.resume();

      const notes = [523.25, 659.25, 783.99, 1_046.5];
      notes.forEach((frequency, index) => {
        const startsAt = audioContext.currentTime + index * 0.11;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, startsAt);
        gain.gain.setValueAtTime(0.0001, startsAt);
        gain.gain.exponentialRampToValueAtTime(0.035, startsAt + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + 0.72);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(startsAt);
        oscillator.stop(startsAt + 0.74);
      });
    } catch {
      // The visual celebration remains available if the browser blocks Web Audio.
    }
  };

  const dateTime = snapshot?.instantIso;
  const newYearSeason = Boolean(snapshot && (snapshot.secondsToNewYear <= 7 * 24 * 60 * 60 || snapshot.isMidnightFinale));
  const showNewYearFireworks = Boolean(snapshot && (snapshot.secondsToNewYear <= 15 || snapshot.isMidnightFinale));
  const showNewYearGreeting = Boolean(snapshot?.isNewYearDay);

  return (
    <div className={styles.positioner}>
      <div
        ref={rootRef}
        data-clock-root
        data-active={clockActive ? "true" : "false"}
        data-motion={motionEnabled ? "on" : "off"}
        data-finale={snapshot?.isFinalMinute ? "true" : "false"}
        data-celebration={showNewYearFireworks || userCelebration ? "true" : "false"}
        data-newyear-season={newYearSeason ? "true" : "false"}
        data-newyear-greeting={showNewYearGreeting ? "true" : "false"}
        className={styles.timepiece}
        role="group"
        aria-label="นาฬิกาและเวลานับถอยหลังสู่ปีใหม่ของประเทศไทย · Bangkok time and New Year countdown"
      >
        <span className={styles.celebrationOverlay} aria-hidden="true">
          {NEW_YEAR_FIREWORKS.map((firework) => (
            <span
              key={firework.id}
              className={styles.firework}
              data-tone={firework.tone}
              style={{ left: firework.x, top: firework.y, animationDelay: firework.delay }}
            />
          ))}
        </span>
        <div className={styles.topline}>
          <span className={styles.eyebrow} lang="en">
            <span className={styles.liveDot} aria-hidden="true" />
            BANGKOK TIME <i aria-hidden="true">·</i> UTC+7
          </span>
          <span className={styles.targetYear} data-clock-target>
            <span lang="th">ปีใหม่ พ.ศ.</span>
            <b lang="th">{snapshot?.targetBuddhistYear ?? "—"}</b>
          </span>
        </div>

        <div className={styles.timeBlock}>
          <time className={styles.digitalTime} data-clock-timer dateTime={dateTime} role="timer" aria-live="off" aria-label="เวลาปัจจุบันในประเทศไทย · Current time in Thailand">
            <span>{snapshot?.hour ?? "––"}</span><i aria-hidden="true">:</i><span>{snapshot?.minute ?? "––"}</span><i aria-hidden="true">:</i><span className={styles.seconds}>{snapshot?.second ?? "––"}</span>
          </time>
        </div>

        <div className={styles.dateBlock}>
          <time data-clock-date-thai dateTime={dateTime}>{snapshot?.thaiDate ?? "กำลังซิงก์เวลาไทย"}</time>
          <span data-clock-date-en lang="en">{snapshot?.englishDate ?? "SYNCING THAILAND TIME"}</span>
        </div>

        {showNewYearGreeting && (
          <>
            <p className={styles.newYearGreeting} lang="th" aria-label="สวัสดีปีใหม่">
              <span>สวัสดีปีใหม่</span>
            </p>
            <button
              type="button"
              className={styles.celebrationSoundButton}
              onClick={() => { void playNewYearSound(); }}
              aria-label="เล่นเสียงฉลองปีใหม่ พร้อมประกายพลุ"
            >
              <Volume2 size={12} strokeWidth={1.8} aria-hidden="true" />
              <span>ฟังเสียงฉลอง</span>
            </button>
          </>
        )}

        <div className={styles.countdown} role="group" aria-label="นับถอยหลังสู่ปีใหม่ · Countdown to New Year">
          {COUNTDOWN_UNITS.map((unit) => {
            const value = snapshot?.[unit.key];
            const displayValue = value === undefined ? "––" : String(value).padStart(2, "0");
            return (
              <div className={styles.unit} data-unit={unit.key} key={unit.key}>
                <b><span className={styles.countdownValue} key={displayValue}>{displayValue}</span></b>
                <span lang="th">{unit.thai}</span>
                <span className={styles.srOnly} lang="en">{unit.english}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
