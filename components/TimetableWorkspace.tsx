"use client";

import { useCallback, useEffect, useState } from "react";
import { addCalendarDays, nairobiDate, weekday } from "@/lib/nairobi-time";
import { db } from "@/lib/db";
import { detectPushDeviceType } from "@/lib/push-endpoint";
import BentoPanel from "@/components/ui/BentoPanel";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEAD_TIMES = [20, 30, 45, 60];

type TimetableSlot = {
  id?: string;
  unit_code: string;
  unit_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  venue: string;
  lecturer: string;
  reminder_minutes_before: number;
  active: boolean;
};
type ClassItem = TimetableSlot & { id: string };
type ConfirmationStatus = "confirmed" | "cancelled" | "pending";

const blankSlot = (reminderLead = 30): TimetableSlot => ({
  unit_code: "",
  unit_name: "",
  day_of_week: 1,
  start_time: "08:00",
  end_time: "10:00",
  venue: "",
  lecturer: "",
  reminder_minutes_before: reminderLead,
  active: true,
});

function tomorrowDate() {
  return addCalendarDays(nairobiDate(), 1);
}

export function TomorrowClassesCard({ compact = false }: { compact?: boolean }) {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [statuses, setStatuses] = useState<Record<string, ConfirmationStatus>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [classDate, setClassDate] = useState<string | null>(null);

  useEffect(() => { setClassDate(tomorrowDate()); }, []);

  const load = useCallback(async () => {
    if (!classDate) return;
    const day = weekday(classDate);
    const { data: rows, error: slotError } = await db.from("timetable_slots")
      .select("id, unit_code, unit_name, day_of_week, start_time, end_time, venue, lecturer, reminder_minutes_before, active")
      .eq("active", true)
      .eq("day_of_week", day)
      .order("start_time");
    if (slotError) {
      setError(slotError.message);
      return;
    }
    const items = (rows ?? []) as ClassItem[];
    setClasses(items);
    if (!items.length) {
      setStatuses({});
      return;
    }
    const { data: confirmations, error: confirmationError } = await db.from("class_confirmations")
      .select("slot_id, status")
      .eq("class_date", classDate)
      .in("slot_id", items.map(item => item.id));
    if (confirmationError) {
      setError(confirmationError.message);
      return;
    }
    setStatuses(Object.fromEntries(items.map(item => [
      item.id,
      (confirmations?.find(confirmation => confirmation.slot_id === item.id)?.status ?? "pending") as ConfirmationStatus,
    ])));
    setError("");
  }, [classDate]);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus(item: ClassItem, status: ConfirmationStatus) {
    if (!classDate) return false;
    setSaving(true);
    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError || !userData.user) {
      setError(userError?.message ?? "Sign in again to update class confirmations.");
      setSaving(false);
      return false;
    }
    const { error: saveError } = await db.from("class_confirmations").upsert({
      user_id: userData.user.id,
      slot_id: item.id,
      class_date: classDate,
      status,
    }, { onConflict: "slot_id,class_date" });
    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return false;
    }
    setStatuses(previous => ({ ...previous, [item.id]: status }));
    setError("");
    setSaving(false);
    return true;
  }

  async function confirmAll() {
    if (!classDate) return;
    setSaving(true);
    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError || !userData.user) {
      setError(userError?.message ?? "Sign in again to update class confirmations.");
      setSaving(false);
      return;
    }
    const { error: saveError } = await db.from("class_confirmations").upsert(
      classes.map(item => ({
        user_id: userData.user.id,
        slot_id: item.id,
        class_date: classDate,
        status: "confirmed",
      })),
      { onConflict: "slot_id,class_date" },
    );
    if (saveError) setError(saveError.message);
    else {
      setStatuses(Object.fromEntries(classes.map(item => [item.id, "confirmed"])));
      setError("");
    }
    setSaving(false);
  }

  return (
    <BentoPanel className={compact ? "route-span-full tomorrow-classes compact" : "route-span-full tomorrow-classes"}
      eyebrow={classDate ? `CLASS CHECK-IN · ${classDate} EAT` : "CLASS CHECK-IN"} title="Tomorrow's classes"
      actions={classes.length > 0 && <ThemedButton disabled={saving || classes.every(item => statuses[item.id] === "confirmed")} onClick={() => void confirmAll()} type="button" variant="primary">Confirm all</ThemedButton>}>
      {error && <p className="route-error" role="alert">{error}</p>}
      {!classes.length
        ? <p className="route-caption">No active classes are scheduled for tomorrow.</p>
        : <div className="tomorrow-class-list">
          {classes.map(item => {
            const status = statuses[item.id] ?? "pending";
            return (
              <div className="tomorrow-class-row" key={item.id}>
                <div className="tomorrow-class-detail">
                  <strong>{item.unit_code} · {item.unit_name}</strong>
                  <span>{item.start_time.slice(0, 5)}–{item.end_time.slice(0, 5)}{item.venue ? ` · ${item.venue}` : ""} · {status}</span>
                </div>
                <div aria-label={`Confirmation for ${item.unit_code}`} className="tomorrow-class-actions">
                  <button aria-pressed={status === "confirmed"} disabled={saving} onClick={() => void updateStatus(item, "confirmed")} type="button">Confirmed</button>
                  <button aria-pressed={status === "cancelled"} disabled={saving} onClick={() => void updateStatus(item, "cancelled")} type="button">Cancelled</button>
                </div>
              </div>
            );
          })}
        </div>}
    </BentoPanel>
  );
}

