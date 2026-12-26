import type { SupabaseClient } from "@supabase/supabase-js";
import { addCalendarDays, nairobiDate, nairobiDateTime, nairobiDateTimeInstant, weekday } from "@/lib/nairobi-time";
import { configureWebPush, sendPushToUser, type PushMessage } from "@/lib/push-server";
import { createAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

type Preferences = {
  evening_checkin_time: string;
  default_class_lead_min: number;
  notify_assignments: boolean;
  notify_exams: boolean;
  notify_events: boolean;
  notify_classes: boolean;
  notify_unconfirmed_classes: boolean;
};
type Slot = {
  id: string;
  user_id: string;
  unit_code: string;
  unit_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  venue: string;
  reminder_minutes_before: number;
  active: boolean;
};
type PreferenceRow = Preferences & { user_id: string };
type UnitInfo = { id: string; user_id: string; code: string; name: string };

const defaultPreferences: Preferences = {
  evening_checkin_time: "21:00:00",
  default_class_lead_min: 30,
  notify_assignments: true,
  notify_exams: true,
  notify_events: true,
  notify_classes: true,
  notify_unconfirmed_classes: false,
};
const DEFAULT_EXAM_TIME = "09:00";

function minutesOfDay(value: string) {
  const [hours, minutes] = value.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

function inWindow(now: Date, target: Date, windowMinutes = 10) {
  const elapsed = now.getTime() - target.getTime();
  return elapsed >= 0 && elapsed < windowMinutes * 60_000;
}

async function sendOnce(
  db: SupabaseClient,
  userId: string,
  key: string,
  message: PushMessage,
) {
  const { error: claimError } = await db.from("notification_deliveries").insert({
    user_id: userId,
    notification_key: key,
    status: "pending",
  });
  if (claimError?.code === "23505") return false;
  if (claimError) throw new Error(`Could not reserve this notification: ${claimError.message}`);

  let result: Awaited<ReturnType<typeof sendPushToUser>>;
  try {
    result = await sendPushToUser(db, userId, message, { activeWithinMinutes: 3 });
  } catch (error) {
    const { error: releaseError } = await db.from("notification_deliveries")
      .delete().eq("user_id", userId).eq("notification_key", key).eq("status", "pending");
    if (releaseError) throw new Error(`${error instanceof Error ? error.message : "Push delivery failed."} The retry reservation could not be removed: ${releaseError.message}`);
    throw error;
  }
  if (!result.sent) {
    const { error: releaseError } = await db.from("notification_deliveries")
      .delete().eq("user_id", userId).eq("notification_key", key).eq("status", "pending");
    if (releaseError) throw new Error(`Could not release a failed push reservation: ${releaseError.message}`);
    if (result.failures.length) throw new Error(result.failures.join("; "));
    return false;
  }
  const { error: markError } = await db.from("notification_deliveries").update({
    status: "sent",
    sent_at: new Date().toISOString(),
  }).eq("user_id", userId).eq("notification_key", key);
  if (markError) {
    throw new Error(`Push sent, but its delivery record could not be marked: ${markError.message}`);
  }
  if (result.failures.length) {
    throw new Error(`Push reached ${result.sent} device(s), but ${result.failures.length} device(s) failed: ${result.failures.join("; ")}`);
  }
  return true;
}

async function cleanDeliveryHistory(db: SupabaseClient, now: Date) {
  const stalePending = new Date(now.getTime() - 15 * 60_000).toISOString();
  const expiredSent = new Date(now.getTime() - 90 * 24 * 60 * 60_000).toISOString();
  const [pendingResult, sentResult] = await Promise.all([
    db.from("notification_deliveries").delete().eq("status", "pending").lt("sent_at", stalePending),
    db.from("notification_deliveries").delete().eq("status", "sent").lt("sent_at", expiredSent),
  ]);
  if (pendingResult.error || sentResult.error) {
    throw new Error(`Could not clean notification delivery history: ${pendingResult.error?.message ?? sentResult.error?.message}`);
  }
}

function dateKey(value: string) {
  return value.slice(0, 10);
}

async function notifyExamMilestones(
  db: SupabaseClient,
  userId: string,
  identity: string,
  title: string,
  due: string,
  now: Date,
  count: { sent: number },
  errors: string[],
) {
  const day = dateKey(due);
  const milestones = [
    { key: "7d", date: addCalendarDays(day, -7), time: DEFAULT_EXAM_TIME, label: "in 7 days" },
    { key: "24h", date: addCalendarDays(day, -1), time: DEFAULT_EXAM_TIME, label: "in about 24 hours" },
    { key: "morning", date: day, time: "06:00", label: "today" },
  ];
  for (const milestone of milestones) {
    const at = nairobiDateTimeInstant(milestone.date, milestone.time);
    if (!inWindow(now, at)) continue;
    try {
      if (await sendOnce(db, userId, `exam:${identity}:${milestone.key}`, {
        title: "Upcoming exam",
        body: `${title} is ${milestone.label}.`,
        url: "/academics",
      })) count.sent += 1;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Exam notification failed.");
    }
  }
}

async function notifyDateEvent(
  db: SupabaseClient,
  userId: string,
  identity: string,
  title: string,
  date: string,
  now: Date,
  count: { sent: number },
  errors: string[],
) {
  const milestones = [
    { key: "7d", date: addCalendarDays(date, -7), time: DEFAULT_EXAM_TIME, label: "in 7 days" },
    { key: "24h", date: addCalendarDays(date, -1), time: DEFAULT_EXAM_TIME, label: "in about 24 hours" },
    { key: "morning", date, time: "06:00", label: "today" },
  ];
  for (const milestone of milestones) {
    if (!inWindow(now, nairobiDateTimeInstant(milestone.date, milestone.time))) continue;
    try {
      if (await sendOnce(db, userId, `event:${identity}:${milestone.key}`, {
        title: "Upcoming event",
        body: `${title} is ${milestone.label}.`,
        url: "/career",
      })) count.sent += 1;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Event notification failed.");
    }
  }
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  let db: SupabaseClient;
  try {
    db = createAdminClient();
    configureWebPush();
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Cron configuration is invalid." }, { status: 503 });
  }
  try {
    const now = new Date();
    await cleanDeliveryHistory(db, now);
    const today = nairobiDate(now);
    const tomorrow = addCalendarDays(today, 1);
    const todayWeekday = weekday(today);
    const tomorrowWeekday = weekday(tomorrow);
    const nowParts = nairobiDateTime(now);
    const count = { sent: 0 };
    const errors: string[] = [];

    const [subscriptionRows, preferenceResult, slotsResult, unitsResult, dynamicAssessmentResult, legacyAssessmentResult, eventsResult, tasksResult] =
      await Promise.all([
        db.from("push_subscriptions").select("user_id"),
        db.from("notification_preferences").select("*"),
        db.from("timetable_slots").select("*").eq("active", true),
        db.from("units").select("id, user_id, code, name"),
        db.from("unit_assessments").select("id, unit_id, title, category, due_date, assessment_scores(completed, score)"),
        db.from("assessments").select("id, unit_id, kind, title, due, score"),
        db.from("tech_events").select("id, user_id, name, starts"),
        db.from("tasks").select("id, user_id, title, date, time, kind, done"),
      ]);
    const failed = [
      subscriptionRows.error, preferenceResult.error, slotsResult.error, unitsResult.error,
      dynamicAssessmentResult.error, legacyAssessmentResult.error, eventsResult.error, tasksResult.error,
    ].find(Boolean);
    if (failed) return Response.json({ error: `Could not load notification data: ${failed.message}` }, { status: 500 });

    const userIds = [...new Set((subscriptionRows.data ?? []).map(row => row.user_id))];
    const preferenceMap = new Map<string, Preferences>(
      ((preferenceResult.data ?? []) as PreferenceRow[]).map(row => [row.user_id, row]),
    );
    const units = new Map<string, UnitInfo>(
      ((unitsResult.data ?? []) as UnitInfo[]).map(unit => [unit.id, unit]),
    );
    const slots = (slotsResult.data ?? []) as Slot[];

    for (const userId of userIds) {
      const prefs = preferenceMap.get(userId) ?? defaultPreferences;
      const userSlots = slots.filter(slot => slot.user_id === userId);
      const tomorrowSlots = userSlots.filter(slot => slot.day_of_week === tomorrowWeekday);
      const checkInMinute = minutesOfDay(prefs.evening_checkin_time);
      const currentMinute = nowParts.hour * 60 + nowParts.minute;
      if (tomorrowSlots.length && currentMinute >= checkInMinute && currentMinute < checkInMinute + 10) {
        const { data: rows, error } = await db.from("class_confirmations")
          .select("slot_id, status")
          .eq("user_id", userId)
          .eq("class_date", tomorrow);
        if (error) errors.push(`Could not load tomorrow's confirmations for ${userId}: ${error.message}`);
        else {
          const states = new Map((rows ?? []).map(row => [row.slot_id, row.status]));
          const outstanding = tomorrowSlots.filter(slot => !["confirmed", "cancelled"].includes(String(states.get(slot.id))));
          if (outstanding.length) {
            try {
              if (await sendOnce(db, userId, `class-checkin:${tomorrow}`, {
                title: "Confirm tomorrow's classes",
                body: `${outstanding.length} ${outstanding.length === 1 ? "lesson" : "lessons"} scheduled.`,
                url: "/academics/timetable?check=tomorrow",
              })) count.sent += 1;
            } catch (error) {
              errors.push(error instanceof Error ? error.message : "Class check-in notification failed.");
            }
          }
        }
      }

      if (prefs.notify_classes) {
        const todaySlots = userSlots.filter(slot => slot.day_of_week === todayWeekday);
        const slotIds = todaySlots.map(slot => slot.id);
        const { data: confirmationRows, error } = slotIds.length
          ? await db.from("class_confirmations").select("slot_id, status, notified_at")
            .eq("user_id", userId).eq("class_date", today).in("slot_id", slotIds)
          : { data: [], error: null };
        if (error) errors.push(`Could not load class confirmations for ${userId}: ${error.message}`);
        else {
          const confirmationMap = new Map((confirmationRows ?? []).map(row => [row.slot_id, row]));
          for (const slot of todaySlots) {
            let confirmation = confirmationMap.get(slot.id);
            if (!confirmation && prefs.notify_unconfirmed_classes) {
              const { data: created, error: upsertError } = await db.from("class_confirmations")
                .upsert({ user_id: userId, slot_id: slot.id, class_date: today, status: "pending" }, { onConflict: "slot_id,class_date" })
                .select("slot_id, status, notified_at").single();
              if (upsertError) {
                errors.push(`Could not initialize class confirmation for ${slot.unit_code}: ${upsertError.message}`);
                continue;
              }
              confirmation = created;
            }
            if (!confirmation || confirmation.status === "cancelled" ||
                (confirmation.status !== "confirmed" && !prefs.notify_unconfirmed_classes) ||
                confirmation.notified_at) continue;
            const lead = slot.reminder_minutes_before || prefs.default_class_lead_min;
            const classAt = nairobiDateTimeInstant(today, slot.start_time.slice(0, 5));
            const minutesUntil = (classAt.getTime() - now.getTime()) / 60_000;
            if (minutesUntil <= 0 || minutesUntil > lead) continue;
            try {
              const key = `class:${slot.id}:${today}`;
              if (await sendOnce(db, userId, key, {
                title: `${slot.unit_code} class soon`,
                body: `${slot.unit_name} starts in ${Math.ceil(minutesUntil)} min${slot.venue ? ` · ${slot.venue}` : ""}.`,
                url: "/academics/timetable",
              })) {
                count.sent += 1;
              }
              const { data: delivery, error: deliveryError } = await db.from("notification_deliveries")
                .select("status").eq("user_id", userId).eq("notification_key", key).maybeSingle();
              if (deliveryError) {
                errors.push(`Could not inspect class reminder status for ${slot.unit_code}: ${deliveryError.message}`);
              } else if (delivery?.status === "sent") {
                const { error: updateError } = await db.from("class_confirmations")
                  .update({ notified_at: now.toISOString() })
                  .eq("user_id", userId).eq("slot_id", slot.id).eq("class_date", today);
                if (updateError) errors.push(`Push sent, but class reminder was not marked: ${updateError.message}`);
              }
            } catch (error) {
              errors.push(error instanceof Error ? error.message : "Class reminder failed.");
            }
          }
        }
      }

      const dynamicAssessments = (dynamicAssessmentResult.data ?? []) as Array<{
        id: string; unit_id: string; title: string; category: string; due_date: string | null;
        assessment_scores: Array<{ completed: boolean; score: number | null }>;
      }>;
      if (prefs.notify_assignments) {
        for (const item of dynamicAssessments) {
          const unit = units.get(item.unit_id);
          if (!unit || unit.user_id !== userId || !item.due_date ||
              item.assessment_scores.some(score => score.completed || score.score !== null)) continue;
          const dueAt = new Date(item.due_date);
          const hours = (dueAt.getTime() - now.getTime()) / 3_600_000;
          const category = item.category.toLowerCase();
          const limit = category === "cat" ? 24 : ["assignment", "project", "lab"].includes(category) ? 48 : null;
          if (!limit || hours <= 0 || hours > limit) continue;
          try {
            const key = `due:${unit.code}:${item.title}:${dateKey(item.due_date)}:${limit}h`.toLowerCase();
            if (await sendOnce(db, userId, key, {
              title: category === "cat" ? "CAT due soon" : "Assignment due soon",
              body: `${unit.code} · ${item.title} is due within ${limit} hours.`,
              url: `/academics/${unit.id}`,
            })) count.sent += 1;
          } catch (error) {
            errors.push(error instanceof Error ? error.message : "Assessment reminder failed.");
          }
        }
      }

      for (const item of legacyAssessmentResult.data ?? []) {
        const unit = units.get(item.unit_id);
        if (!unit || unit.user_id !== userId) continue;
        const kind = String(item.kind).toLowerCase();
        const title = `${unit.code} · ${item.title}`;
        if (kind.includes("exam") && prefs.notify_exams) {
          if (item.score === null) {
            await notifyExamMilestones(db, userId, `${unit.code}:${item.title}:${item.due}`.toLowerCase(), title, item.due, now, count, errors);
          }
        } else if (prefs.notify_assignments && (kind.includes("assignment") || kind.includes("cat"))) {
          if (item.score !== null) continue;
          const limit = kind.includes("cat") ? 24 : 48;
          const dueAt = nairobiDateTimeInstant(item.due, DEFAULT_EXAM_TIME);
          const hours = (dueAt.getTime() - now.getTime()) / 3_600_000;
          if (hours <= 0 || hours > limit) continue;
          try {
            const key = `due:${unit.code}:${item.title}:${item.due}:${limit}h`.toLowerCase();
            if (await sendOnce(db, userId, key, {
              title: kind.includes("cat") ? "CAT due soon" : "Assignment due soon",
              body: `${unit.code} · ${item.title} is due within ${limit} hours.`,
              url: `/academics/${unit.id}`,
            })) count.sent += 1;
          } catch (error) {
            errors.push(error instanceof Error ? error.message : "Assessment reminder failed.");
          }
        }
      }

      if (prefs.notify_exams) {
        const exams = dynamicAssessments.filter(item => {
          const unit = units.get(item.unit_id);
          return unit?.user_id === userId && item.category === "exam" && item.due_date &&
            !item.assessment_scores.some(score => score.completed || score.score !== null);
        });
        for (const item of exams) {
          const unit = units.get(item.unit_id);
          if (unit && item.due_date) {
            await notifyExamMilestones(db, userId, `${unit.code}:${item.title}:${dateKey(item.due_date)}`.toLowerCase(),
              `${unit.code} · ${item.title}`, item.due_date, now, count, errors);
          }
        }
      }

      if (prefs.notify_events) {
        for (const event of eventsResult.data ?? []) {
          if (event.user_id === userId) {
            await notifyDateEvent(db, userId, `${event.id}:${event.starts}`, event.name, event.starts, now, count, errors);
          }
        }
        for (const task of tasksResult.data ?? []) {
          if (task.user_id !== userId || task.kind !== "event" || task.done !== "no") continue;
          const target = task.time
            ? nairobiDateTimeInstant(task.date, String(task.time).slice(0, 5))
            : nairobiDateTimeInstant(task.date, DEFAULT_EXAM_TIME);
          const day = task.date;
          const milestones = [
            { key: "7d", at: nairobiDateTimeInstant(addCalendarDays(day, -7), DEFAULT_EXAM_TIME), label: "in 7 days" },
            { key: "24h", at: new Date(target.getTime() - 24 * 3_600_000), label: "in about 24 hours" },
            { key: "morning", at: nairobiDateTimeInstant(day, "06:00"), label: "today" },
          ];
          for (const milestone of milestones) {
            if (!inWindow(now, milestone.at)) continue;
            try {
              if (await sendOnce(db, userId, `event-task:${task.id}:${milestone.key}`, {
                title: "Upcoming event",
                body: `${task.title} is ${milestone.label}.`,
                url: "/daily",
              })) count.sent += 1;
            } catch (error) {
              errors.push(error instanceof Error ? error.message : "Event reminder failed.");
            }
          }
        }
      }
    }

    return Response.json({ ok: errors.length === 0, date: today, sent: count.sent, errors }, { status: errors.length ? 207 : 200 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Notification cron failed." }, { status: 500 });
  }
}
