import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import GlassCard from "../../components/common/GlassCard";
import { useToast } from "../../hooks/useToast";
import { getPushSupport, pushService } from "../../services/pushService";

const STATUS = {
  checking: { label: "Checking", variant: "neutral", text: "Checking this device..." },
  unsupported: {
    label: "Unsupported",
    variant: "neutral",
    text: "This browser can't receive push notifications. Reminders still appear while Trackit is open.",
  },
  "ios-install": {
    label: "Unsupported",
    variant: "warning",
    text: "On iPhone and iPad, tap Share, then Add to Home Screen, and open Trackit from there to turn on notifications.",
  },
  disabled: {
    label: "Not enabled",
    variant: "neutral",
    text: "Get habit reminders on this device, even when Trackit is closed.",
  },
  enabled: {
    label: "Enabled",
    variant: "success",
    text: "This device receives your habit reminders.",
  },
  blocked: {
    label: "Blocked",
    variant: "danger",
    text: "Notifications are blocked. Allow them for Trackit in your browser or device settings, then reload.",
  },
};

function initialStatus() {
  const support = getPushSupport();
  if (support !== "supported") return support;
  return Notification.permission === "denied" ? "blocked" : "checking";
}

export default function NotificationsCard() {
  const { toast } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (initialStatus() !== "checking") return;
    let active = true;
    pushService
      .isEnabled()
      .catch(() => false)
      .then((enabled) => {
        if (active) setStatus(enabled ? "enabled" : "disabled");
      });
    return () => {
      active = false;
    };
  }, []);

  const run = async (name, action) => {
    setBusy(name);
    try {
      await action();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const enable = () =>
    run("enable", async () => {
      // Must come first: browsers only show the question right after a tap.
      const permission = await Notification.requestPermission();
      if (permission === "denied") return setStatus("blocked");
      if (permission !== "granted") return;

      await pushService.enable();
      setStatus("enabled");
      toast.success("Notifications are on for this device.");
    });

  const disable = () =>
    run("disable", async () => {
      await pushService.disable();
      setStatus("disabled");
      toast.success("Notifications are off for this device.");
    });

  const sendTest = () =>
    run("test", async () => {
      await pushService.sendTest();
      toast.success("Test notification sent.");
    });

  const { label, variant, text } = STATUS[status];

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
        <BellRing size={18} color="var(--primary)" />
        <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Notifications</h2>
        <Badge variant={variant}>{label}</Badge>
      </div>
      <p style={{ fontSize: "13.5px", color: "var(--text-muted)" }}>{text}</p>

      {status === "disabled" && (
        <div style={{ marginTop: "14px" }}>
          <Button size="sm" loading={busy === "enable"} onClick={enable}>
            Enable notifications
          </Button>
        </div>
      )}
      {status === "enabled" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "14px" }}>
          <Button size="sm" loading={busy === "test"} disabled={Boolean(busy)} onClick={sendTest}>
            Send test notification
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busy === "disable"}
            disabled={Boolean(busy)}
            onClick={disable}
          >
            Disable
          </Button>
        </div>
      )}
    </GlassCard>
  );
}
