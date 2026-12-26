function detectDeviceType() {
  return /android|iphone|ipad|ipod|mobile|windows phone|webos|blackberry|iemobile|opera mini/i.test(navigator.userAgent)
    ? "mobile"
    : "desktop";
}

let deviceType = detectDeviceType();

self.addEventListener("message", event => {
  if (event.data?.type === "VIWONI_DEVICE_TYPE" &&
      (event.data.deviceType === "mobile" || event.data.deviceType === "desktop")) {
    deviceType = event.data.deviceType;
  }
});

self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = typeof payload.title === "string" ? payload.title : "Viwoni";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "You have an update.",
    icon: typeof payload.icon === "string" ? payload.icon : "/icon.svg",
    badge: typeof payload.badge === "string" ? payload.badge : "/favicon.svg",
    data: {
      url: typeof payload.url === "string" ? payload.url : "/",
      deviceType,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL(event.notification.data?.url || "/", self.location.origin);
    if (target.origin !== self.location.origin) target.href = self.location.origin + "/";
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      await client.navigate(target.href);
      await client.focus();
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});
