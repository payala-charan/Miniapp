import { useEffect, useRef } from "react";

const EVENT_NAME = "personal-tracker:data-changed";

// Tell every open page that something was saved, so lists and totals refresh.
export function emitDataChanged() {
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function useDataChanged(callback) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    const handler = () => callbackRef.current();
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);
}
