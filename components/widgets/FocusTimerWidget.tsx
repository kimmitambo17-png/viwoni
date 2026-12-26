"use client";

import { useEffect, useState } from "react";

const presets = [15, 30, 45, 60, 90, 120];

export default function FocusTimerWidget() {
  const [minutes, setMinutes] = useState(60);
  const [secondsLeft, setSecondsLeft] = useState(3600);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft(value => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("viwoni:focus-state", { detail: running }));
  }, [running]);

  useEffect(() => {
    if (secondsLeft === 0) setRunning(false);
  }, [secondsLeft]);

  function choose(minutesValue: number) {
    setMinutes(minutesValue);
    setSecondsLeft(minutesValue * 60);
    setRunning(false);
  }

  return (
    <section className="card widget timer-widget">
      <header className="widget-heading"><div><p className="eyebrow">MAKE SPACE TO FOCUS</p><h2>Focus timer</h2></div><span className="timer-live"><i />{running ? "SESSION LIVE" : "READY WHEN YOU ARE"}</span></header>
      <div aria-live="polite" className="timer-countdown" data-numeric>{`${Math.floor(secondsLeft / 60).toString().padStart(2, "0")}:${(secondsLeft % 60).toString().padStart(2, "0")}`}</div>
      <p className="timer-label">{minutes}:00 · Coding Block</p>
      <label className="timer-range-label" htmlFor="focus-duration">Session length <strong>{minutes} min</strong></label>
      <input id="focus-duration" aria-label="Focus session length" className="timer-range" max={120} min={15} onChange={event => choose(Number(event.currentTarget.value))} step={15} type="range" value={minutes} />
      <div className="timer-presets">{presets.map(value => <button aria-pressed={minutes === value} className={minutes === value ? "selected" : ""} key={value} onClick={() => choose(value)} type="button">{value}m</button>)}</div>
      <button className="timer-start" onClick={() => {
        if (secondsLeft === 0) setSecondsLeft(minutes * 60);
        setRunning(value => !value);
      }} type="button">{running ? "Pause session" : secondsLeft === 0 ? "Start again" : "Start focus"}</button>
      <div aria-hidden="true" className="timer-pages"><i className="active" /><i /><i /></div>
    </section>
  );
}
