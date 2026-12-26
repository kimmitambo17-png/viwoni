"use client";

import { useEffect, useMemo, useState } from "react";
import { useUnits } from "@/components/useUnits";
import { widgetRegistry, type WidgetId } from "@/lib/widgetRegistry";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";
import { db } from "@/lib/db";

const LAYOUT_KEY = "viwoni_dashboard_widgets";
const defaultWidgets: WidgetId[] = ["academics", "calendar", "companion", "focus", "tasks", "money", "career", "health"];

function isWidgetId(value: unknown): value is WidgetId {
  return widgetRegistry.some(widget => widget.id === value);
}

export default function Dashboard() {
  const { units, error } = useUnits();
  const [widgets, setWidgets] = useState<WidgetId[]>(defaultWidgets);
  const [editing, setEditing] = useState(false);
  const [layoutMessage, setLayoutMessage] = useState("");
  const availableWidgets = useMemo(() => widgetRegistry.filter(widget => widgets.includes(widget.id)), [widgets]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit-layout") === "1") {
      setEditing(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
    try {
      const saved = window.localStorage.getItem(LAYOUT_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setWidgets(parsed.filter(isWidgetId));
      }
    } catch {
      setLayoutMessage("Saved layout could not be loaded from this device.");
    }

    let active = true;
    const syncLayout = async () => {
      try {
        const config = await readUserConfig();
        if (!active || !config || !Array.isArray(config.widgets)) return;
        const saved = config.widgets.filter(isWidgetId);
        if (saved.length) {
          setWidgets(saved);
          window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(saved));
        }
      } catch {
        if (active) setLayoutMessage("Could not sync your layout from your account.");
      }
    };
    void syncLayout();
    const { data } = db.auth.onAuthStateChange(() => { void syncLayout(); });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const toggleEdit = () => setEditing(value => !value);
    window.addEventListener("viwoni:edit-layout", toggleEdit);
    return () => window.removeEventListener("viwoni:edit-layout", toggleEdit);
  }, []);

  function toggleWidget(id: WidgetId) {
    const next = widgets.includes(id) ? widgets.filter(value => value !== id) : [...widgets, id];
    setWidgets(next);
    try {
      window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(next));
    } catch {
      setLayoutMessage("Layout changed, but this browser could not save it.");
    }
    void saveUserConfig({ widgets: next }).then(
      () => setLayoutMessage("Layout synced to your account."),
      () => setLayoutMessage("Layout saved on this device; account sync failed."),
    );
  }

  if (!units) return <p className="p-4">{error || "Loading your dashboard…"}</p>;

  return (
    <div className="dashboard-content">
      <header className="dashboard-welcome">
        <div><p className="eyebrow">YOUR DAY, IN ONE PLACE</p><h1>HELLO KIM<span>.</span></h1><p className="text-muted">A little structure goes a long way. Here’s your command center.</p></div>
        <button aria-expanded={editing} className={`edit-layout-button${editing ? " is-active" : ""}`} onClick={() => setEditing(value => !value)} type="button">{editing ? "Done editing" : "Edit layout"} <span aria-hidden="true">⌘</span></button>
      </header>
      {editing && <section aria-label="Widget catalog" className="widget-catalog">
        <div><p className="eyebrow">WIDGET CATALOG</p><strong>Choose what belongs on your dashboard</strong></div>
        {widgetRegistry.map(widget => <label key={widget.id}><input checked={widgets.includes(widget.id)} onChange={() => toggleWidget(widget.id)} type="checkbox" />{widget.label}</label>)}
      </section>}
      {layoutMessage && <p aria-live="polite" className="layout-message">{layoutMessage}</p>}
      <div className="dashboard-grid">
        {availableWidgets.map(({ id, component: Widget }) => <div className={`dashboard-grid-item widget-${id}`} data-widget={id} id={id === "calendar" ? "coming-up-calendar" : id === "tasks" ? "today-tasks" : undefined} key={id}><Widget units={units} /></div>)}
      </div>
    </div>
  );
}
