"use client";

import { useEffect, useState } from "react";

const STREAK_KEY = "viwoni_daily_streak";
type Streak = { count: number; lastDate: string };

function localDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function DailyStreakWidget() {
  const [streak, setStreak] = useState<Streak>({ count: 0, lastDate: "" });
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem(STREAK_KEY) ?? "null");
      if (value && typeof value === "object" && "count" in value && "lastDate" in value) {
        const saved = value as Streak;
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const key = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
        setStreak(saved.lastDate === key || saved.lastDate === localDateKey() ? saved : { count: 0, lastDate: "" });
        setChecked(saved.lastDate === localDateKey());
      }
    } catch { /* Start a fresh streak if local data is unreadable. */ }
  }, []);
  function completeToday() {
    if (checked) return;
    const next = { count: streak.count + 1, lastDate: localDateKey() };
    setStreak(next);
    setChecked(true);
    try { window.localStorage.setItem(STREAK_KEY, JSON.stringify(next)); } catch { /* Session state remains interactive. */ }
  }
  return (
    <section className="card widget daily-streak-widget">
      <p className="eyebrow">SHOW UP FOR YOURSELF</p>
      <strong className="streak-count" data-numeric>{streak.count}<small> day streak</small></strong>
      <div aria-label="Weekly habit streak" className="streak-dots">{Array.from({ length: 7 }, (_, index) => <i className={index < Math.min(streak.count, 7) ? "filled" : ""} key={index} />)}</div>
      <button disabled={checked} onClick={completeToday} type="button">{checked ? "Today complete ✓" : "Mark today complete"}</button>
    </section>
  );
}
