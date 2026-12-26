"use client";

import { useEffect, useState } from "react";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";

const forms = ["Cat", "Dog", "Eyes", "Fish", "Orb"] as const;
type PetMood = "Idle" | "Focused" | "Happy" | "Sleepy";
const greetings: Record<PetMood, string> = {
  Idle: "Good morning Kim! Ready for a 60 min coding block?",
  Focused: "One thing at a time. You've got this.",
  Happy: "Nice work! Keep that momentum going.",
  Sleepy: "A little rest can make a big difference.",
};

export default function ViwoniPetWidget() {
  const [form, setForm] = useState<(typeof forms)[number]>("Cat");
  const [mood, setMood] = useState<PetMood>("Idle");
  const [greeting, setGreeting] = useState(greetings.Idle);
  const [editingGreeting, setEditingGreeting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("viwoni_avatar");
      if (forms.some(value => value === saved)) setForm(saved as (typeof forms)[number]);
      setGreeting(window.localStorage.getItem("viwoni_greeting") || greetings.Idle);
    } catch {
      setNotice("Avatar preference could not be loaded.");
    }
    let active = true;
    void readUserConfig().then(config => {
      if (!active || !config || !forms.some(value => value === config.avatar)) return;
      const saved = config.avatar as (typeof forms)[number];
      setForm(saved);
      try { window.localStorage.setItem("viwoni_avatar", saved); } catch { setNotice("Avatar synced, but this browser could not save it."); }
    }).catch(() => {
      if (active) setNotice("Avatar loaded from this device; account sync failed.");
    });
    return () => { active = false; };
  }, []);

  async function changeForm(next: (typeof forms)[number]) {
    setForm(next);
    setMenuOpen(false);
    try {
      window.localStorage.setItem("viwoni_avatar", next);
      await saveUserConfig({ avatar: next });
      setNotice("");
    } catch {
      setNotice("Avatar saved on this device; account sync failed.");
    }
  }

  function react(action: "Feed" | "Play" | "Ask") {
    setMood(action === "Feed" ? "Happy" : action === "Play" ? "Happy" : "Focused");
    setNotice(action === "Ask" ? "Your AI companion is ready in the chat." : `Viwoni loved ${action.toLowerCase()} time.`);
    if (action === "Ask") window.dispatchEvent(new Event("viwoni:open-copilot"));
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
        <div aria-label={`${form}, ${mood}`} className={`pet-avatar pet-${form.toLowerCase()} mood-${mood.toLowerCase()}`} role="img">
          {form === "Cat" ? "🐈" : form === "Dog" ? "🐕" : form === "Eyes" ? <span className="pet-eyes"><i /><i /></span> : form === "Fish" ? "🐟" : <span className="pet-orb" />}
        </div>
        <div className="pet-bubble">{mood === "Idle" ? greeting : greetings[mood]}</div>
      </div>
      <button aria-expanded={editingGreeting} className="pet-greeting-edit" onClick={() => setEditingGreeting(open => !open)} type="button">{editingGreeting ? "Close greeting editor" : "Customize greeting"}</button>
      {editingGreeting && <label className="pet-greeting-field">Your greeting<input maxLength={120} onChange={event => {
        const next = event.currentTarget.value;
        setGreeting(next);
        try { window.localStorage.setItem("viwoni_greeting", next); } catch { setNotice("Greeting could not be saved on this device."); }
      }} value={greeting} /></label>}
      <div className="pet-status"><span>mood: {mood}</span><span>energy: 80%</span><span>streak: 6 days</span></div>
      <div className="pet-actions">
        <button onClick={() => react("Feed")} type="button">♥ Feed</button>
        <button onClick={() => react("Play")} type="button">↗ Play</button>
        <button onClick={() => react("Ask")} type="button">✳ Ask</button>
      </div>
      {notice && <p aria-live="polite" className="widget-notice">{notice}</p>}
    </section>
  );
}
