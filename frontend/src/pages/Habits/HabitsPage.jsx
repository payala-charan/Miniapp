import {
  BarChart3,
  Bell,
  Camera,
  Check,
  CheckSquare,
  Flame,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import Skeleton from "../../components/common/Skeleton";
import { emitDataChanged, useDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import {
  HABIT_COLORS,
  habitService,
  WEEKDAYS,
} from "../../services/habitService";
import { formatDate, toIsoDate } from "../../utils/formatters";
import HabitAnalyticsView from "./HabitAnalyticsView";
import "./Habits.css";

function buildLastSevenDays() {
  const today = new Date();
  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - idx));
    return {
      iso: toIsoDate(d),
      weekday: WEEKDAYS[d.getDay()].short,
      dayNum: d.getDate(),
    };
  });
}

export default function HabitsPage() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const sevenDays = buildLastSevenDays();

  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(new Date()));
  const [activeTab, setActiveTab] = useState("routines");
  const [habits, setHabits] = useState([]);
  const [progress, setProgress] = useState({
    scheduled_count: 0,
    completed_count: 0,
    pending_count: 0,
    percentage: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  // Create / Edit Habit Modal
  const [formOpen, setFormOpen] = useState(() => searchParams.has("new"));
  const [editingHabit, setEditingHabit] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [reminderTime, setReminderTime] = useState("");
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [savingHabit, setSavingHabit] = useState(false);

  // Completion Note + Proof Photo Modal
  const [checkInHabit, setCheckInHabit] = useState(null);
  const [checkInNotes, setCheckInNotes] = useState("");
  const [proofPhoto, setProofPhoto] = useState(null);
  const [savingCheckIn, setSavingCheckIn] = useState(false);

  // Proof Photo Viewer & Delete Confirm
  const [photoPreview, setPhotoPreview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useDataChanged(() => setReloadTick((t) => t + 1));

  useEffect(() => {
    let active = true;

    habitService
      .list(selectedDate)
      .then((res) => {
        if (!active) return;
        setHabits(res.habits || []);
        setProgress(res.daily_progress);
      })
      .catch((err) => {
        if (active) toast.error(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate, reloadTick, toast]);

  const openCreateModal = () => {
    setEditingHabit(null);
    setName("");
    setDescription("");
    setWeekdays([0, 1, 2, 3, 4, 5, 6]);
    setReminderTime("");
    setColor(HABIT_COLORS[0]);
    setFormOpen(true);
  };

  const openEditModal = (habit) => {
    setEditingHabit(habit);
    setName(habit.name);
    setDescription(habit.description || "");
    setWeekdays(habit.weekdays || [0, 1, 2, 3, 4, 5, 6]);
    setReminderTime(habit.reminder_time || "");
    setColor(habit.color || HABIT_COLORS[0]);
    setFormOpen(true);
  };

  const toggleWeekday = (dayId) => {
    setWeekdays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b)
    );
  };

  const handleSaveHabit = async (event) => {
    event.preventDefault();
    if (weekdays.length === 0) {
      toast.error("Please select at least one weekday.");
      return;
    }

    setSavingHabit(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        weekdays,
        reminder_time: reminderTime || null,
        color,
      };

      if (editingHabit) {
        await habitService.update(editingHabit.id, payload);
        toast.success("Habit updated");
      } else {
        await habitService.create(payload);
        toast.success("Habit created");
      }
      setFormOpen(false);
      setLoading(true);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingHabit(false);
    }
  };

  const handleQuickToggle = async (habit) => {
    try {
      if (habit.completed_on_date) {
        await habitService.uncomplete(habit.id, selectedDate);
        toast.info(`Marked "${habit.name}" as pending`);
      } else {
        await habitService.complete(habit.id, { completed_on: selectedDate });
        toast.success(`Completed "${habit.name}"!`);
      }
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openCheckInModal = (habit) => {
    setCheckInHabit(habit);
    setCheckInNotes(habit.completion?.notes || "");
    setProofPhoto(null);
  };

  const handleSaveCheckIn = async (event) => {
    event.preventDefault();
    if (!checkInHabit) return;
    setSavingCheckIn(true);
    try {
      await habitService.complete(checkInHabit.id, {
        completed_on: selectedDate,
        notes: checkInNotes.trim(),
        proofPhoto,
      });
      toast.success(`Logged completion for "${checkInHabit.name}"`);
      setCheckInHabit(null);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingCheckIn(false);
    }
  };

  const handleViewProofPhoto = async (habit) => {
    try {
      const url = await habitService.fetchProofPhotoUrl(habit.id, selectedDate);
      setPhotoPreview({ title: `${habit.name} — ${formatDate(selectedDate)}`, url });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await habitService.remove(deleteTarget.id);
      toast.success("Habit deleted");
      setDeleteTarget(null);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const scheduledHabits = habits.filter((h) => h.scheduled_on_date);
  const otherHabits = habits.filter((h) => !h.scheduled_on_date);

  return (
    <div className="habits-page">
      <div className="habits-header">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 800 }}>Habit Tracker</h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "14px",
              marginTop: "4px",
            }}
          >
            Build daily routines, attach completion notes & photo proof, and track your streaks.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <div className="view-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "routines"}
              className={`view-tab ${
                activeTab === "routines" ? "view-tab--active" : ""
              }`}
              onClick={() => setActiveTab("routines")}
            >
              <CheckSquare size={14} />
              Routines
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "analytics"}
              className={`view-tab ${
                activeTab === "analytics" ? "view-tab--active" : ""
              }`}
              onClick={() => setActiveTab("analytics")}
            >
              <BarChart3 size={14} />
              Analytics
            </button>
          </div>

          <Button size="sm" onClick={openCreateModal}>
            <Plus size={16} />
            New Habit
          </Button>
        </div>
      </div>

      {activeTab === "analytics" ? (
        <HabitAnalyticsView />
      ) : (
        <>
          {/* Day Picker + Daily Completion Progress */}
          <div className="habits-progress-grid">
            <GlassCard>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h2 className="section-title">Select Day</h2>
                  <p className="section-subtitle">
                    Showing habits scheduled for {formatDate(selectedDate)}
                  </p>
                </div>
                <input
                  type="date"
                  className="select-input"
                  style={{ width: "auto", padding: "7px 12px" }}
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setLoading(true);
                  }}
                  aria-label="Pick date"
                />
              </div>

              <div className="day-strip">
                {sevenDays.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    className={`day-chip ${
                      selectedDate === d.iso ? "day-chip--active" : ""
                    }`}
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setLoading(true);
                    }}
                  >
                    <span className="day-chip__weekday">{d.weekday}</span>
                    <span className="day-chip__num">{d.dayNum}</span>
                  </button>
                ))}
              </div>
            </GlassCard>

            <GlassCard
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <h2 className="section-title">Daily Progress</h2>
                  <p className="section-subtitle">
                    {progress.completed_count} of {progress.scheduled_count}{" "}
                    scheduled habits done
                  </p>
                </div>
                <div
                  className="tabular-nums"
                  style={{
                    fontSize: "26px",
                    fontWeight: 800,
                    color: "var(--primary)",
                  }}
                >
                  {progress.percentage}%
                </div>
              </div>

              <div className="habit-progress-bar">
                <div
                  className="habit-progress-bar__fill"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "12.5px",
                  color: "var(--text-muted)",
                }}
              >
                <span>Completed: {progress.completed_count}</span>
                <span>Pending: {progress.pending_count}</span>
              </div>
            </GlassCard>
          </div>

          {/* Scheduled Habits for Selected Date */}
          <GlassCard>
            <h2 className="section-title" style={{ marginBottom: "14px" }}>
              Scheduled for {formatDate(selectedDate)} ({scheduledHabits.length})
            </h2>

            {loading ? (
              <div className="habit-list">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} height={74} radius="14px" />
                ))}
              </div>
            ) : scheduledHabits.length === 0 ? (
              <EmptyState
                icon={<CheckSquare size={26} />}
                title="No habits scheduled for this day"
                description="Create a custom habit and assign it to weekdays to start tracking your daily routines."
                action={
                  <Button size="sm" onClick={openCreateModal}>
                    <Plus size={15} />
                    Create Habit
                  </Button>
                }
              />
            ) : (
              <div className="habit-list">
                {scheduledHabits.map((habit) => (
                  <div
                    key={habit.id}
                    className={`habit-row ${
                      habit.completed_on_date ? "habit-row--done" : ""
                    }`}
                  >
                    <div className="habit-row__left">
                      <button
                        type="button"
                        className={`habit-check-btn ${
                          habit.completed_on_date ? "habit-check-btn--done" : ""
                        }`}
                        style={{
                          borderColor: habit.completed_on_date
                            ? "var(--success)"
                            : habit.color,
                        }}
                        onClick={() => handleQuickToggle(habit)}
                        aria-label={
                          habit.completed_on_date
                            ? `Undo ${habit.name}`
                            : `Complete ${habit.name}`
                        }
                      >
                        <Check size={18} strokeWidth={3} />
                      </button>

                      <div style={{ minWidth: 0 }}>
                        <div className="habit-row__title">{habit.name}</div>
                        {habit.description && (
                          <div className="habit-row__desc">
                            {habit.description}
                          </div>
                        )}
                        {habit.completion?.notes && (
                          <div
                            style={{
                              fontSize: "12.5px",
                              color: "var(--success-text)",
                              marginTop: "3px",
                              fontWeight: 500,
                            }}
                          >
                            Note: "{habit.completion.notes}"
                          </div>
                        )}

                        <div className="habit-row__meta">
                          <Badge variant="warning">
                            <Flame size={12} /> {habit.current_streak}d streak
                          </Badge>
                          <Badge variant="info">
                            {habit.consistency_30d}% (30d)
                          </Badge>
                          {habit.reminder_time && (
                            <Badge variant="neutral">
                              <Bell size={11} /> {habit.reminder_time}
                            </Badge>
                          )}
                          {habit.completion?.has_proof_photo && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewProofPhoto(habit)}
                            >
                              <Camera size={13} />
                              View Photo
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="habit-row__actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openCheckInModal(habit)}
                        title="Add completion note or proof photo"
                      >
                        <Camera size={14} />
                        {habit.completed_on_date ? "Edit Log" : "Check In"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(habit)}
                        aria-label={`Edit ${habit.name}`}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(habit)}
                        aria-label={`Delete ${habit.name}`}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Other Habits (not scheduled on selectedDate) */}
          {otherHabits.length > 0 && (
            <GlassCard>
              <h2 className="section-title" style={{ marginBottom: "12px" }}>
                Other Habits (Not Scheduled Today)
              </h2>
              <div className="habit-list">
                {otherHabits.map((habit) => (
                  <div key={habit.id} className="tx-row">
                    <div>
                      <div style={{ fontWeight: 600 }}>{habit.name}</div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        Days:{" "}
                        {habit.weekdays
                          .map((d) => WEEKDAYS[d]?.short)
                          .join(", ")}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(habit)}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(habit)}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </>
      )}

      {/* Create / Edit Habit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => !savingHabit && setFormOpen(false)}
        title={editingHabit ? "Edit Habit" : "Create New Habit"}
      >
        <form
          onSubmit={handleSaveHabit}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <Input
            label="Habit Name"
            placeholder="e.g. Morning Walk, Read 20 Pages"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="field">
            <label className="field__label" htmlFor="habit-desc">
              Description (optional)
            </label>
            <textarea
              id="habit-desc"
              className="textarea-input"
              placeholder="Why does this habit matter to you?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span className="field__label">Schedule Weekdays</span>
              <div style={{ display: "flex", gap: "6px" }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWeekdays([0, 1, 2, 3, 4, 5, 6])}
                >
                  Every day
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWeekdays([1, 2, 3, 4, 5])}
                >
                  Weekdays
                </Button>
              </div>
            </div>
            <div className="weekday-picker">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  className={`weekday-pill ${
                    weekdays.includes(day.id) ? "weekday-pill--active" : ""
                  }`}
                  onClick={() => toggleWeekday(day.id)}
                >
                  {day.short}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px",
              alignItems: "end",
            }}
          >
            <Input
              label="Optional Reminder Time"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />

            <div className="field">
              <span className="field__label">Accent Color</span>
              <div className="color-swatches">
                {HABIT_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    className={`color-swatch ${
                      color === swatch ? "color-swatch--active" : ""
                    }`}
                    style={{ background: swatch }}
                    onClick={() => setColor(swatch)}
                    aria-label={`Color ${swatch}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={savingHabit}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingHabit}>
              {editingHabit ? "Save Changes" : "Create Habit"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Completion Note & Photo Proof Modal */}
      <Modal
        isOpen={Boolean(checkInHabit)}
        onClose={() => !savingCheckIn && setCheckInHabit(null)}
        title={`Log Completion — ${checkInHabit?.name || ""}`}
      >
        <form
          onSubmit={handleSaveCheckIn}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            Date: <strong>{formatDate(selectedDate)}</strong>
          </p>

          <div className="field">
            <label className="field__label" htmlFor="checkin-notes">
              Completion Notes (optional)
            </label>
            <textarea
              id="checkin-notes"
              className="textarea-input"
              placeholder="How did it go today?"
              value={checkInNotes}
              onChange={(e) => setCheckInNotes(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="checkin-photo">
              Proof Photo (optional — PNG, JPG, GIF up to 10 MB)
            </label>
            <input
              id="checkin-photo"
              type="file"
              accept="image/png,image/jpeg,image/gif"
              className="field__input"
              onChange={(e) => setProofPhoto(e.target.files?.[0] || null)}
            />
          </div>

          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => setCheckInHabit(null)}
              disabled={savingCheckIn}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingCheckIn}>
              Save Completion
            </Button>
          </div>
        </form>
      </Modal>

      {/* Proof Photo Lightbox */}
      <Modal
        isOpen={Boolean(photoPreview)}
        onClose={() => {
          if (photoPreview?.url) window.URL.revokeObjectURL(photoPreview.url);
          setPhotoPreview(null);
        }}
        title={photoPreview?.title || "Proof of Completion"}
      >
        {photoPreview?.url && (
          <img
            src={photoPreview.url}
            alt={photoPreview.title}
            style={{
              width: "100%",
              maxHeight: "65vh",
              objectFit: "contain",
              borderRadius: "12px",
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Habit"
        message={`Are you sure you want to delete "${deleteTarget?.name}" and its completion history?`}
      />
    </div>
  );
}
