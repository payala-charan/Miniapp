import { RefreshCw, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import Button from "../common/Button";
import "./Pwa.css";

const UPDATE_CHECK_MS = 60 * 60 * 1000;

// Registers the service worker and offers a reload once a new version is waiting.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // An installed app can stay open for days, so look for updates hourly.
      if (registration) {
        setInterval(() => registration.update().catch(() => {}), UPDATE_CHECK_MS);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="update-prompt" role="status">
      <RefreshCw size={18} color="var(--primary)" />
      <span className="update-prompt__text">New version available</span>
      <Button size="sm" onClick={() => updateServiceWorker(true)}>
        Reload
      </Button>
      <button
        type="button"
        className="toast__close"
        aria-label="Dismiss update message"
        onClick={() => setNeedRefresh(false)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
