import {
  CheckSquare,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Wallet,
} from "lucide-react";

export const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Modules",
    items: [
      { to: "/expenses", label: "Money Tracker", icon: Wallet },
      { to: "/documents", label: "Documents", icon: FolderOpen },
      { to: "/notes", label: "Personal Notes", icon: FileText },
      { to: "/habits", label: "Habit Tracker", icon: CheckSquare },
    ],
  },
  {
    label: "Account",
    items: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];
