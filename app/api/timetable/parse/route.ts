import { z } from "zod";
import {
  AiUsageError,
  consumeProviderUsage,
  providerDailyLimits,
  type ProviderDailyLimits,
} from "@/lib/ai-usage";
import { configurationResponse, session } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SlotSchema = z.object({
  unit_code: z.string().trim().min(1).max(40),
  unit_name: z.string().trim().min(1).max(160),
  day_of_week: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  end_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  venue: z.string().trim().max(120).default(""),
  lecturer: z.string().trim().max(120).default(""),
});

const SlotsSchema = z.array(SlotSchema).min(1).max(100);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic"]);

export async function POST(req: Request) {
  let db;
  try {
    db = await session(req);
  } catch (error) {
    const response = configurationResponse(error);
    if (response) return response;
    throw error;
  }
  if (!db) return Response.json({ error: "Sign in again." }, { status: 401 });

  const contentLength = Number(req.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES + 64 * 1024) {
    return Response.json({ error: "Timetable uploads must be 10 MB or smaller." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Upload a timetable image or PDF." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose a timetable image or PDF to upload." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "Use a PDF or PNG, JPEG, WebP, or HEIC image up to 10 MB." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return Response.json({ error: "Gemini parsing is unavailable. Set GEMINI_API_KEY." }, { status: 503 });
  let dailyLimits: ProviderDailyLimits;
  try {
    dailyLimits = providerDailyLimits();
    if (!await consumeProviderUsage(db, "gemini", dailyLimits)) {
      return Response.json({ error: "Gemini's daily free limit reached." }, { status: 429 });
    }
  } catch (error) {
    if (error instanceof AiUsageError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
  const model = process.env.GEMINI_TIMETABLE_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const bytes = Buffer.from(await file.arrayBuffer()).toString("base64");
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(55_000),
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { text: "Read this semester class timetable. Return only JSON matching {\"slots\":[{\"unit_code\":\"...\",\"unit_name\":\"...\",\"day_of_week\":0,\"start_time\":\"08:00\",\"end_time\":\"10:00\",\"venue\":\"...\",\"lecturer\":\"...\"}]}. day_of_week uses Sunday=0 through Saturday=6. Times must be 24-hour HH:MM. Include one object per scheduled class meeting. Do not invent illegible values; omit a row if its unit or time cannot be read. Use an empty string for an unreadable venue or lecturer." },
            { inlineData: { mimeType: file.type, data: bytes } },
          ],
        }],
        generationConfig: {
          thinkingConfig: { thinkingLevel: "LOW" },
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              slots: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    unit_code: { type: "STRING" },
                    unit_name: { type: "STRING" },
                    day_of_week: { type: "INTEGER" },
                    start_time: { type: "STRING" },
                    end_time: { type: "STRING" },
                    venue: { type: "STRING" },
                    lecturer: { type: "STRING" },
                  },
                  required: ["unit_code", "unit_name", "day_of_week", "start_time", "end_time", "venue", "lecturer"],
                },
              },
            },
            required: ["slots"],
          },
        },
      }),
    });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "Gemini timetable parsing timed out after 55 seconds. Retry; if it persists, check the Gemini model and service availability."
      : "Could not reach Gemini to parse this timetable.";
    return Response.json({ error: message }, { status: 502 });
  }
  if (!response.ok) {
    return Response.json({ error: `Gemini timetable parsing failed (${response.status}).` }, { status: 502 });
  }
  const payload: unknown = await response.json().catch(() => null);
  const candidate = typeof payload === "object" && payload !== null && "candidates" in payload
    ? (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates?.[0]
    : undefined;
  const text = candidate?.content?.parts?.map(part => part.text ?? "").join("").trim();
  if (!text) return Response.json({ error: "Gemini returned no timetable rows. Try a clearer image or PDF." }, { status: 422 });

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return Response.json({ error: "Gemini returned unreadable timetable data. Please try again." }, { status: 422 });
  }
  const rows = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) && "slots" in parsed
    ? parsed.slots
    : parsed;
  const result = SlotsSchema.safeParse(rows);
  if (!result.success) {
    return Response.json({
      error: "Gemini could not reliably identify valid class days and times. Please enter those rows manually.",
      details: result.error.issues.map(issue => ({ field: issue.path.join("."), message: issue.message })),
    }, { status: 422 });
  }
  const invalidDuration = result.data.find(slot => slot.end_time <= slot.start_time);
  if (invalidDuration) {
    return Response.json({ error: `The end time must be later than the start time for ${invalidDuration.unit_code}.` }, { status: 422 });
  }
  return Response.json({ slots: result.data });
}
