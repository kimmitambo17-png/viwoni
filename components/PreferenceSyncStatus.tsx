"use client";

import { useEffect, useState } from "react";
import { retryUserConfigSync } from "@/lib/dashboard-preferences";

type SyncState = { status: "synced" | "pending" | "error"; message: string };

export default function PreferenceSyncStatus() {
  const [state, setState] = useState<SyncState>({ status: "synced", message: "" });
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const onSync = (event: Event) => {
      if (!(event instanceof CustomEvent) || !event.detail || typeof event.detail !== "object") return;
      const { status, message } = event.detail as { status?: unknown; message?: unknown };
      if (status !== "synced" && status !== "pending" && status !== "error") return;
      setState({ status, message: typeof message === "string" ? message : "" });
    };
    window.addEventListener("viwoni:preferences-sync", onSync);
    return () => window.removeEventListener("viwoni:preferences-sync", onSync);
  }, []);

  async function retry() {
    setRetrying(true);
    try {
      await retryUserConfigSync();
    } catch {
      return;
    } finally {
      setRetrying(false);
    }
  }

  if (state.status === "synced" && !state.message) return null;
  return (
    <div aria-live="polite" className={`preference-sync preference-sync-${state.status}`} role="status">
      <span>{state.message || (state.status === "pending" ? "Syncing preferences…" : "Preferences synced")}</span>
      {state.status === "error" && <button disabled={retrying} onClick={() => void retry()} type="button">{retrying ? "Retrying…" : "Retry"}</button>}
    </div>
  );
}
