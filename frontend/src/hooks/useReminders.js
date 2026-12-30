import { useCallback, useEffect, useState } from "react";
import { fetchReminders } from "../services/planningService";
import { toIsoDate } from "../utils/formatters";
import { useDataChanged } from "./useDataChanged";
import { useToast } from "./useToast";

const REFRESH_MS = 5 * 60 * 1000;
const DUE_CHECK_MS = 30 * 1000;
const STORAGE_KEY = "personal-tracker:reminded";

function readReminded(today) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.date === today ? saved.ids : [];
  } catch {
    return [];
  }
}

async function showBrowserNotification(title, body) {
  try {
    if (window.Notification?.permission !== "granted") return;
    // The tag matches the server's push, so the two replace each other instead of stacking.
    const options = { body, icon: "/pwa-192x192.png", tag: "habit-reminder", data: { url: "/habits" } };
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Android browsers block page notifications without a service worker; the toast still shows.
  }
}

// Loads today's digest and announces each habit once when its time arrives.
// This runs only while the app is open.
export function useReminders(accountId) {
  const { toast } = useToast();
  const [digest, setDigest] = useState(null);

  const refresh = useCallback(() => {
    if (!accountId) return;
    fetchReminders(accountId)
      .then(setDigest)
      .catch(() => {}); // Background refresh: keep the last good digest.
  }, [accountId]);

  useDataChanged(refresh);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refresh();
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!digest) return;

    const announceDue = () => {
      const now = new Date();
      const today = toIsoDate(now);
      if (digest.date !== today) return;

      const time = now.toTimeString().slice(0, 5);
      const reminded = readReminded(today);
      const due = digest.habits.filter(
        (habit) =>
          habit.reminder_time && habit.reminder_time <= time && !reminded.includes(habit.id)
      );
      if (due.length === 0) return;

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ date: today, ids: [...reminded, ...due.map((habit) => habit.id)] })
      );
      const names = due.map((habit) => habit.name).join(", ");
      const title = due.length === 1 ? "Habit reminder" : `${due.length} habits to do`;
      toast.info(`${title}: ${names}`, 8000);
      showBrowserNotification(title, names);
    };

    announceDue();
    const timer = setInterval(announceDue, DUE_CHECK_MS);
    return () => clearInterval(timer);
  }, [digest, toast]);

  return digest;
}
