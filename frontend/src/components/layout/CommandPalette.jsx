import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  FilePlus2,
  FileText,
  FolderOpen,
  ListPlus,
  Search,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { emitDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import { habitService } from "../../services/habitService";
import { searchEverything } from "../../services/planningService";
import { formatDate, formatINR, toIsoDate } from "../../utils/formatters";
import { freshVisit } from "../../utils/navigation";
import { parseQuickEntry } from "../../utils/quickEntry";
import { NAV_SECTIONS } from "./navConfig";
import "./Quick.css";

const PAGES = NAV_SECTIONS.flatMap((section) => section.items);

// Mounted only while open, so every open starts fresh.
export default function CommandPalette({ focusSearch, onClose, onAddTransaction, onAddNote }) {
  const { accounts, activeAccountId, setActiveAccountId } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const listRef = useRef(null);

  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ query: "", data: null });
  const [habits, setHabits] = useState([]);
  const [selected, setSelected] = useState(0);

  const text = query.trim();
  const canEdit = accounts.find((acc) => acc.id === activeAccountId)?.role !== "viewer";

  useEffect(() => {
    let active = true;
    habitService
      .list(toIsoDate())
      .then((res) => {
        if (active) setHabits((res.habits || []).filter((habit) => habit.scheduled_on_date));
      })
      .catch(() => {});
    document.body.style.overflow = "hidden";
    return () => {
      active = false;
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (text.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      searchEverything(text)
        .then((data) => active && setFound({ query: text, data }))
        .catch((err) => active && toast.error(err.message));
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [text, toast]);

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const goTo = (path) => {
    onClose();
    navigate(path, freshVisit());
  };

  const toggleHabit = async (habit) => {
    const done = !habit.completed_on_date;
    const setDone = (value) =>
      setHabits((prev) =>
        prev.map((item) => (item.id === habit.id ? { ...item, completed_on_date: value } : item))
      );
    setDone(done);
    try {
      if (done) await habitService.complete(habit.id, { completed_on: toIsoDate() });
      else await habitService.uncomplete(habit.id, toIsoDate());
      emitDataChanged();
    } catch (err) {
      setDone(!done);
      toast.error(err.message);
    }
  };

  const matches = (label) => label.toLowerCase().includes(text.toLowerCase());

  const quickActions = [
    canEdit && {
      id: "expense", label: "Add expense", icon: ArrowUpRight, tone: "red",
      run: () => onAddTransaction({ transaction_type: "expense" }),
    },
    canEdit && {
      id: "income", label: "Add income", icon: ArrowDownLeft, tone: "green",
      run: () => onAddTransaction({ transaction_type: "income" }),
    },
    { id: "note", label: "New note", icon: FilePlus2, tone: "purple", run: () => onAddNote({}) },
    { id: "habit", label: "New habit", icon: ListPlus, tone: "amber", run: () => goTo("/habits?new=1") },
    { id: "upload", label: "Upload file", icon: UploadCloud, tone: "blue", run: () => goTo("/documents?new=1") },
  ].filter((action) => action && matches(action.label));

  const habitItems = habits
    .filter((habit) => matches(habit.name))
    .map((habit) => ({
      id: `habit-${habit.id}`,
      label: habit.name,
      detail: habit.completed_on_date ? "Done today" : "Tap to check in",
      icon: habit.completed_on_date ? CheckCircle2 : Circle,
      color: habit.completed_on_date ? "var(--success)" : habit.color,
      run: () => toggleHabit(habit),
    }));

  const pageItems = PAGES.filter((page) => matches(page.label)).map((page) => ({
    id: `page-${page.to}`,
    label: page.label,
    icon: page.icon,
    run: () => goTo(page.to),
  }));

  const sections = [];
  if (text) {
    const entry = canEdit && parseQuickEntry(text);
    if (entry) {
      sections.push({
        title: "Quick entry",
        items: [{
          id: "entry",
          label: `Add ${entry.transaction_type}: ${entry.title}`,
          detail: `${formatINR(Number(entry.amount))} in ${entry.category}`,
          icon: Zap,
          color: "var(--primary)",
          run: () => onAddTransaction(entry),
        }],
      });
    }
  }
  sections.push({ title: "Quick add", items: quickActions, grid: true });
  sections.push({ title: "Today's habits", items: habitItems });

  const results = text.length >= 2 && found.query === text ? found.data : null;
  if (results) {
    sections.push({
      title: "Transactions",
      items: results.transactions.map((tx) => ({
        id: `tx-${tx.id}`,
        label: tx.title,
        detail: `${tx.transaction_type === "income" ? "+" : "−"}${formatINR(tx.amount)} on ${formatDate(tx.transaction_date)}`,
        icon: tx.transaction_type === "income" ? ArrowDownLeft : ArrowUpRight,
        run: () => {
          setActiveAccountId(tx.account_id);
          goTo(`/expenses?search=${encodeURIComponent(tx.title)}`);
        },
      })),
    });
    sections.push({
      title: "Notes",
      items: results.notes.map((note) => ({
        id: `note-${note.id}`, label: note.title, detail: note.category, icon: FileText,
        run: () => goTo(`/notes?search=${encodeURIComponent(note.title)}`),
      })),
    });
    sections.push({
      title: "Documents",
      items: results.documents.map((doc) => ({
        id: `doc-${doc.id}`, label: doc.title, detail: doc.category, icon: FolderOpen,
        run: () => goTo(`/documents?search=${encodeURIComponent(doc.title)}`),
      })),
    });
    const listed = new Set(habits.map((habit) => habit.id));
    sections.push({
      title: "Other habits",
      items: results.habits.filter((habit) => !listed.has(habit.id)).map((habit) => ({
        id: `other-${habit.id}`, label: habit.name, detail: "Not scheduled today", icon: Circle,
        run: () => goTo("/habits"),
      })),
    });
  }
  sections.push({ title: "Go to", items: pageItems });
  if (text) {
    sections.push({
      title: "Create",
      items: [{
        id: "create-note", label: `New note: "${text}"`, icon: FilePlus2,
        run: () => onAddNote({ title: text }),
      }],
    });
  }

  const visible = sections.filter((section) => section.items.length > 0);
  const flat = visible.flatMap((section) => section.items);
  const activeId = flat[Math.min(selected, flat.length - 1)]?.id;

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      onClose();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setSelected((prev) => (Math.min(prev, flat.length - 1) + step + flat.length) % flat.length);
    } else if (event.key === "Enter" && event.target.tagName === "INPUT") {
      event.preventDefault();
      flat.find((item) => item.id === activeId)?.run();
    }
  };

  return createPortal(
    <div
      className="palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick add and search"
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette">
        <div className="palette__search">
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            placeholder='Search, or type "250 coffee"'
            aria-label="Search or quick add"
            autoComplete="off"
            enterKeyHint="go"
            autoFocus={focusSearch}
          />
          <button type="button" className="palette__close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="palette__list" role="listbox" aria-label="Results" ref={listRef}>
          {visible.map((section) => (
            <div key={section.title} role="group" aria-label={section.title}>
              <div className="palette__heading">{section.title}</div>
              <div className={section.grid && !text ? "palette__grid" : ""}>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={item.id === activeId}
                      className="palette__item"
                      onClick={item.run}
                    >
                      <span
                        className={`palette__icon ${item.tone ? `kpi-card__icon--${item.tone}` : ""}`}
                        style={item.color ? { color: item.color } : undefined}
                      >
                        <Icon size={18} />
                      </span>
                      <span className="palette__label">
                        <span>{item.label}</span>
                        {item.detail && <small>{item.detail}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
