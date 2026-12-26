"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";

const forms = ["Cat", "Dog", "Eyes", "Fish", "Orb"] as const;
type PetForm = typeof forms[number];
type PetMood = "Idle" | "Focused" | "Happy" | "Sleepy" | "Excited";
const BASE_GREETING = "Good morning Kim! Ready for a 60 min coding block?";
const QUIPS = ["That was a good pet.", "You always know how to cheer me up.", "Tiny boop, big joy."];
const MOOD_GREETINGS: Record<PetMood, string> = {
  Idle: BASE_GREETING,
  Focused: "Focus sync is on. One thing at a time.",
  Happy: "A little kindness goes a long way!",
  Sleepy: "A little rest can make a big difference.",
  Excited: "That was fun! Let's keep the good energy going.",
};

function Face({ form, mood, gazeX, gazeY, blinking }: { form: PetForm; mood: PetMood; gazeX: number; gazeY: number; blinking: boolean }) {
  const squinting = mood === "Happy" || mood === "Excited";
  const pupil = (x: number, y: number) => <circle className={`pet-pupil${blinking ? " blinking" : ""}`} cx={x + gazeX} cy={y + gazeY} r={blinking ? 0.3 : 1.15} />;
  if (form === "Orb") return <g className="pet-face-orb">
    {Array.from({ length: 28 }, (_, index) => {
      const angle = (index / 28) * Math.PI * 2;
      const radius = 13 + (index % 3) * 2;
      return <circle cx={50 + Math.cos(angle) * radius} cy={50 + Math.sin(angle) * radius} key={index} r={index % 4 === 0 ? 1.3 : 0.75} />;
    })}
    <circle cx="50" cy="50" r="7" />
  </g>;
  if (form === "Eyes") return <g className="pet-face-eyes">
    <ellipse cx="38" cy="49" rx="8" ry={blinking || squinting ? 1 : 12} />
    <ellipse cx="62" cy="49" rx="8" ry={blinking || squinting ? 1 : 12} />
    {!blinking && !squinting && <>{pupil(38, 49)}{pupil(62, 49)}</>}
    <circle className="pet-blush" cx="25" cy="65" r="4" />
    <circle className="pet-blush" cx="75" cy="65" r="4" />
  </g>;
  if (form === "Fish") return <g className="pet-face-fish">
    <path d="M22 50 8 37v26z" />
    <ellipse cx="48" cy="50" rx="28" ry="19" />
    <path d="m43 32 11-11 5 13m-16 34 12 10 5-13" />
    <circle className="pet-eye" cx="62" cy="45" r="3" />{pupil(62, 45)}
    <path d="M51 54q6 5 12 0" />
    <circle className="pet-blush" cx="57" cy="52" r="4" />
    <circle className="pet-bubble-dot" cx="79" cy="31" r="2" />
  </g>;
  const dog = form === "Dog";
  return <g className={dog ? "pet-face-dog" : "pet-face-cat"}>
    {dog
      ? <><path d="M26 34Q7 24 16 62q5 14 15-2" /><path d="M74 34q19-10 10 28-5 14-15-2" /></>
      : <><path d="m24 37-3-24 22 13m12 0 22-13-3 24" /></>}
    <path d="M21 45q0-24 29-24t29 24v19Q79 82 50 82T21 64z" />
    <ellipse className="pet-eye" cx="39" cy="49" rx="3.5" ry={blinking || squinting ? 0.5 : 4.5} />
    <ellipse className="pet-eye" cx="61" cy="49" rx="3.5" ry={blinking || squinting ? 0.5 : 4.5} />
    {!blinking && !squinting && <>{pupil(39, 49)}{pupil(61, 49)}</>}
    <path className="pet-nose" d={dog ? "m46 59q4-5 8 0l-4 4z" : "m46 59 4-3 4 3-4 3z"} />
    <path d="M50 62v5m0 0q-6 6-10 0m10 0q6 6 10 0" />
    <circle className="pet-blush" cx="29" cy="60" r="4" />
    <circle className="pet-blush" cx="71" cy="60" r="4" />
    {mood === "Focused" && <g className="pet-focus-glasses"><rect x="30" y="41" width="17" height="16" rx="5" /><rect x="53" y="41" width="17" height="16" rx="5" /><path d="M47 48h6m-24-1-5-2m46 2 5-2" /></g>}
  </g>;
}