export function NotificationSettings() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [hasSubscription, setHasSubscription] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preferences, setPreferences] = useState({
    evening_checkin_time: "21:00",
    default_class_lead_min: 30,
    notify_assignments: true,
    notify_exams: true,
    notify_events: true,
    notify_classes: true,
    notify_unconfirmed_classes: false,
  });
  const messageIsError = message.startsWith("Could not") ||
    message.startsWith("Set ") ||
    message.startsWith("This browser") ||
    message.startsWith("Sign in") ||
    message.startsWith("Notifications are") ||
    message.startsWith("Notification permission") ||
    message.startsWith("Web Push is not") ||
    message.startsWith("No active") ||
    message.startsWith("This device") ||
    message.startsWith("The notification") ||
    message.startsWith("Device presence update failed") ||
    message.startsWith("Test sent. Some devices");

  const authorizedRequest = useCallback(async (path: string, method: "POST" | "DELETE", body?: unknown) => {
    const { data, error } = await db.auth.getSession();
    if (error || !data.session) throw new Error(error?.message ?? "Sign in again.");
    const response = await fetch(path, {
      method,
      headers: {
        authorization: `Bearer ${data.session.access_token}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const errorMessage = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
        ? result.error
        : "The notification request failed.";
      throw new Error(errorMessage);
    }
    return result;
  }, []);

  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPermission("unsupported");
    } else {
      setPermission(Notification.permission);
      void navigator.serviceWorker.getRegistration("/").then(registration =>
        registration?.pushManager.getSubscription(),
      ).then(subscription => setHasSubscription(Boolean(subscription)));
    }
    void db.from("notification_preferences").select("*").maybeSingle().then(({ data, error }) => {
      if (error) {
        setMessage(`Could not load notification settings: ${error.message}`);
        return;
      }
      if (data) {
        setPreferences({
          evening_checkin_time: String(data.evening_checkin_time).slice(0, 5),
          default_class_lead_min: data.default_class_lead_min,
          notify_assignments: data.notify_assignments,
          notify_exams: data.notify_exams,
          notify_events: data.notify_events,
          notify_classes: data.notify_classes,
          notify_unconfirmed_classes: data.notify_unconfirmed_classes,
        });
      }
    });
  }, []);

  useEffect(() => {
    let endpoint: string | undefined;
    let interval: number | undefined;
    let lastHeartbeatAt = 0;
    let requestInFlight = false;

    const heartbeat = async (eventTriggered = false) => {
      if (!endpoint || document.visibilityState !== "visible" || requestInFlight) return;
      const now = Date.now();
      const minimumGap = eventTriggered ? 5_000 : 60_000;
      if (now - lastHeartbeatAt < minimumGap) return;
      lastHeartbeatAt = now;
      requestInFlight = true;
      try {
        await authorizedRequest("/api/push/heartbeat", "POST", { endpoint });
      } catch (error) {
        setMessage(`Device presence update failed: ${error instanceof Error ? error.message : "Unknown error."}`);
      } finally {
        requestInFlight = false;
      }
    };
    const startInterval = () => {
      if (interval === undefined) interval = window.setInterval(() => { void heartbeat(); }, 60_000);
    };
    const stopInterval = () => {
      if (interval !== undefined) {
        window.clearInterval(interval);
        interval = undefined;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void heartbeat(true);
        startInterval();
      } else {
        stopInterval();
      }
    };
    const onFocus = () => { void heartbeat(true); };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    void navigator.serviceWorker?.getRegistration("/").then(async registration => {
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;
      endpoint = subscription.endpoint;
      void heartbeat(true);
      if (document.visibilityState === "visible") startInterval();
    }).catch(error => {
      setMessage(`Could not initialize device presence: ${error instanceof Error ? error.message : "Unknown error."}`);
    });

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
      stopInterval();
    };
  }, [authorizedRequest]);

  function update<K extends keyof typeof preferences>(key: K, value: (typeof preferences)[K]) {
    setPreferences(previous => ({ ...previous, [key]: value }));
  }

  async function savePreferences() {
    setBusy(true);
    const { data, error: userError } = await db.auth.getUser();
    if (userError || !data.user) {
      setMessage(userError?.message ?? "Sign in again to save notification settings.");
      setBusy(false);
      return;
    }
    const { error } = await db.from("notification_preferences").upsert({
      user_id: data.user.id,
      ...preferences,
      updated_at: new Date().toISOString(),
    });
    setMessage(error ? `Could not save settings: ${error.message}` : "Notification settings saved.");
    setBusy(false);
  }

  async function enableDevice() {
    setBusy(true);
    setMessage("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("This browser does not support Web Push notifications.");
      }
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if (!publicKey) throw new Error("Set NEXT_PUBLIC_VAPID_PUBLIC_KEY to enable Web Push.");
      const granted = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted") throw new Error(granted === "denied"
        ? "Notifications are blocked in browser settings."
        : "Notification permission was not granted.");

      const registration = await navigator.serviceWorker.register("/sw.js");
      const deviceType = detectPushDeviceType(navigator.userAgent);
      (registration.active ?? registration.waiting ?? registration.installing)?.postMessage({
        type: "VIWONI_DEVICE_TYPE",
        deviceType,
      });
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(publicKey),
      });
      const keys = subscription.toJSON().keys;
      if (!keys?.p256dh || !keys.auth) throw new Error("This browser returned an incomplete push subscription.");
      await authorizedRequest("/api/push/subscribe", "POST", {
        endpoint: subscription.endpoint,
        keys,
        device_label: navigator.userAgent.slice(0, 120),
        deviceType,
      });
      setHasSubscription(true);
      setMessage("Web Push is enabled on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not enable Web Push.");
    } finally {
      setBusy(false);
    }
  }

  async function disableDevice() {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await authorizedRequest("/api/push/subscribe", "DELETE", { endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
      setHasSubscription(false);
      setMessage("Web Push is disabled on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not disable Web Push.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) throw new Error("This device does not have an active push subscription.");
      const result = await authorizedRequest("/api/push/test", "POST", {
        endpoint: subscription.endpoint,
      }) as { warning?: string };
      setMessage(result.warning ? `Test sent. ${result.warning}` : "Test notification sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send the test notification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoPanel className="route-span-full notification-settings" eyebrow="STAY IN THE LOOP" title="Notifications">
      <div className="notification-device-row">
        <div><strong>Browser permission</strong><span>{permission}</span></div>
        {hasSubscription
          ? <ThemedButton disabled={busy} onClick={() => void disableDevice()} type="button">Disable on this device</ThemedButton>
          : <ThemedButton disabled={busy || permission === "unsupported"} onClick={() => void enableDevice()} type="button" variant="primary">Enable on this device</ThemedButton>}
      </div>
      <div className="notification-preference-grid">
        <label>Default class lead time
          <ThemedSelect onChange={event => update("default_class_lead_min", Number(event.currentTarget.value))} value={preferences.default_class_lead_min}>
            {LEAD_TIMES.map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}
          </ThemedSelect>
        </label>
        <label>Evening check-in (EAT)
          <ThemedInput onChange={event => update("evening_checkin_time", event.currentTarget.value)} type="time" value={preferences.evening_checkin_time} />
        </label>
      </div>
      <div className="notification-toggle-grid">
        {([
          ["notify_classes", "Class reminders"],
          ["notify_unconfirmed_classes", "Notify unconfirmed classes anyway"],
          ["notify_assignments", "Assignments and CATs"],
          ["notify_exams", "Exams"],
          ["notify_events", "Events and tech events"],
        ] as const).map(([key, label]) => (
          <label className="notification-toggle" key={key}>
            <input checked={preferences[key]} onChange={event => update(key, event.currentTarget.checked)} type="checkbox" />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <div className="notification-actions">
        <ThemedButton disabled={busy} onClick={() => void savePreferences()} type="button">Save settings</ThemedButton>
        <ThemedButton disabled={busy || !hasSubscription} onClick={() => void sendTest()} type="button">Send test notification</ThemedButton>
      </div>
      {message && <p aria-live="polite" className={messageIsError ? "route-error" : "route-caption"} role={messageIsError ? "alert" : "status"}>{message}</p>}
      <p className="route-caption">Allow notifications in your browser and keep this device registered to receive class and deadline reminders.</p>
    </BentoPanel>
  );
}

function decodeVapidKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

export default function TimetableWorkspace() {
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [defaultLead, setDefaultLead] = useState(30);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File>();
  const messageIsError = message.startsWith("Could not") ||
    message.startsWith("Check") ||
    message.startsWith("Choose") ||
    message.startsWith("Gemini") ||
    message.startsWith("Sign in") ||
    message.startsWith("Use a PDF") ||
    message.startsWith("Upload") ||
    message.startsWith("Daily free");

  async function load() {
    const [slotResult, preferenceResult] = await Promise.all([
      db.from("timetable_slots")
        .select("id, unit_code, unit_name, day_of_week, start_time, end_time, venue, lecturer, reminder_minutes_before, active")
        .order("day_of_week")
        .order("start_time"),
      db.from("notification_preferences").select("default_class_lead_min").maybeSingle(),
    ]);
    if (slotResult.error || preferenceResult.error) {
      setMessage(`Could not load timetable: ${slotResult.error?.message ?? preferenceResult.error?.message}`);
      return;
    }
    if (preferenceResult.data) setDefaultLead(preferenceResult.data.default_class_lead_min);
    setSlots((slotResult.data ?? []).map(item => ({
      ...item,
      start_time: String(item.start_time).slice(0, 5),
      end_time: String(item.end_time).slice(0, 5),
    })) as TimetableSlot[]);
    setDeleted([]);
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (window.location.search.includes("check=tomorrow")) {
      window.requestAnimationFrame(() => {
        document.querySelector(".timetable-page .tomorrow-classes")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, []);

  function updateSlot(index: number, key: keyof TimetableSlot, value: string | number | boolean) {
    setSlots(previous => previous.map((slot, current) => current === index ? { ...slot, [key]: value } : slot));
  }

  function removeSlot(index: number) {
    const item = slots[index];
    if (item.id) setDeleted(previous => [...previous, item.id!]);
    setSlots(previous => previous.filter((_, current) => current !== index));
  }

  async function parseUpload() {
    if (!file) {
      setMessage("Choose an image or PDF first.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await db.auth.getSession();
      if (error || !data.session) throw new Error(error?.message ?? "Sign in again.");
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/timetable/parse", {
        method: "POST",
        headers: { authorization: `Bearer ${data.session.access_token}` },
        body: form,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorMessage = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
          ? result.error
          : "Could not parse this timetable.";
        throw new Error(errorMessage);
      }
      if (typeof result !== "object" || result === null || !("slots" in result) || !Array.isArray(result.slots)) {
        throw new Error("Gemini returned an unexpected timetable format.");
      }
      const parsedSlots = result.slots.map(row => ({
        ...blankSlot(defaultLead),
        ...(row as Partial<TimetableSlot>),
        reminder_minutes_before: defaultLead,
        active: true,
      }));
      setSlots(previous => [...previous, ...parsedSlots]);
      setFile(undefined);
      setMessage(`${parsedSlots.length} rows added to the editable preview. Review them before saving.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not parse this timetable.");
    } finally {
      setBusy(false);
    }
  }

  async function saveTimetable() {
    setBusy(true);
    setMessage("");
    for (const slot of slots) {
      if (!slot.unit_code.trim() || !slot.unit_name.trim() ||
          !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.start_time) ||
          !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.end_time) ||
          slot.end_time <= slot.start_time) {
        setMessage("Check each row's unit, valid 24-hour times, and end time before saving.");
        setBusy(false);
        return;
      }
    }
    const values = slots.map(({ id, ...slot }) => ({
      ...(id ? { id } : {}),
      ...slot,
    }));
    if (deleted.length) {
      const { error } = await db.from("timetable_slots").delete().in("id", deleted);
      if (error) {
        setMessage(`Could not delete timetable rows: ${error.message}`);
        setBusy(false);
        return;
      }
    }
    const existing = values.filter(item => "id" in item);
    const added = values.filter(item => !("id" in item));
    if (existing.length) {
      const { error } = await db.from("timetable_slots").upsert(existing);
      if (error) {
        setMessage(`Could not update timetable rows: ${error.message}`);
        setBusy(false);
        return;
      }
    }
    if (added.length) {
      const { error } = await db.from("timetable_slots").insert(added);
      if (error) {
        setMessage(`Could not add timetable rows: ${error.message}`);
        setBusy(false);
        return;
      }
    }
    await load();
    setMessage("Timetable saved.");
    setBusy(false);
  }

  return (
    <>
      <BentoPanel className="route-span-full timetable-upload" eyebrow="SEMESTER SCHEDULE" title="Upload a timetable">
        <p className="route-caption">Upload a clear timetable screenshot or PDF. The file is sent to Gemini to prepare editable rows; review every day and time before saving. Times use East Africa Time (EAT). Parsing uses your daily AI allowance.</p>
        <div className="timetable-upload-controls">
          <ThemedInput accept="application/pdf,image/png,image/jpeg,image/webp,image/heic" aria-label="Timetable image or PDF" onChange={event => setFile(event.currentTarget.files?.[0])} type="file" />
          <ThemedButton disabled={busy || !file} onClick={() => void parseUpload()} type="button" variant="primary">{busy ? "Working…" : "Parse timetable"}</ThemedButton>
          <ThemedButton disabled={busy} onClick={() => setSlots(previous => [...previous, blankSlot(defaultLead)])} type="button">Add class</ThemedButton>
        </div>
      </BentoPanel>
      <BentoPanel className="route-span-full timetable-editor" eyebrow="REVIEW BEFORE SAVING" title={`Class slots · ${slots.length}`}>
        {slots.length === 0
          ? <p className="route-caption">No class slots yet. Upload a timetable or add a class manually.</p>
          : <div className="timetable-table-wrap">
            <table className="timetable-table">
              <thead><tr><th>Unit code</th><th>Unit name</th><th>Day</th><th>Start (EAT)</th><th>End (EAT)</th><th>Venue</th><th>Lecturer</th><th>Reminder</th><th aria-label="Actions" /></tr></thead>
              <tbody>{slots.map((slot, index) => (
                <tr key={slot.id ?? `new-${index}`}>
                  <td><ThemedInput aria-label="Unit code" onChange={event => updateSlot(index, "unit_code", event.currentTarget.value)} value={slot.unit_code} /></td>
                  <td><ThemedInput aria-label="Unit name" onChange={event => updateSlot(index, "unit_name", event.currentTarget.value)} value={slot.unit_name} /></td>
                  <td><ThemedSelect aria-label="Day of week" onChange={event => updateSlot(index, "day_of_week", Number(event.currentTarget.value))} value={slot.day_of_week}>{DAYS.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}</ThemedSelect></td>
                  <td><ThemedInput aria-label="Start time (EAT)" onChange={event => updateSlot(index, "start_time", event.currentTarget.value)} type="time" value={slot.start_time} /></td>
                  <td><ThemedInput aria-label="End time (EAT)" onChange={event => updateSlot(index, "end_time", event.currentTarget.value)} type="time" value={slot.end_time} /></td>
                  <td><ThemedInput aria-label="Venue" onChange={event => updateSlot(index, "venue", event.currentTarget.value)} value={slot.venue} /></td>
                  <td><ThemedInput aria-label="Lecturer" onChange={event => updateSlot(index, "lecturer", event.currentTarget.value)} value={slot.lecturer} /></td>
                  <td><ThemedSelect aria-label="Reminder lead time" onChange={event => updateSlot(index, "reminder_minutes_before", Number(event.currentTarget.value))} value={slot.reminder_minutes_before}>{LEAD_TIMES.map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</ThemedSelect></td>
                  <td><button aria-label={`Delete ${slot.unit_code || "class"} row`} className="timetable-delete" onClick={() => removeSlot(index)} type="button">×</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
        <div className="timetable-save-row"><ThemedButton disabled={busy} onClick={() => void saveTimetable()} type="button" variant="primary">{busy ? "Saving…" : "Save timetable"}</ThemedButton></div>
        {message && <p aria-live="polite" className={messageIsError ? "route-error" : "route-caption"} role={messageIsError ? "alert" : "status"}>{message}</p>}
      </BentoPanel>
      <TomorrowClassesCard />
      <NotificationSettings />
    </>
  );
}
