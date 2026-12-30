import { useSyncExternalStore } from "react";
import { isInstalled, isIos } from "../utils/platform";

const DISMISSED_KEY = "trackit:install-dismissed-at";
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

let deferredEvent = null;
let mode = null;
const listeners = new Set();

function inCooldown() {
  const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY));
  return Date.now() - dismissedAt < COOLDOWN_MS;
}

function update() {
  if (isInstalled() || inCooldown()) mode = null;
  else if (deferredEvent) mode = "prompt";
  else mode = isIos ? "ios" : null;
  listeners.forEach((listener) => listener());
}

// The browser fires this once, often before React renders, so main.jsx imports
// this module early and the event is kept here.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredEvent = event;
  update();
});
window.addEventListener("appinstalled", () => {
  deferredEvent = null;
  update();
});
update();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function dismiss() {
  localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  update();
}

async function install() {
  const event = deferredEvent;
  if (!event) return;
  deferredEvent = null; // The browser allows each event to be used once.
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "dismissed") dismiss();
  else update();
}

// mode: "prompt" (browser can install), "ios" (needs manual steps) or null (hide).
export function useInstallPrompt() {
  return { mode: useSyncExternalStore(subscribe, () => mode), install, dismiss };
}
