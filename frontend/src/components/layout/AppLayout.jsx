import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { usePushSession } from "../../hooks/usePushSession";
import MobileNav from "./MobileNav";
import QuickActions from "./QuickActions";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import "../analytics/Analytics.css";
import "./Layout.css";

export default function AppLayout() {
  const { pathname, state } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [palette, setPalette] = useState(null);
  usePushSession();

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>

      <div className="app-shell">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />

        <div className="main-area">
          <TopBar
            onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
            onOpenSearch={() => setPalette("search")}
          />
          <main
            key={`${pathname}-${state?.nonce ?? ""}`}
            className="page-content animate-fade-in"
          >
            <Outlet />
          </main>
        </div>
      </div>

      <MobileNav
        drawerOpen={mobileDrawerOpen}
        onCloseDrawer={() => setMobileDrawerOpen(false)}
      />
      <QuickActions palette={palette} setPalette={setPalette} />
    </>
  );
}
