"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./CelestialTimepiece.module.css";
import { getCelestialClockSnapshot, type CelestialClockSnapshot } from "@/lib/celestial-time";

const COUNTDOWN_UNITS = [
  { key: "days", thai: "วัน", english: "DAYS" },
  { key: "hours", thai: "ชม.", english: "HOURS" },
  { key: "minutes", thai: "นาที", english: "MINUTES" },
  { key: "seconds", thai: "วิ", english: "SECONDS" },
] as const;

const NEW_YEAR_FIREWORKS = [
  { id: "gold", x: "12%", y: "28%", delay: "-0.7s", tone: "gold" },
  { id: "coral", x: "88%", y: "31%", delay: "-1.4s", tone: "coral" },
  { id: "sky", x: "17%", y: "82%", delay: "-2.1s", tone: "sky" },
  { id: "leaf", x: "83%", y: "80%", delay: "-0.2s", tone: "leaf" },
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
  const [inViewport, setInViewport] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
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
        data-celebration={showNewYearFireworks ? "true" : "false"}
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
          <p className={styles.newYearGreeting} lang="th" aria-label="สวัสดีปีใหม่">
            <span>สวัสดีปีใหม่</span>
          </p>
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
