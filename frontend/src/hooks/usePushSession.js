import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { pushService } from "../services/pushService";

// Mounted once for signed-in pages: refreshes this device's push subscription and
// opens the page a clicked notification points to.
export function usePushSession() {
  const navigate = useNavigate();

  useEffect(() => {
    pushService.sync().catch(() => {}); // Retried on the next visit.
  }, []);

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === "NAVIGATE") navigate(event.data.url);
    };
    navigator.serviceWorker?.addEventListener("message", handleMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", handleMessage);
  }, [navigate]);
}
