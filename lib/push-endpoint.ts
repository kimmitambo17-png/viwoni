const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "webpush.icloud.com",
];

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
