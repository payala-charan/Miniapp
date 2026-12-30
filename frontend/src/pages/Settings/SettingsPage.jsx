import { Moon, Sun, User, Wallet } from "lucide-react";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import GlassCard from "../../components/common/GlassCard";
import InstallButton from "../../components/pwa/InstallButton";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import NotificationsCard from "./NotificationsCard";

export default function SettingsPage() {
  const { user, accounts } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "820px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 800 }}>Settings</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px", marginTop: "4px" }}>
            Manage appearance, notifications, profile details, and connected accounts.
          </p>
        </div>
        <InstallButton />
      </div>

      <GlassCard>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Appearance</h2>
            <p style={{ fontSize: "13.5px", color: "var(--text-muted)", marginTop: "2px" }}>
              Switch between Light iOS Glass and Dark Cosmic Glass themes.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <Button
              variant={theme === "light" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTheme("light")}
            >
              <Sun size={15} />
              Light
            </Button>
            <Button
              variant={theme === "dark" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTheme("dark")}
            >
              <Moon size={15} />
              Dark
            </Button>
          </div>
        </div>
      </GlassCard>

      <NotificationsCard />

      <GlassCard>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <User size={18} color="var(--primary)" />
          <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Profile</h2>
        </div>
        <div style={{ display: "grid", gap: "8px", fontSize: "14px" }}>
          <div>
            <span style={{ color: "var(--text-muted)" }}>Name: </span>
            <strong>{user?.name}</strong>
          </div>
          <div>
            <span style={{ color: "var(--text-muted)" }}>Email: </span>
            <strong>{user?.email}</strong>
          </div>
          <div>
            <span style={{ color: "var(--text-muted)" }}>Default Currency: </span>
            <Badge variant="info">{user?.currency || "INR"} (₹)</Badge>
          </div>
        </div>
      </GlassCard>

      <GlassCard>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <Wallet size={18} color="var(--primary)" />
          <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Your Financial Accounts</h2>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {accounts.map((acc) => (
            <div
              key={acc.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 14px",
                borderRadius: "12px",
                background: "var(--glass-bg-subtle)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{acc.name}</div>
                <div style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                  Type: {acc.account_type}
                </div>
              </div>
              <Badge variant="purple">{acc.role}</Badge>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
