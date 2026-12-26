"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useUnits } from "@/components/useUnits";
import { DEFAULT_WIDGETS, widgetRegistry, type WidgetId, type WidgetSize } from "@/lib/widgetRegistry";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";
import { db } from "@/lib/db";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";

const LAYOUT_KEY = "viwoni_dashboard_layout";
const SIZES_KEY = "viwoni_dashboard_sizes";
const SIZES: WidgetSize[] = ["1x1", "2x1", "2x2", "full"];

function isWidgetId(value: unknown): value is WidgetId {
  return widgetRegistry.some(widget => widget.id === value);
}

function normalizeOrder(value: unknown): WidgetId[] | null {
  if (!Array.isArray(value)) return null;
  const valid = value.filter(isWidgetId);
  return [...new Set(valid)];
}

function normalizeSizes(value: unknown): Partial<Record<WidgetId, WidgetSize>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const sizes: Partial<Record<WidgetId, WidgetSize>> = {};
  for (const [id, size] of Object.entries(value)) {
    if (isWidgetId(id) && SIZES.includes(size as WidgetSize)) sizes[id] = size as WidgetSize;
  }
  return sizes;
}

function SortableWidget({ id, size, editing, onSize, onRemove, children }: {
  id: WidgetId;
  size: WidgetSize;
  editing: boolean;
  onSize: (size: WidgetSize) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editing });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };
  return (
    <div className={`dashboard-grid-item size-${size}${editing ? " widget-editing" : ""}${isDragging ? " is-dragging" : ""}`} data-widget={id} id={id === "calendar" ? "coming-up-calendar" : id === "tasks" ? "today-tasks" : undefined} ref={setNodeRef} style={style}>
      {editing && <div className="widget-edit-toolbar">
        <button aria-label={`Drag to reorder ${widgetRegistry.find(widget => widget.id === id)?.label ?? id}`} className="widget-drag-handle" type="button" {...attributes} {...listeners}>⠿</button>
        <select aria-label={`Size for ${id}`} onChange={event => onSize(event.currentTarget.value as WidgetSize)} value={size}>{SIZES.map(value => <option key={value} value={value}>{value === "full" ? "Full width" : value}</option>)}</select>
        <button aria-label={`Remove ${widgetRegistry.find(widget => widget.id === id)?.label ?? id}`} className="widget-remove" onClick={onRemove} type="button">×</button>
      </div>}
      {children}
    </div>
  );
}

