"use client";

import { useEffect, useState } from "react";

const ZONES = [
  { label: "Nairobi", zone: "Africa/Nairobi" },
  { label: "London", zone: "Europe/London" },
  { label: "UTC", zone: "UTC" },
  { label: "New York", zone: "America/New_York" },
  { label: "Tokyo", zone: "Asia/Tokyo" },
];

export default function DualClockWidget() {
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [secondZone, setSecondZone] = useState("Europe/London");
  useEffect(() => {
    setReady(true);
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  function format(zone: string) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  }
  return (
    <section className="card widget dual-clock-widget">
      <p className="eyebrow">WORLD CLOCK</p>
      <div className="dual-clock-row"><span>Nairobi · EAT</span><strong data-numeric>{ready ? format("Africa/Nairobi") : "--:--"}</strong></div>
      <div className="dual-clock-row"><label htmlFor="second-timezone"><select id="second-timezone" aria-label="Second timezone" onChange={event => setSecondZone(event.currentTarget.value)} value={secondZone}>{ZONES.filter(zone => zone.zone !== "Africa/Nairobi").map(zone => <option key={zone.zone} value={zone.zone}>{zone.label}</option>)}</select></label><strong data-numeric>{ready ? format(secondZone) : "--:--"}</strong></div>
    </section>
  );
}
