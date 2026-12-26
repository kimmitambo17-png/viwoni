"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const WATER_KEY = "viwoni_water_glasses";

export default function HealthWidget() {
  const [water, setWater] = useState(0);

  useEffect(() => {
    try {
      const value = Number(window.localStorage.getItem(WATER_KEY));
      if (Number.isInteger(value) && value >= 0 && value <= 8) setWater(value);
    } catch {
      setWater(0);
    }
  }, []);

  function addWater() {
    setWater(value => {
      const next = Math.min(8, value + 1);
      try { window.localStorage.setItem(WATER_KEY, String(next)); } catch { /* Keep the current session usable without browser storage. */ }
      return next;
    });
  }

  return (
    <section className="card widget health-widget">
      <header className="widget-heading"><div><p className="eyebrow">TAKE CARE OF YOU</p><h2><Link href="/health">Health</Link></h2></div><span className="widget-meta">TODAY</span></header>
      <div className="health-columns">
        <div className="health-measure"><span className="eyebrow">WATER</span><strong data-numeric>{water}<small>/8</small></strong><p>glasses today</p><div className="water-dots">{Array.from({ length: 8 }, (_, index) => <i className={index < water ? "filled" : ""} key={index} />)}</div><button aria-label="Add one glass of water" disabled={water >= 8} onClick={addWater} type="button">+ Add glass</button></div>
        <div className="health-measure"><span className="eyebrow">SLEEP</span><strong data-numeric>—<small>/8h</small></strong><p>log sleep in Health</p><div aria-label="Sleep goal progress not logged" className="sleep-dots">{Array.from({ length: 16 }, (_, index) => <i key={index} />)}</div><Link className="health-log-link" href="/health">Open tracker →</Link></div>
      </div>
    </section>
  );
}
