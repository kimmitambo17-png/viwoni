"use client";

const services = [
  { label: "Spotify", href: "https://open.spotify.com/" },
  { label: "YouTube Music", href: "https://music.youtube.com/" },
];

export default function MusicCardWidget() {
  return (
    <section className="card widget music-card-widget">
      <p className="eyebrow">A LITTLE SOUNDTRACK</p>
      <div className="music-card-main"><span aria-hidden="true" className="music-disc">◉</span><div><h2>Music break</h2><p>Pick up where your day takes you.</p></div></div>
      <div className="music-services">{services.map(service => <a href={service.href} key={service.label} rel="noreferrer" target="_blank">Open {service.label} ↗</a>)}</div>
    </section>
  );
}
