const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "webpush.icloud.com",
];

export type PushDeviceType = "mobile" | "desktop";

export function detectPushDeviceType(userAgent?: string | null): PushDeviceType {
  return /android|iphone|ipad|ipod|mobile|windows phone|webos|blackberry|iemobile|opera mini/i
    .test(userAgent ?? "")
    ? "mobile"
    : "desktop";
}

export function resolvePushDeviceType(value: unknown, userAgent?: string | null): PushDeviceType {
  return value === "mobile" || value === "desktop" ? value : detectPushDeviceType(userAgent);
}

export function isAllowedPushEndpoint(value: string) {
  try {
    const endpoint = new URL(value);
    return endpoint.protocol === "https:" &&
      !endpoint.username &&
      !endpoint.password &&
      !endpoint.port &&
      (PUSH_HOSTS.includes(endpoint.hostname) ||
        endpoint.hostname.endsWith(".notify.windows.com") ||
        endpoint.hostname.endsWith(".push.services.mozilla.com") ||
        endpoint.hostname.endsWith(".push.apple.com"));
  } catch {
    return false;
  }
}
