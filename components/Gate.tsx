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
const mobileNavigation = [
  { label: "Dashboard", icon: "dashboard", href: "/" },
  { label: "Academics", icon: "academics", href: "/academics" },
  { label: "Career", icon: "career", href: "/career" },
  { label: "Money", icon: "money", href: "/finances" },
  { label: "Daily", icon: "daily", href: "/daily" },
] as const;

function MobileNavigationIcon({ name }: { name: typeof mobileNavigation[number]["icon"] }) {
  const paths = {
    dashboard: ["M3 11 12 3l9 8v10h-6v-6H9v6H3z"],
    academics: ["M4 4h16v16H4z", "M8 8h8", "M8 12h8", "M8 16h5"],
    career: ["M4 19 10 13l4 3 6-9", "M14 7h6v6"],
    money: ["M12 2v20", "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
    daily: ["M12 3v2", "M12 19v2", "m4.22 4.22 1.42 1.42", "m18.36 18.36 1.42 1.42", "M3 12h2", "M19 12h2", "m4.22 19.78 1.42-1.42", "m18.36 5.64 1.42-1.42", "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"],
  } satisfies Record<typeof mobileNavigation[number]["icon"], string[]>;
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      {paths[name].map(path => <path d={path} key={path} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />)}
    </svg>
  );
}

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

  async function signOut() {
    const { error } = await db.auth.signOut();
    if (error) setMessage(error.message);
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
        <header className="mobile-header">
          <Link aria-label="Viwoni dashboard" className="mobile-wordmark" href="/"><ViwoniLogo wordmark /></Link>
          <div className="mobile-header-actions">
            <ThemeSwitcher compact />
            <button aria-label="Sign out" className="mobile-signout-button" onClick={() => void signOut()} title="Sign out" type="button">
              <span className="user-avatar">K</span>
            </button>
          </div>
        </header>
        <header className="topbar">
          <WorkspaceTabs editing={editingLayout} pathname={pathname} />
          <div className="topbar-actions"><PreferenceSyncStatus /><ThemeSwitcher compact /><button className="signout-button" onClick={async () => {
            await signOut();
          }} type="button"><span className="user-avatar">K</span><span>Sign out</span></button></div>
        </header>
        {message && <p aria-live="polite" className="workspace-message" role="alert">{message}</p>}
        <main className="workspace-main glass-enter">{children}</main>
      </div>
      <nav aria-label="Primary navigation" className="mobile-bottom-nav">
        {mobileNavigation.map(item => {
          const active = item.href === "/"
            ? pathname === "/"
            : item.href === "/finances"
              ? pathname === "/money" || pathname.startsWith("/finances")
              : pathname.startsWith(item.href);
          return (
            <Link aria-current={active ? "page" : undefined} className={`mobile-nav-link${active ? " active" : ""}`} href={item.href} key={item.href}>
              <MobileNavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <Copilot hidden={editingLayout} />
    </div>
  );
}
