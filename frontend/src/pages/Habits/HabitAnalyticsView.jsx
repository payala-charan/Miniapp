import { Award, Camera, CheckCircle2, Flame, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Modal from "../../components/common/Modal";
import Skeleton from "../../components/common/Skeleton";
import { useToast } from "../../hooks/useToast";
import { habitService } from "../../services/habitService";
import { formatDate } from "../../utils/formatters";
import HabitHeatmap from "./HabitHeatmap";

function HabitTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  return (
    <div className="glass-tooltip">
      <div className="glass-tooltip__label">{label}</div>
      <div className="glass-tooltip__row">
        <span>Completion</span>
        <strong>{item?.percentage ?? 0}%</strong>
      </div>
      <div className="glass-tooltip__row">
        <span>Done / Scheduled</span>
        <strong>
          {item?.completed ?? 0} / {item?.scheduled ?? 0}
        </strong>
      </div>
    </div>
  );
}

export default function HabitAnalyticsView() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [photoModal, setPhotoModal] = useState(null);

  useEffect(() => {
    let active = true;
    habitService
      .getAnalytics()
      .then((res) => {
        if (active) setAnalytics(res);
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
  }, [toast]);

  const handleOpenProofPhoto = async (entry) => {
    try {
      const url = await habitService.fetchProofPhotoUrl(
        entry.habit_id,
        entry.completed_on
      );
      setPhotoModal({ title: `${entry.habit_name} (${formatDate(entry.completed_on)})`, url });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const closePhotoModal = () => {
    if (photoModal?.url) window.URL.revokeObjectURL(photoModal.url);
    setPhotoModal(null);
  };

  if (loading) {
    return (
      <div style={{ display: "grid", gap: "16px" }}>
        <div className="kpi-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <GlassCard key={i}>
              <Skeleton height={88} radius="14px" />
            </GlassCard>
          ))}
        </div>
        <GlassCard>
          <Skeleton height={260} radius="16px" />
        </GlassCard>
      </div>
    );
  }

  if (!analytics || analytics.total_habits === 0) {
    return (
      <GlassCard>
        <EmptyState
          icon={<TrendingUp size={26} />}
          title="No habit analytics yet"
          description="Create your first habit and log daily completions to unlock streaks and consistency charts."
        />
      </GlassCard>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <section className="kpi-grid">
        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--green">
              <CheckCircle2 size={20} />
            </div>
            <Badge variant="success">Today</Badge>
          </div>
          <div>
            <div className="kpi-card__label">Daily Completion</div>
            <div className="kpi-card__value tabular-nums">
              {analytics.daily_percentage}%
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--blue">
              <TrendingUp size={20} />
            </div>
            <Badge variant="info">30 Days</Badge>
          </div>
          <div>
            <div className="kpi-card__label">Overall Consistency</div>
            <div className="kpi-card__value tabular-nums">
              {analytics.overall_consistency}%
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--amber">
              <Flame size={20} />
            </div>
            <Badge variant="warning">Active</Badge>
          </div>
          <div>
            <div className="kpi-card__label">Top Current Streak</div>
            <div className="kpi-card__value tabular-nums">
              {analytics.top_current_streak} days
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--purple">
              <Award size={20} />
            </div>
            <Badge variant="purple">All-time</Badge>
          </div>
          <div>
            <div className="kpi-card__label">Best Streak</div>
            <div className="kpi-card__value tabular-nums">
              {analytics.best_streak} days
            </div>
          </div>
        </GlassCard>
      </section>

      <HabitHeatmap />

      <div className="analytics-grid">
        <GlassCard>
          <div className="section-header">
            <div>
              <h2 className="section-title">Weekly Completion (%)</h2>
              <p className="section-subtitle">Last 7 days completion rate</p>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weekly_stats}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--glass-border-subtle)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip content={<HabitTooltip />} />
                <Bar
                  dataKey="percentage"
                  fill="#6366f1"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="section-header">
            <div>
              <h2 className="section-title">Monthly Progress</h2>
              <p className="section-subtitle">Rolling 4-week consistency trend</p>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthly_progress}>
                <defs>
                  <linearGradient id="habitArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--glass-border-subtle)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip content={<HabitTooltip />} />
                <Area
                  type="monotone"
                  dataKey="percentage"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#habitArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Recent Completion History */}
      <GlassCard>
        <h2 className="section-title" style={{ marginBottom: "14px" }}>
          Recent Completion History
        </h2>
        {analytics.recent_history.length === 0 ? (
          <EmptyState
            title="No completions logged yet"
            description="Complete a habit from the Routines tab to start building history."
          />
        ) : (
          <div className="habit-list">
            {analytics.recent_history.map((entry) => (
              <div key={entry.id} className="tx-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: "14px" }}>
                    {entry.habit_name}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                    Completed on {formatDate(entry.completed_on)}
                    {entry.notes ? ` — "${entry.notes}"` : ""}
                  </div>
                </div>
                {entry.has_proof_photo && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenProofPhoto(entry)}
                  >
                    <Camera size={14} />
                    Proof Photo
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <Modal
        isOpen={Boolean(photoModal)}
        onClose={closePhotoModal}
        title={photoModal?.title || "Proof of Completion"}
      >
        {photoModal?.url && (
          <img
            src={photoModal.url}
            alt={photoModal.title}
            style={{
              width: "100%",
              maxHeight: "65vh",
              objectFit: "contain",
              borderRadius: "12px",
            }}
          />
        )}
      </Modal>
    </div>
  );
}