function WidgetPicker({ active, onToggle, onReset, onClose }: {
  active: WidgetId[];
  onToggle: (id: WidgetId) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const categories = ["Time & Focus", "Productivity & JKUAT", "Media, Health & Dev"] as const;
  const matches = (widget: typeof widgetRegistry[number]) => `${widget.label} ${widget.description} ${widget.category}`.toLowerCase().includes(query.toLowerCase());
  return (
    <div className="widget-picker-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <aside aria-label="Widget catalog" aria-modal="true" className="widget-picker" role="dialog">
        <header className="widget-picker-header"><div><p className="eyebrow">PERSONALIZE YOUR SPACE</p><h2>Add a widget</h2></div><button aria-label="Close widget catalog" onClick={onClose} type="button">×</button></header>
        <input aria-label="Search widgets" onChange={event => setQuery(event.currentTarget.value)} placeholder="Search widgets…" value={query} />
        <div className="widget-picker-list">
          {categories.map(category => {
            const widgets = widgetRegistry.filter(widget => widget.category === category && matches(widget));
            if (!widgets.length) return null;
            return <section key={category}><p className="eyebrow">{category}</p>{widgets.map(widget => <article className="widget-picker-item" key={widget.id}>
              <div><strong>{widget.label}</strong><p>{widget.description}</p></div>
              <button aria-pressed={active.includes(widget.id)} onClick={() => onToggle(widget.id)} type="button">{active.includes(widget.id) ? "Added ✓" : "+ Add"}</button>
            </article>)}</section>;
          })}
          {!widgetRegistry.some(matches) && <p className="widget-empty">No matching widgets. Try another search.</p>}
        </div>
        <footer className="widget-picker-footer"><button onClick={onReset} type="button">Reset to Nothing Default</button><button onClick={onClose} type="button">Done</button></footer>
      </aside>
    </div>
  );
}

export default function Dashboard() {
  const { units, error } = useUnits();
  const [widgets, setWidgets] = useState<WidgetId[]>(DEFAULT_WIDGETS);
  const [sizes, setSizes] = useState<Partial<Record<WidgetId, WidgetSize>>>({});
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [layoutMessage, setLayoutMessage] = useState("");
  const availableWidgets = useMemo(() => widgets.flatMap(id => {
    const widget = widgetRegistry.find(entry => entry.id === id);
    return widget ? [widget] : [];
  }), [widgets]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit-layout") === "1") {
      setEditing(true);
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("viwoni:layout-editing", { detail: true })), 0);
      window.history.replaceState(null, "", window.location.pathname);
    }
    try {
      const savedOrder = window.localStorage.getItem(LAYOUT_KEY);
      const savedSizes = window.localStorage.getItem(SIZES_KEY);
      if (savedOrder) {
        const order = normalizeOrder(JSON.parse(savedOrder));
        if (order) setWidgets(order);
      }
      if (savedSizes) setSizes(normalizeSizes(JSON.parse(savedSizes)));
    } catch {
      setLayoutMessage("Saved dashboard layout could not be loaded.");
    }

    let active = true;
    const syncLayout = async () => {
      try {
        const config = await readUserConfig();
        if (!active || !config) return;
        const order = normalizeOrder(config.widgets);
        const nextSizes = normalizeSizes(config.widgetSizes);
        if (order) {
          setWidgets(order);
          window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(order));
        }
        if (Object.keys(nextSizes).length) {
          setSizes(nextSizes);
          window.localStorage.setItem(SIZES_KEY, JSON.stringify(nextSizes));
        }
      } catch {
        if (active) setLayoutMessage("Could not sync your layout from your account. Retry from the sync status.");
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
    const toggleEdit = () => setEditing(value => {
      const next = !value;
      window.dispatchEvent(new CustomEvent("viwoni:layout-editing", { detail: next }));
      return next;
    });
    window.addEventListener("viwoni:edit-layout", toggleEdit);
    return () => window.removeEventListener("viwoni:edit-layout", toggleEdit);
  }, []);

  function setEditMode(enabled: boolean) {
    setEditing(enabled);
    window.dispatchEvent(new CustomEvent("viwoni:layout-editing", { detail: enabled }));
  }

  function persistLayout(nextWidgets: WidgetId[], nextSizes = sizes) {
    setWidgets(nextWidgets);
    setSizes(nextSizes);
    try {
      window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(nextWidgets));
      window.localStorage.setItem(SIZES_KEY, JSON.stringify(nextSizes));
    } catch {
      setLayoutMessage("Layout updated, but this browser could not save it.");
    }
    void saveUserConfig({ widgets: nextWidgets, widgetSizes: nextSizes }).then(
      () => setLayoutMessage(""),
      () => setLayoutMessage("Layout saved on this device; account sync failed. Use Retry in the status pill."),
    );
  }

  function toggleWidget(id: WidgetId) {
    const next = widgets.includes(id) ? widgets.filter(value => value !== id) : [...widgets, id];
    persistLayout(next);
  }

  function setWidgetSize(id: WidgetId, size: WidgetSize) {
    persistLayout(widgets, { ...sizes, [id]: size });
  }

  function reorder(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    const from = widgets.indexOf(String(event.active.id) as WidgetId);
    const to = widgets.indexOf(String(event.over.id) as WidgetId);
    if (from < 0 || to < 0) return;
    persistLayout(arrayMove(widgets, from, to));
  }

  function reset() {
    const nextSizes = Object.fromEntries(widgetRegistry.map(widget => [widget.id, widget.defaultSize])) as Partial<Record<WidgetId, WidgetSize>>;
    persistLayout(DEFAULT_WIDGETS, nextSizes);
    window.dispatchEvent(new Event("viwoni:reset-tabs"));
    setPickerOpen(false);
  }

  if (!units) return <p className="p-4">{error || "Loading your dashboard…"}</p>;

  return (
    <div className="dashboard-content">
      <header className="dashboard-welcome">
        <div><p className="eyebrow">YOUR DAY, IN ONE PLACE</p><h1>HELLO KIM<span>.</span></h1><p className="text-muted">A little structure goes a long way. Here’s your command center.</p></div>
        <div className="dashboard-layout-actions">
          {editing && <button className="edit-layout-button" onClick={() => setPickerOpen(true)} type="button">＋ Add widget</button>}
          <button aria-expanded={editing} className={`edit-layout-button${editing ? " is-active" : ""}`} onClick={() => setEditMode(!editing)} type="button">{editing ? "Done editing" : "Edit layout"} <span aria-hidden="true">⌘</span></button>
        </div>
      </header>
      {layoutMessage && <p aria-live="polite" className="layout-message">{layoutMessage}</p>}
      <DndContext collisionDetection={closestCenter} onDragEnd={reorder} sensors={sensors}>
        <SortableContext items={widgets} strategy={rectSortingStrategy}>
          <div className={`dashboard-grid${editing ? " dashboard-grid-editing" : ""}`}>
            {availableWidgets.map(({ id, component: Widget }) => (
              <SortableWidget editing={editing} id={id} key={id} onRemove={() => toggleWidget(id)} onSize={size => setWidgetSize(id, size)} size={sizes[id] ?? widgetRegistry.find(item => item.id === id)?.defaultSize ?? "2x1"}>
                <Widget units={units} />
              </SortableWidget>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {pickerOpen && <WidgetPicker active={widgets} onClose={() => setPickerOpen(false)} onReset={reset} onToggle={toggleWidget} />}
    </div>
  );
}
