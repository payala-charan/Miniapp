import { Bell, LogOut, Menu, Moon, Search, Sun } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { useToast } from "../../hooks/useToast";
import { getInitials } from "../../utils/formatters";
import GemstonePicker from "./GemstonePicker";
import "./Layout.css";

export default function TopBar({ onOpenMobileDrawer }) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");

  const handleGlobalSearch = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    const targetPath = ["/expenses", "/documents", "/notes"].includes(
      location.pathname
    )
      ? location.pathname
      : "/expenses";

    navigate(`${targetPath}?search=${encodeURIComponent(trimmed)}`);
  };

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

        <form className="topbar__search" onSubmit={handleGlobalSearch}>
          <Search size={16} className="topbar__search-icon" />
          <input
            type="search"
            className="topbar__search-input"
            placeholder="Search transactions, documents, notes... (Enter)"
            aria-label="Global search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
      </div>

      <div className="topbar__actions">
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

        <button
          type="button"
          className="topbar__icon-btn"
          aria-label="Notifications"
          title="Notifications"
          onClick={() => {
            navigate("/expenses");
            toast.info("Manage low-balance alerts from Money Tracker → Balance Alert.");
          }}
        >
          <Bell size={17} />
        </button>

        <div className="topbar__user">
          <span className="topbar__avatar" aria-hidden="true">
            {getInitials(user?.name)}
          </span>
          <span className="topbar__user-name">{user?.name || "User"}</span>
        </div>

        <button
          type="button"
          className="topbar__icon-btn"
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