export default function ViwiPetWidget() {
  const [form, setForm] = useState<PetForm>("Cat");
  const [mood, setMood] = useState<PetMood>("Idle");
  const [greeting, setGreeting] = useState(BASE_GREETING);
  const [editingGreeting, setEditingGreeting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [energy, setEnergy] = useState(80);
  const [streak, setStreak] = useState(6);
  const [quip, setQuip] = useState("");
  const [particles, setParticles] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);
  const focusActive = useRef(false);
  const moodTimer = useRef<number | null>(null);
  const particleTimer = useRef<number | null>(null);

  useEffect(() => {
    if (new Date().getHours() >= 22 || new Date().getHours() < 6) setMood("Sleepy");
    try {
      const saved = window.localStorage.getItem("viwoni_avatar");
      if (forms.some(value => value === saved)) setForm(saved as PetForm);
      setGreeting(window.localStorage.getItem("viwoni_greeting") || BASE_GREETING);
    } catch { /* Account preference still loads below. */ }
    let active = true;
    void readUserConfig().then(config => {
      if (!active || !config) return;
      if (forms.some(value => value === config.avatar)) setForm(config.avatar as PetForm);
      if (typeof config.greeting === "string") setGreeting(config.greeting);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
    if (particleTimer.current !== null) window.clearTimeout(particleTimer.current);
  }, []);

  useEffect(() => {
    let blinkTimer = 0;
    let openTimer = 0;
    const schedule = () => {
      blinkTimer = window.setTimeout(() => {
        setBlinking(true);
        openTimer = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 130 + Math.random() * 110);
      }, 1800 + Math.random() * 3900);
    };
    schedule();
    return () => {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(openTimer);
    };
  }, []);

  useEffect(() => {
    const onFocusState = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "boolean") return;
      focusActive.current = event.detail;
      setMood(current => event.detail ? "Focused" : current === "Focused" ? "Idle" : current);
    };
    window.addEventListener("viwoni:focus-state", onFocusState);
    return () => window.removeEventListener("viwoni:focus-state", onFocusState);
  }, []);

  async function changeForm(next: PetForm) {
    setForm(next);
    setMenuOpen(false);
    try { window.localStorage.setItem("viwoni_avatar", next); } catch { /* Account preference is still attempted. */ }
    await saveUserConfig({ avatar: next }).catch(() => undefined);
  }

  function trackPointer(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setGaze({
      x: Math.max(-2.2, Math.min(2.2, ((event.clientX - bounds.left) / bounds.width - 0.5) * 4.4)),
      y: Math.max(-2.2, Math.min(2.2, ((event.clientY - bounds.top) / bounds.height - 0.5) * 4.4)),
    });
  }

  function pet() {
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
    setMood("Happy");
    setQuip(QUIPS[Math.floor(Math.random() * QUIPS.length)]);
    moodTimer.current = window.setTimeout(() => setMood(focusActive.current ? "Focused" : "Idle"), 1800);
  }

  function action(kind: "Feed" | "Play") {
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
    if (particleTimer.current !== null) window.clearTimeout(particleTimer.current);
    setMood(kind === "Feed" ? "Happy" : "Excited");
    setEnergy(value => Math.min(100, value + (kind === "Feed" ? 15 : 5)));
    if (kind === "Play") setStreak(value => value + 1);
    setParticles(true);
    particleTimer.current = window.setTimeout(() => setParticles(false), 1100);
    setQuip(kind === "Feed" ? "Yum! Thank you!" : "Best play break ever!");
    moodTimer.current = window.setTimeout(() => setMood(focusActive.current ? "Focused" : "Idle"), 1800);
  }

  function updateGreeting(value: string) {
    setGreeting(value);
    try { window.localStorage.setItem("viwoni_greeting", value); } catch { /* Account sync still runs. */ }
    void saveUserConfig({ greeting: value }).catch(() => undefined);
  }

  return (
    <section className="card widget pet-widget">
      <header className="widget-heading">
        <div><p className="eyebrow">YOUR LITTLE SIDEKICK</p><h2>Viwoni — Your AI companion</h2></div>
        <div className="pet-form-menu">
          <button aria-expanded={menuOpen} aria-label="Change Viwoni avatar" onClick={() => setMenuOpen(open => !open)} type="button">···</button>
          {menuOpen && <div className="pet-form-options">{forms.map(value => <button aria-pressed={form === value} key={value} onClick={() => void changeForm(value)} type="button">{value}</button>)}</div>}
        </div>
      </header>
      <div className="pet-main">
        <div className={`pet-avatar pet-${form.toLowerCase()} mood-${mood.toLowerCase()}${particles ? " pet-animated" : ""}`}>
          <button aria-label={`Pet Viwoni, currently ${mood}`} className="pet-face-button" onClick={pet} onPointerMove={trackPointer} type="button">
            <svg aria-hidden="true" className={`pet-face-art${form === "Orb" ? " pet-orb-art" : ""}`} viewBox="0 0 100 100"><Face blinking={blinking} form={form} gazeX={gaze.x} gazeY={gaze.y} mood={mood} /></svg>
          </button>
          {particles && <div aria-hidden="true" className="pet-particles">{["♥", "•", "✦", "♥", "•"].map((item, index) => <i key={index} style={{ left: `${18 + index * 15}%` }}>{item}</i>)}</div>}
        </div>
        <div className="pet-bubble">{quip || (mood === "Idle" ? greeting : MOOD_GREETINGS[mood])}</div>
      </div>
      <button aria-expanded={editingGreeting} className="pet-greeting-edit" onClick={() => setEditingGreeting(open => !open)} type="button">{editingGreeting ? "Close greeting editor" : "Customize greeting"}</button>
      {editingGreeting && <label className="pet-greeting-field">Your greeting<input maxLength={120} onChange={event => updateGreeting(event.currentTarget.value)} value={greeting} /></label>}
      <div className="pet-status"><span>mood: {mood}</span><span>energy: {energy}%</span><span>streak: {streak} days</span></div>
      <div className="pet-actions">
        <button onClick={() => action("Feed")} type="button">♥ Feed</button>
        <button onClick={() => action("Play")} type="button">↗ Play</button>
        <button onClick={() => window.dispatchEvent(new Event("viwoni:open-copilot"))} type="button">✳ Ask</button>
      </div>
    </section>
  );
}
