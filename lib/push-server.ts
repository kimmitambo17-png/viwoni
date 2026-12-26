import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAllowedPushEndpoint } from "./push-endpoint";

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_type: "mobile" | "desktop";
  last_seen_at: string;
};

let configured = false;

export function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Web Push is not configured. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT.");
  }
  if (!configured) {
    setVapidDetails(subject, publicKey, privateKey);
    configured = true;
  }
}

export type PushMessage = {
  title: string;
  body: string;
  url: string;
};

export type PushDeliveryOptions = {
  endpoint?: string;
  activeWithinMinutes?: number;
};

export async function sendPushToUser(
  db: SupabaseClient,
  userId: string,
  message: PushMessage,
  options: PushDeliveryOptions = {},
) {
  configureWebPush();
  const getSubscriptions = async (lastSeenAfter?: string) => {
    let query = db.from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, device_type, last_seen_at")
      .eq("user_id", userId);
    if (options.endpoint) query = query.eq("endpoint", options.endpoint);
    if (lastSeenAfter) query = query.gte("last_seen_at", lastSeenAfter);
    return query;
  };
  let { data, error } = await getSubscriptions(
    options.activeWithinMinutes === undefined
      ? undefined
      : new Date(Date.now() - options.activeWithinMinutes * 60_000).toISOString(),
  );
  if (error) throw new Error(`Could not load push subscriptions: ${error.message}`);
  if (options.activeWithinMinutes !== undefined && !data?.length) {
    const fallback = await getSubscriptions();
    if (fallback.error) throw new Error(`Could not load fallback push subscriptions: ${fallback.error.message}`);
    data = fallback.data;
  }

  let sent = 0;
  let expired = 0;
  const failures: string[] = [];
  for (const row of (data ?? []) as SubscriptionRow[]) {
    if (!isAllowedPushEndpoint(row.endpoint)) {
      const { error: deleteError } = await db.from("push_subscriptions").delete().eq("id", row.id);
      if (deleteError) failures.push(`Could not remove an invalid push endpoint: ${deleteError.message}`);
      else expired += 1;
      continue;
    }
    const subscription: PushSubscription = {
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
    };
    try {
      await sendNotification(subscription, JSON.stringify({
        ...message,
        icon: "/icon.svg",
        badge: "/favicon.svg",
      }));
      sent += 1;
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? Number(error.statusCode)
        : undefined;
      if (statusCode === 404 || statusCode === 410) {
        const { error: deleteError } = await db.from("push_subscriptions").delete().eq("id", row.id);
        if (deleteError) failures.push(`Could not remove expired endpoint: ${deleteError.message}`);
        else expired += 1;
      } else {
        failures.push(error instanceof Error ? error.message : "Push delivery failed.");
      }
    }
  }
  return { sent, expired, failures };
}
