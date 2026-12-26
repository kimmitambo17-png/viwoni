"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";
import { db } from "@/lib/db";

const TABS = [
  { id: "dashboard", label: "Dashboard", href: "/" },
  { id: "academics", label: "Academics", href: "/academics" },
  { id: "career", label: "Career", href: "/career" },
  { id: "health", label: "Health", href: "/health" },
  { id: "money", label: "Money", href: "/finances" },
  { id: "daily", label: "Daily", href: "/daily" },
];
const TAB_ORDER_KEY = "viwoni_dashboard_tabs";

function isTabId(value: unknown): value is string {
  return TABS.some(tab => tab.id === value);
}

function SortableTab({ id, label, href, active, editing }: {
  id: string;
  label: string;
  href: string;
  active: boolean;
  editing: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editing });
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`top-tab${active ? " active" : ""}${editing ? " tab-editing" : ""}${isDragging ? " is-dragging" : ""}`}
      href={href}
      ref={setNodeRef}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition }}
      {...attributes}
      {...listeners}
    >{label}</Link>
  );
}

export default function WorkspaceTabs({ editing, pathname }: { editing: boolean; pathname: string }) {
  const [order, setOrder] = useState(TABS.map(tab => tab.id));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }));

  useEffect(() => {
    let active = true;
    const syncTabs = async () => {
      try {
        const config = await readUserConfig();
        if (!active || !Array.isArray(config?.tabs)) return;
        const saved = config.tabs.filter(isTabId);
        const next = [...saved, ...TABS.map(tab => tab.id).filter(id => !saved.includes(id))];
        setOrder(next);
        window.localStorage.setItem(TAB_ORDER_KEY, JSON.stringify(next));
      } catch {
        window.dispatchEvent(new CustomEvent("viwoni:preferences-sync", { detail: { status: "error", message: "Tab order could not be synced from your account." } }));
      }
    };
    try {
      const saved = window.localStorage.getItem(TAB_ORDER_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(isTabId);
          setOrder([...valid, ...TABS.map(tab => tab.id).filter(id => !valid.includes(id))]);
        }
      }
    } catch {
      window.dispatchEvent(new CustomEvent("viwoni:preferences-sync", { detail: { status: "error", message: "Saved tab order could not be loaded." } }));
    }
    void syncTabs();
    const { data } = db.auth.onAuthStateChange(() => { void syncTabs(); });
    const resetTabs = () => {
      const next = TABS.map(tab => tab.id);
      setOrder(next);
      try { window.localStorage.setItem(TAB_ORDER_KEY, JSON.stringify(next)); } catch {
        window.dispatchEvent(new CustomEvent("viwoni:preferences-sync", { detail: { status: "error", message: "Default tab order could not be saved." } }));
      }
      void saveUserConfig({ tabs: next }).catch(() => undefined);
    };
    window.addEventListener("viwoni:reset-tabs", resetTabs);
    return () => {
      active = false;
      window.removeEventListener("viwoni:reset-tabs", resetTabs);
      data.subscription.unsubscribe();
    };
  }, []);

  function reorder(event: DragEndEvent) {
    if (!editing || !event.over || event.active.id === event.over.id) return;
    const oldIndex = order.indexOf(String(event.active.id));
    const newIndex = order.indexOf(String(event.over.id));
    const next = arrayMove(order, oldIndex, newIndex);
    setOrder(next);
    try { window.localStorage.setItem(TAB_ORDER_KEY, JSON.stringify(next)); } catch {
      window.dispatchEvent(new CustomEvent("viwoni:preferences-sync", { detail: { status: "error", message: "Tab order changed, but this browser could not save it." } }));
    }
    void saveUserConfig({ tabs: next }).catch(() => undefined);
  }

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={reorder} sensors={sensors}>
      <SortableContext items={order} strategy={horizontalListSortingStrategy}>
        <nav aria-label="Workspace sections" className="top-tabs">
          {order.map(id => {
            const tab = TABS.find(item => item.id === id);
            return tab ? <SortableTab active={pathname === tab.href} editing={editing} href={tab.href} id={tab.id} key={tab.id} label={tab.label} /> : null;
          })}
        </nav>
      </SortableContext>
    </DndContext>
  );
}
