import { isInstalled, isIos } from "../utils/platform";
import api, { getStoredToken } from "./api";

const SW_WAIT_MS = 10000;

// The Push API wants the VAPID key as bytes, not base64url text.
function urlBase64ToUint8Array(base64Url) {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function sameKey(buffer, bytes) {
  if (!buffer) return false;
  const current = new Uint8Array(buffer);
  return current.length === bytes.length && current.every((byte, i) => byte === bytes[i]);
}

// "supported", "ios-install" (must be added to the Home Screen first) or "unsupported"
export function getPushSupport() {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
    return "supported";
  }
  return isIos && !isInstalled() ? "ios-install" : "unsupported";
}

async function getSubscription() {
  if (getPushSupport() !== "supported") return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function waitForServiceWorker() {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) => {
      setTimeout(
        () => reject(new Error("Trackit's background service isn't running. Reload the page and try again.")),
        SW_WAIT_MS
      );
    }),
  ]);
}

// The server's key is the right one, because it signs with the matching private
// key. The build-time copy only covers a failed request.
async function fetchPublicKey() {
  try {
    const { data } = await api.get("/push/vapid-public-key");
    return data.public_key;
  } catch (err) {
    const builtInKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
    if (err.status || !builtInKey) throw err;
    return builtInKey;
  }
}

function saveSubscription(subscription) {
  return api.post("/push/subscriptions", { subscription: subscription.toJSON() });
}

export const pushService = {
  async isEnabled() {
    return Notification.permission === "granted" && Boolean(await getSubscription());
  },

  // Expects notification permission to be granted already.
  async enable() {
    const registration = await waitForServiceWorker();
    const key = urlBase64ToUint8Array(await fetchPublicKey());

    let subscription = await registration.pushManager.getSubscription();
    if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    });

    try {
      await saveSubscription(subscription);
    } catch (err) {
      await subscription.unsubscribe();
      throw err;
    }
  },

  // Also used on sign-out, so this device stops showing the user's habits. Once
  // unsubscribed here the push service rejects the endpoint, and the server then
  // drops its copy even if the DELETE request fails.
  async disable() {
    // Read before any await: signing out clears the token straight after this call.
    const headers = { Authorization: `Bearer ${getStoredToken()}` };
    const subscription = await getSubscription();
    if (!subscription) return;

    await Promise.all([
      subscription.unsubscribe(),
      api
        .delete("/push/subscriptions", { data: { endpoint: subscription.endpoint }, headers })
        .catch(() => {}),
    ]);
  },

  // Keeps the server's copy current for whoever is signed in on this device.
  async sync() {
    if (getPushSupport() !== "supported" || Notification.permission !== "granted") return;
    const subscription = await getSubscription();
    if (subscription) await saveSubscription(subscription);
  },

  async sendTest() {
    await api.post("/push/test");
  },
};
