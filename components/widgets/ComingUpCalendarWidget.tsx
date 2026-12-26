"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type EventKind = "Event" | "Assignment" | "Task";
type CalendarEvent = { id: string; date: string; title: string; kind: EventKind; cancelled: boolean };
const STORAGE_KEY = "viwoni_calendar_events";
const filters = ["All", "Events", "Assignments", "Tasks", "Cancelled"] as const;

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function ComingUpCalendarWidget() {
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [title, setTitle] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setEvents(parsed as CalendarEvent[]);
      }
    } catch {
      setEvents([]);
    } finally {
      setStorageLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); } catch { /* Device storage may be unavailable. */ }
  }, [events, storageLoaded]);

  const month = useMemo(() => new Date(Number(selectedDate.slice(0, 4)), Number(selectedDate.slice(5, 7)) - 1, 1), [selectedDate]);
  const dates = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);
  const selectedEvents = events.filter(event => event.date === selectedDate && (
    filter === "All"
    || (filter === "Events" && event.kind === "Event" && !event.cancelled)
    || (filter === "Assignments" && event.kind === "Assignment" && !event.cancelled)
    || (filter === "Tasks" && event.kind === "Task" && !event.cancelled)
    || (filter === "Cancelled" && event.cancelled)
  ));

  function addEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = title.trim();
    if (!name) return;
    setEvents(previous => [...previous, {
      id: crypto.randomUUID(),
      date: selectedDate,
      title: name,
      kind: form.get("kind") === "Assignment" ? "Assignment" : form.get("kind") === "Task" ? "Task" : "Event",
      cancelled: false,
    }]);
    setTitle("");
    event.currentTarget.reset();
  }

  return (
    <section className="card widget calendar-widget">
      <header className="widget-heading">
        <div><p className="eyebrow">PLAN YOUR DAYS</p><h2>Coming up</h2></div>
        <div className="calendar-month">
          <button aria-label="Previous month" onClick={() => setSelectedDate(dateKey(new Date(month.getFullYear(), month.getMonth() - 1, 1)))} type="button">‹</button>
          <span>{month.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>
          <button aria-label="Next month" onClick={() => setSelectedDate(dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 1)))} type="button">›</button>
        </div>
      </header>
      <div className="calendar-grid" role="grid" aria-label="Calendar">
        {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <span className="calendar-weekday" key={`${day}-${index}`}>{day}</span>)}
        {dates.map(date => {
          const key = dateKey(date);
          const hasEvent = events.some(item => item.date === key && !item.cancelled);
          return <button aria-label={date.toLocaleDateString()} aria-pressed={selectedDate === key} className={`calendar-day${date.getMonth() !== month.getMonth() ? " outside" : ""}${selectedDate === key ? " selected" : ""}`} key={key} onClick={() => setSelectedDate(key)} type="button">{date.getDate()}{hasEvent && <i />}</button>;
        })}
      </div>
      <div className="calendar-selected-date">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" })}</div>
      <div className="calendar-events">
        {selectedEvents.map(event => <div className="calendar-event" key={event.id}><span>{event.kind}</span><strong>{event.title}</strong><button aria-label={`Cancel ${event.title}`} onClick={() => setEvents(previous => previous.map(item => item.id === event.id ? { ...item, cancelled: true } : item))} type="button">×</button></div>)}
        {!selectedEvents.length && <p className="widget-empty">Nothing planned for this day yet.</p>}
      </div>
      <form className="calendar-add" onSubmit={addEvent}>
        <input aria-label="Event name" onChange={event => setTitle(event.currentTarget.value)} placeholder="Add an event…" value={title} />
        <select aria-label="Event type" name="kind"><option>Event</option><option>Assignment</option><option>Task</option></select>
        <button aria-label="Add event" type="submit">+</button>
      </form>
      <nav aria-label="Calendar filters" className="widget-tabs compact-tabs">{filters.map(item => <button aria-pressed={filter === item} className={filter === item ? "active" : ""} key={item} onClick={() => setFilter(item)} type="button">{item}</button>)}</nav>
    </section>
  );
}
