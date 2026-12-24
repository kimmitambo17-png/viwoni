"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import Copilot from "@/components/Copilot";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import { getDb } from "@/lib/db";

export default function Gate({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean>();
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.addEventListener("viwoni:changed", refresh);
    return () => window.removeEventListener("viwoni:changed", refresh);
  }, []);
  useEffect(() => {
    try {
      const { data } = getDb().auth.onAuthStateChange((_, s) => setSignedIn(!!s));
      return () => data.subscription.unsubscribe();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Supabase is not configured.");
      setSignedIn(false);
    }
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const creds = { email: String(f.get("email")), password: String(f.get("password")) };
    const up = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "up";
    try {
      const db = getDb();
      const { error } = up ? await db.auth.signUp(creds) : await db.auth.signInWithPassword(creds);
      setMessage(error?.message ?? (up ? "Check your email if confirmation is on." : ""));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not reach Supabase.");
    }
  }

  if (signedIn === undefined) return <p className="p-6">Loading…</p>;
  if (!signedIn) return (
    <form onSubmit={submit} className="card auth-card glass-enter mx-auto mt-20 flex max-w-sm flex-col gap-3">
      <h1 className="text-2xl font-bold">Viwoni</h1>
      <ThemeSwitcher />
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" minLength={8} required />
      <button value="in">Sign in</button><button value="up">Create account</button>
      {message && <p className="guard-message" role="alert">{message}</p>}
    </form>
  );
  return (
    <main className="mx-auto max-w-5xl p-4">
      <nav aria-label="Primary navigation" className="glass glass-strong liquid-glass liquid-sheen flex flex-wrap items-center gap-3 p-3">
        <b className="mr-auto text-2xl">Viwoni</b>
        <Link className="nav-pill liquid-pill liquid-sheen" href="/">Dashboard</Link><Link className="nav-pill liquid-pill liquid-sheen" href="/academics">Academics</Link><Link className="nav-pill liquid-pill liquid-sheen" href="/career">Career</Link><Link className="nav-pill liquid-pill liquid-sheen" href="/health">Health</Link><Link className="nav-pill liquid-pill liquid-sheen" href="/finances">Money</Link><Link className="nav-pill liquid-pill liquid-sheen" href="/daily">Daily</Link>
        <ThemeSwitcher compact />
        <button onClick={() => getDb().auth.signOut()}>Sign out</button>
      </nav>
      <div key={version} className="glass-enter pb-20">{children}</div>
      <Copilot />
    </main>
  );
}
