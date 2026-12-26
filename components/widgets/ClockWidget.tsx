"use client";

import { useEffect, useState } from "react";

export default function ClockWidget() {
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => time.find(item => item.type === type)?.value ?? "00";
  return (
    <section className="card widget clock-widget">
      <p className="eyebrow">NAIROBI · EAT (UTC+3)</p>
      <div aria-label={ready ? `${part("hour")}:${part("minute")}:${part("second")} East Africa Time` : "Nairobi East Africa clock"} className="clock-digits" data-numeric>
        <span>{ready ? part("hour") : "--"}</span><i>:</i><span>{ready ? part("minute") : "--"}</span><i className="clock-seconds">:</i><span className="clock-seconds">{ready ? part("second") : "--"}</span>
      </div>
      <p className="clock-date">{ready ? new Intl.DateTimeFormat("en", { timeZone: "Africa/Nairobi", weekday: "long", month: "long", day: "numeric" }).format(now) : " "}</p>
    </section>
  );
}
