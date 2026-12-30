import {
  CheckSquare,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Wallet,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import InstallButton from "../pwa/InstallButton";
import { NAV_SECTIONS } from "./navConfig";
import "./Layout.css";

const BOTTOM_ITEMS = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/expenses", label: "Money", icon: Wallet },
  { to: "/documents", label: "Docs", icon: FolderOpen },
  { to: "/notes", label: "Notes", icon: FileText },
  { to: "/habits", label: "Habits", icon: CheckSquare },
];

export default function MobileNav({ drawerOpen, onCloseDrawer }) {
  const { logout } = useAuth();

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `mobile-bottom-nav__item ${
                  isActive ? "mobile-bottom-nav__item--active" : ""
                }`
              }
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {drawerOpen && (
        <>
          <div
            className="mobile-drawer-backdrop"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          <aside className="mobile-drawer" aria-label="Mobile menu">
            <div className="sidebar__brand">
              <div className="sidebar__brand-info">
                <div className="sidebar__logo">T</div>
                <div>
                  <div className="sidebar__title">Trackit</div>
                  <div className="sidebar__subtitle">Life & Finance OS</div>
                </div>
              </div>
              <button
                type="button"
                className="sidebar__collapse-btn"
                onClick={onCloseDrawer}
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>

            <nav className="sidebar__nav">
              {NAV_SECTIONS.map((section) => (
                <div key={section.label}>
                  <div className="sidebar__section-label">{section.label}</div>
                  <div className="sidebar__list">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={onCloseDrawer}
                          className={({ isActive }) =>
                            `sidebar__link ${
                              isActive ? "sidebar__link--active" : ""
                            }`
                          }
                        >
                          <Icon size={18} />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="sidebar__footer">
              <InstallButton className="install-drawer" />
              <button
                type="button"
                className="sidebar__link"
                style={{
                  width: "100%",
                  border: 0,
                  background: "transparent",
                  cursor: "pointer",
                }}
                onClick={() => {
                  onCloseDrawer();
                  logout();
                }}
              >
                <LogOut size={18} />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
