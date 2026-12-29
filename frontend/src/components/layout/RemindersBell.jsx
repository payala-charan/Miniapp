import { Bell, BellRing, CalendarClock, Check, PartyPopper, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { emitDataChanged } from "../../hooks/useDataChanged";
import { useReminders } from "../../hooks/useReminders";
import { useToast } from "../../hooks/useToast";
import { habitService } from "../../services/habitService";
import { formatDate, formatINR, toIsoDate } from "../../utils/formatters";
import { freshVisit } from "../../utils/navigation";
import Button from "../common/Button";
import Modal from "../common/Modal";
import "./Quick.css";

export default function RemindersBell() {
  const { activeAccountId } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const digest = useReminders(activeAccountId);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [permission, setPermission] = useState(() => window.Notification?.permission);

  const habits = digest?.habits || [];
  const upcoming = digest?.upcoming || [];
  const budgets = digest?.budgets || [];
  const count = habits.length + budgets.length + (digest?.balance_alert ? 1 : 0);

  const checkIn = async (habit) => {
    setBusyId(habit.id);
    try {
      await habitService.complete(habit.id, { completed_on: toIsoDate() });
      toast.success(`Completed "${habit.name}"!`);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const enableNotifications = async () => {
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") toast.success("Notifications are on while the app is open.");
  };

  const goTo = (path) => {
    setOpen(false);
    navigate(path, freshVisit());
  };

  return (
    <>
      <button
        type="button"
        className="topbar__icon-btn"
        aria-label={count ? `Reminders, ${count} need attention` : "Reminders"}
        title="Today's reminders"
        onClick={() => setOpen(true)}
      >
        <Bell size={17} />
        {count > 0 && <span className="bell-badge">{count > 9 ? "9+" : count}</span>}
      </button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Today's Digest">
        <div className="digest">
          {permission === "default" && (
            <button type="button" className="digest__row digest__row--button" onClick={enableNotifications}>
              <BellRing size={18} color="var(--primary)" />
              <span className="digest__text">
                <strong>Turn on notifications</strong>
                <small>Get habit reminders while the app is open</small>
              </span>
            </button>
          )}

          {digest?.balance_alert && (
            <button type="button" className="digest__row digest__row--button" onClick={() => goTo("/expenses")}>
              <TriangleAlert size={18} color="var(--warning)" />
              <span className="digest__text">
                <strong>Low balance</strong>
                <small>{digest.balance_alert.message}</small>
              </span>
            </button>
          )}

          {habits.length > 0 && <h4 className="digest__heading">Habits left today</h4>}
          {habits.map((habit) => (
            <div key={habit.id} className="digest__row">
              <span className="digest__dot" style={{ background: habit.color }} />
              <span className="digest__text">
                <strong>{habit.name}</strong>
                <small>{habit.reminder_time ? `Reminder at ${habit.reminder_time}` : "Any time today"}</small>
              </span>
              <Button size="sm" loading={busyId === habit.id} onClick={() => checkIn(habit)}>
                <Check size={14} />
                Done
              </Button>
            </div>
          ))}

          {budgets.length > 0 && <h4 className="digest__heading">Budgets to watch</h4>}
          {budgets.map((budget) => (
            <button
              key={budget.id}
              type="button"
              className="digest__row digest__row--button"
              onClick={() => goTo("/expenses?view=budgets")}
            >
              <TriangleAlert
                size={18}
                color={budget.status === "over" ? "var(--danger)" : "var(--warning)"}
              />
              <span className="digest__text">
                <strong>{budget.category}</strong>
                <small>
                  {formatINR(budget.spent, { decimals: 0 })} of{" "}
                  {formatINR(budget.monthly_limit, { decimals: 0 })} used
                </small>
              </span>
              <strong className="tabular-nums">{Math.round(budget.percent)}%</strong>
            </button>
          ))}

          {upcoming.length > 0 && <h4 className="digest__heading">Coming up in 7 days</h4>}
          {upcoming.map((item) => (
            <button
              key={item.id}
              type="button"
              className="digest__row digest__row--button"
              onClick={() => goTo("/expenses?view=recurring")}
            >
              <CalendarClock size={18} color="var(--info)" />
              <span className="digest__text">
                <strong>{item.title}</strong>
                <small>{formatDate(item.next_run_on)}</small>
              </span>
              <strong className="tabular-nums">
                {item.transaction_type === "income" ? "+" : "−"}
                {formatINR(item.amount, { decimals: 0 })}
              </strong>
            </button>
          ))}

          {digest && count === 0 && upcoming.length === 0 && (
            <div className="digest__empty">
              <PartyPopper size={26} color="var(--primary)" />
              <strong>You're all caught up</strong>
              <small>No habits, budgets or payments need attention.</small>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
