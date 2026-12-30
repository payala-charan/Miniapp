import { LogOut, Menu, Moon, Search, Sun } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { getInitials } from "../../utils/formatters";
import InstallButton from "../pwa/InstallButton";
import GemstonePicker from "./GemstonePicker";
import RemindersBell from "./RemindersBell";
import "./Layout.css";

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘ K" : "Ctrl K";

export default function TopBar({ onOpenMobileDrawer, onOpenSearch }) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__menu-btn"
          onClick={onOpenMobileDrawer}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <button
          type="button"
          className="topbar__search-btn"
          onClick={onOpenSearch}
          aria-label="Search and quick add"
        >
          <Search size={16} />
          <span>Search or quick add...</span>
          <kbd>{SHORTCUT}</kbd>
        </button>
      </div>

      <div className="topbar__actions">
        <InstallButton className="install-topbar" />
        <GemstonePicker />

        <div className="theme-pill" role="group" aria-label="Theme switcher">
          <button
            type="button"
            className={`theme-pill__btn ${
              theme === "light" ? "theme-pill__btn--active" : ""
            }`}
            onClick={() => setTheme("light")}
            aria-label="Light theme"
            title="Light mode"
          >
            <Sun size={15} />
          </button>
          <button
            type="button"
            className={`theme-pill__btn ${
              theme === "dark" ? "theme-pill__btn--active" : ""
            }`}
            onClick={() => setTheme("dark")}
            aria-label="Dark theme"
            title="Dark mode"
          >
            <Moon size={15} />
          </button>
        </div>

        <RemindersBell />

        <div className="topbar__user">
          <span className="topbar__avatar" aria-hidden="true">
            {getInitials(user?.name)}
          </span>
          <span className="topbar__user-name">{user?.name || "User"}</span>
        </div>

        <button
          type="button"
          className="topbar__icon-btn topbar__signout"
          aria-label="Sign out"
          title="Sign out"
          onClick={logout}
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
