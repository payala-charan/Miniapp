import { useEffect, useState } from "react";
import { GEMSTONES } from "../styles/gemstones";
import { ThemeContext } from "./contexts";

const THEME_KEY = "personal_tracker_theme";
const GEMSTONE_KEY = "personal_tracker_gemstone";
const VALID_GEMSTONES = new Set(GEMSTONES.map((g) => g.id));

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  const [gemstone, setGemstone] = useState(() => {
    const saved = localStorage.getItem(GEMSTONE_KEY);
    return saved && VALID_GEMSTONES.has(saved) ? saved : "default";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-gemstone", gemstone);
    localStorage.setItem(GEMSTONE_KEY, gemstone);
  }, [gemstone]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, gemstone, setGemstone }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
