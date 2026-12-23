import { Check, ChevronDown, Gem } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../hooks/useTheme";
import { GEMSTONES } from "../../styles/gemstones";
import "./Layout.css";

export default function GemstonePicker() {
  const { gemstone, setGemstone } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const activeGem = GEMSTONES.find((g) => g.id === gemstone) || GEMSTONES[0];

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelectGemstone = (gem) => {
    setGemstone(gem.id);
    document.documentElement.setAttribute("data-gemstone", gem.id);
    setOpen(false);
  };

  return (
    <div className="gem-dropdown" ref={containerRef}>
      <button
        type="button"
        className="gem-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={`Theme: ${activeGem.name}`}
      >
        <span
          className="gem-trigger__swatch"
          style={{ background: activeGem.swatch }}
          aria-hidden="true"
        />
        <Gem size={14} />
        <span className="gem-trigger__label">{activeGem.name}</span>
        <ChevronDown
          size={14}
          style={{
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 160ms ease",
          }}
        />
      </button>

      {open && (
        <div
          className="gem-menu"
          role="listbox"
          aria-label="Choose gemstone theme"
        >
          <div className="gem-menu__title">Gemstone Themes</div>
          <div className="gem-menu__list">
            {GEMSTONES.map((gem) => {
              const isSelected = gem.id === gemstone;
              return (
                <button
                  key={gem.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`gem-menu__item ${
                    isSelected ? "gem-menu__item--active" : ""
                  }`}
                  onClick={() => handleSelectGemstone(gem)}
                >
                  <span
                    className="gem-menu__swatch"
                    style={{ background: gem.swatch }}
                    aria-hidden="true"
                  />
                  <span className="gem-menu__name">{gem.name}</span>
                  {isSelected && <Check size={14} color="var(--primary)" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
