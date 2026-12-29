import { useEffect, useRef, useState } from "react";
import GlassCard from "../../components/common/GlassCard";
import Skeleton from "../../components/common/Skeleton";
import { useDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import { habitService } from "../../services/habitService";
import { formatDate, toIsoDate } from "../../utils/formatters";

const parseDay = (iso) => new Date(`${iso}T00:00:00`);

function levelFor({ completed, scheduled }) {
  if (completed === 0) return 0;
  const ratio = completed / Math.max(scheduled, completed);
  return Math.max(1, Math.ceil(ratio * 4));
}

// Days logged before the habit existed have nothing scheduled.
function describe({ date, completed, scheduled }) {
  return `${formatDate(date)}: ${completed} of ${Math.max(scheduled, completed)} done`;
}

// A year of habits, one square per day and one column per week (Sunday first).
export default function HabitHeatmap() {
  const { toast } = useToast();
  const scrollRef = useRef(null);
  const [habits, setHabits] = useState([]);
  const [habitId, setHabitId] = useState("");
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useDataChanged(() => setReloadTick((t) => t + 1));

  useEffect(() => {
    let active = true;
    habitService
      .list(toIsoDate())
      .then((res) => active && setHabits(res.habits || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    habitService
      .getHeatmap(habitId)
      .then((res) => active && setData(res))
      .catch((err) => active && toast.error(err.message));
    return () => {
      active = false;
    };
  }, [habitId, reloadTick, toast]);

  // Start at the latest week; older months are a swipe away.
  const loaded = Boolean(data);
  useEffect(() => {
    if (loaded && scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [loaded]);

  const days = data?.days || [];
  const offset = days.length ? parseDay(days[0].date).getDay() : 0;
  const months = days
    .map((day, index) => ({ date: parseDay(day.date), column: Math.floor((index + offset) / 7) + 1 }))
    .filter(({ date, column }) => date.getDate() === 1 && column < 52);
  const detail = days.find((day) => day.date === selected);

  return (
    <GlassCard>
      <div className="section-header">
        <div>
          <h2 className="section-title">Habit Calendar</h2>
          <p className="section-subtitle">
            {data
              ? `${data.total_completed} check-ins on ${data.active_days} days in the last year`
              : "Your last 12 months"}
          </p>
        </div>
        <select
          className="select-input heatmap__select"
          value={habitId}
          onChange={(e) => setHabitId(e.target.value)}
          aria-label="Choose a habit"
        >
          <option value="">All habits</option>
          {habits.map((habit) => (
            <option key={habit.id} value={habit.id}>
              {habit.name}
            </option>
          ))}
        </select>
      </div>

      {!data ? (
        <Skeleton height={140} radius="14px" />
      ) : (
        <>
          <div className="heatmap" ref={scrollRef}>
            <div className="heatmap__months" aria-hidden="true">
              {months.map(({ date, column }) => (
                <span key={column} style={{ gridColumn: `${column} / span 3` }}>
                  {date.toLocaleDateString("en-IN", { month: "short" })}
                </span>
              ))}
            </div>
            <div
              className="heatmap__grid"
              role="img"
              aria-label={`${data.total_completed} habit check-ins on ${data.active_days} days in the last year`}
              onClick={(e) => e.target.dataset.date && setSelected(e.target.dataset.date)}
            >
              {days.map((day, index) => (
                <span
                  key={day.date}
                  data-date={day.date}
                  className={`heatmap__day heatmap__day--${levelFor(day)} ${
                    selected === day.date ? "heatmap__day--selected" : ""
                  }`}
                  style={index === 0 ? { gridRowStart: offset + 1 } : undefined}
                  title={describe(day)}
                />
              ))}
            </div>
          </div>

          <div className="heatmap__footer">
            <span aria-live="polite">
              {detail ? describe(detail) : "Tap a day to see details"}
            </span>
            <span className="heatmap__legend" aria-hidden="true">
              Less
              {[0, 1, 2, 3, 4].map((level) => (
                <span key={level} className={`heatmap__day heatmap__day--${level}`} />
              ))}
              More
            </span>
          </div>
        </>
      )}
    </GlassCard>
  );
}
