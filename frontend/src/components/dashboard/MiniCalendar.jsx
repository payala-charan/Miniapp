import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import GlassCard from "../common/GlassCard";

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function MiniCalendar({
  highlightedDates = [],
  selectedDate = null,
  onSelectDate,
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const emitDate = (year, month, day) => {
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;
    onSelectDate?.(iso);
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(viewYear, viewMonth, 1));

  const highlightSet = new Set(highlightedDates);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const handleJumpToday = () => {
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();
    setViewYear(y);
    setViewMonth(m);
    setSelectedDay(d);
    emitDate(y, m, d);
  };

  const isViewingCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(day);
  }

  const selectedFullDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(viewYear, viewMonth, Math.min(selectedDay, daysInMonth)));

  return (
    <GlassCard className="mini-calendar">
      <div className="mini-calendar__header">
        <div className="mini-calendar__title-wrap">
          <div className="kpi-card__icon kpi-card__icon--purple" style={{ width: 34, height: 34, borderRadius: 10 }}>
            <CalendarIcon size={16} />
          </div>
          <div>
            <h2 className="section-title" style={{ fontSize: "15px" }}>
              {monthLabel}
            </h2>
            <p className="section-subtitle" style={{ fontSize: "11.5px" }}>
              Calendar
            </p>
          </div>
        </div>

        <div className="mini-calendar__nav">
          {!isViewingCurrentMonth && (
            <button
              type="button"
              className="mini-calendar__today-btn"
              onClick={handleJumpToday}
            >
              Today
            </button>
          )}
          <button
            type="button"
            className="mini-calendar__nav-btn"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="mini-calendar__nav-btn"
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="mini-calendar__weekdays">
        {DAY_LABELS.map((label) => (
          <span key={label} className="mini-calendar__weekday">
            {label}
          </span>
        ))}
      </div>

      <div className="mini-calendar__grid">
        {cells.map((day, idx) => {
          if (day === null) {
            return <span key={`empty-${idx}`} />;
          }

          const iso = `${viewYear}-${String(viewMonth + 1).padStart(
            2,
            "0"
          )}-${String(day).padStart(2, "0")}`;
          const isToday = isViewingCurrentMonth && day === today.getDate();
          const isSelected = selectedDate
            ? selectedDate === iso
            : day === selectedDay;
          const hasActivity = highlightSet.has(iso);

          return (
            <button
              key={iso}
              type="button"
              className={`mini-calendar__day ${
                isToday ? "mini-calendar__day--today" : ""
              } ${isSelected && !isToday ? "mini-calendar__day--selected" : ""}`}
              onClick={() => {
                setSelectedDay(day);
                emitDate(viewYear, viewMonth, day);
              }}
              aria-label={iso}
            >
              <span>{day}</span>
              {hasActivity && <span className="mini-calendar__dot" />}
            </button>
          );
        })}
      </div>

      <div className="mini-calendar__footer">{selectedFullDate}</div>
    </GlassCard>
  );
}
