import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAllowedPushEndpoint } from "./push-endpoint";

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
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

export async function sendPushToUser(db: SupabaseClient, userId: string, message: PushMessage) {
  configureWebPush();
  const { data, error } = await db.from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) throw new Error(`Could not load push subscriptions: ${error.message}`);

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
