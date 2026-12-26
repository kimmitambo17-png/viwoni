"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import Copilot from "@/components/Copilot";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import { db } from "@/lib/db";
import { usePathname } from "next/navigation";
import PreferenceSyncStatus from "@/components/PreferenceSyncStatus";
import ViwoniLogo from "@/components/ViwoniLogo";
import WorkspaceTabs from "@/components/WorkspaceTabs";

const navigation = [
  { label: "Dashboard", mark: "⌂", href: "/" },
  { label: "Messages", mark: "✳", href: "#messages", action: "messages" },
  { label: "Calendar", mark: "▦", href: "/#coming-up-calendar" },
  { label: "Tasks", mark: "✓", href: "/#today-tasks" },
  { label: "Courses", mark: "▤", href: "/academics" },
  { label: "Analytics", mark: "◷", href: "/career" },
  { label: "Goals", mark: "◎", href: "/finances" },
  { label: "Daily", mark: "☼", href: "/daily" },
];

export default function Gate({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean>();
  const [message, setMessage] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    if (!db) {
      setSignedIn(false);
      return;
    }

    const { data } = db.auth.onAuthStateChange((_, s) => setSignedIn(!!s));
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) {
      setMessage("Supabase is not configured yet.");
      return;
    }

    const f = new FormData(e.currentTarget);
    const creds = { email: String(f.get("email")), password: String(f.get("password")) };
    const up = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "up";
    const { error } = up ? await db.auth.signUp(creds) : await db.auth.signInWithPassword(creds);
    setMessage(error?.message ?? (up ? "Check your email if confirmation is on." : ""));
  }

  useEffect(() => {
    const onEditing = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "boolean") return;
      setEditingLayout(event.detail);
    };
    window.addEventListener("viwoni:layout-editing", onEditing);
    return () => window.removeEventListener("viwoni:layout-editing", onEditing);
  }, []);

  if (signedIn === undefined) return <p className="p-6"><ViwoniLogo wordmark /></p>;
  if (!signedIn) return (
    <form onSubmit={submit} className="card auth-card glass-enter mx-auto mt-20 flex max-w-sm flex-col gap-3">
      <h1 className="text-2xl font-bold"><ViwoniLogo wordmark /></h1>
      <ThemeSwitcher />
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" minLength={8} required />
      <button value="in">Sign in</button><button value="up">Create account</button>
      {message && <p className="guard-message" role="alert">{message}</p>}
    </form>
  );
  return (
    <div className={`app-shell${sidebarOpen ? " sidebar-expanded" : ""}`}>
      <aside className="sidebar">
        <Link aria-label="Viwoni dashboard" className="wordmark" href="/"><ViwoniLogo wordmark /></Link>
        <button aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"} className="sidebar-toggle" onClick={() => setSidebarOpen(open => !open)} type="button">{sidebarOpen ? "‹" : "›"}</button>
        <nav aria-label="Workspace navigation" className="sidebar-navigation">
          {navigation.map(item => <Link aria-current={pathname === item.href ? "page" : undefined} aria-label={item.label} className="sidebar-link" href={item.href} key={item.label} onClick={item.action ? event => { event.preventDefault(); window.dispatchEvent(new Event("viwoni:open-copilot")); } : undefined} title={item.label}><span aria-hidden="true">{item.mark}</span><b>{item.label}</b></Link>)}
        </nav>
        <div className="sidebar-utilities">
          <button aria-label="Edit dashboard layout" className="sidebar-link" onClick={() => window.dispatchEvent(new Event("viwoni:edit-layout"))} type="button"><span aria-hidden="true">⚙</span><b>Settings</b></button>
          <Link aria-label="Notifications and upcoming items" className="sidebar-link" href="/#coming-up-calendar" title="Notifications"><span aria-hidden="true">♧</span><b>Notifications</b></Link>
          <Link aria-label="Calendar" className="sidebar-link" href="/#coming-up-calendar" title="Calendar"><span aria-hidden="true">▦</span><b>Calendar</b></Link>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <WorkspaceTabs editing={editingLayout} pathname={pathname} />
          <div className="topbar-actions"><PreferenceSyncStatus /><ThemeSwitcher compact /><button className="signout-button" onClick={async () => {
            const { error } = await db.auth.signOut();
            if (error) setMessage(error.message);
          }} type="button"><span className="user-avatar">K</span><span>Sign out</span></button></div>
        </header>
        {message && <p aria-live="polite" className="workspace-message" role="alert">{message}</p>}
        <main className="workspace-main glass-enter">{children}</main>
      </div>
      <Copilot hidden={editingLayout} />
    </div>
  );
}
