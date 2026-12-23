import { ArrowLeftRight } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Badge from "../common/Badge";
import GlassCard from "../common/GlassCard";
import Skeleton from "../common/Skeleton";
import { analyticsService } from "../../services/analyticsService";
import { formatINR } from "../../utils/formatters";

const MODES = [
  { id: "day", label: "Day vs Day" },
  { id: "week", label: "Week vs Week" },
  { id: "month", label: "Month vs Month" },
  { id: "year", label: "Year vs Year" },
];

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

function toIsoMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function toIsoWeek(date) {
  const temp = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp - yearStart) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function getDefaultsForMode(mode) {
  const now = new Date();
  if (mode === "day") {
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    return { a: toIsoDate(now), b: toIsoDate(yesterday) };
  }
  if (mode === "week") {
    const lastWeek = new Date(now);
    lastWeek.setDate(now.getDate() - 7);
    return { a: toIsoWeek(now), b: toIsoWeek(lastWeek) };
  }
  if (mode === "year") {
    return { a: String(now.getFullYear()), b: String(now.getFullYear() - 1) };
  }
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { a: toIsoMonth(now), b: toIsoMonth(prevMonth) };
}

function formatCompactINR(value) {
  const num = Number(value || 0);
  if (Math.abs(num) >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (Math.abs(num) >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
  return `₹${num}`;
}

function CompareTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-tooltip">
      <div className="glass-tooltip__label">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="glass-tooltip__row">
          <span style={{ color: "var(--text-secondary)" }}>
            <span
              className="glass-tooltip__dot"
              style={{ background: entry.color }}
            />
            {entry.name}
          </span>
          <strong className="tabular-nums">{formatINR(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function renderDeltaBadge(diff, pct, invertGood = false) {
  if (diff === 0) return <Badge variant="neutral">No change</Badge>;
  const isPositive = diff > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  const sign = isPositive ? "+" : "−";
  const pctLabel = pct !== null && pct !== undefined ? ` (${sign}${Math.abs(pct)}%)` : "";
  return (
    <Badge variant={isGood ? "success" : "danger"}>
      {sign}
      {formatINR(Math.abs(diff), { decimals: 0 })}
      {pctLabel}
    </Badge>
  );
}

export default function PeriodComparisonCard({ accountId }) {
  const [mode, setMode] = useState("month");
  const initial = getDefaultsForMode("month");
  const [periodA, setPeriodA] = useState(initial.a);
  const [periodB, setPeriodB] = useState(initial.b);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 8 }, (_, idx) =>
    String(currentYear - idx)
  );

  const handleModeChange = (nextMode) => {
    const defaults = getDefaultsForMode(nextMode);
    setMode(nextMode);
    setPeriodA(defaults.a);
    setPeriodB(defaults.b);
    setLoading(true);
  };

  useEffect(() => {
    if (!accountId) return;
    let active = true;

    analyticsService
      .comparePeriods({
        account_id: accountId,
        mode,
        period_a: periodA,
        period_b: periodB,
      })
      .then((res) => {
        if (active) setResult(res);
      })
      .catch(() => {
        if (active) setResult(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accountId, mode, periodA, periodB]);

  const renderPicker = (value, onChange, label, id) => {
    if (mode === "year") {
      return (
        <div className="field">
          <label className="field__label" htmlFor={id}>
            {label}
          </label>
          <select
            id={id}
            className="select-input"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setLoading(true);
            }}
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      );
    }

    const inputType =
      mode === "day" ? "date" : mode === "week" ? "week" : "month";

    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          type={inputType}
          className="field__input"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setLoading(true);
          }}
        />
      </div>
    );
  };

  const a = result?.period_a;
  const b = result?.period_b;
  const deltas = result?.deltas;

  return (
    <GlassCard>
      <div className="section-header">
        <div>
          <h2 className="section-title">Period-to-Period Comparison</h2>
          <p className="section-subtitle">
            Compare any two days, weeks, months, or years side by side
          </p>
        </div>

        <div className="period-tabs" role="tablist" aria-label="Comparison mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`period-tab ${
                mode === m.id ? "period-tab--active" : ""
              }`}
              onClick={() => handleModeChange(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Period A vs Period B Selectors */}
      <div className="compare-pickers">
        {renderPicker(periodA, setPeriodA, "Period A (Primary)", "compare-a")}
        <div className="compare-vs" aria-hidden="true">
          <ArrowLeftRight size={16} />
        </div>
        {renderPicker(periodB, setPeriodB, "Period B (Baseline)", "compare-b")}
      </div>

      {loading ? (
        <div style={{ display: "grid", gap: "14px", marginTop: "16px" }}>
          <Skeleton height={84} radius="14px" />
          <Skeleton height={220} radius="14px" />
        </div>
      ) : result ? (
        <>
          <div className="compare-metrics">
            <div className="compare-tile">
              <div className="compare-tile__top">
                <span className="kpi-card__label">Income</span>
                {renderDeltaBadge(deltas.income_diff, deltas.income_pct, false)}
              </div>
              <div className="compare-tile__vals tabular-nums">
                <strong>{formatINR(a.income)}</strong>
                <span>vs {formatINR(b.income)}</span>
              </div>
            </div>

            <div className="compare-tile">
              <div className="compare-tile__top">
                <span className="kpi-card__label">Expenses</span>
                {renderDeltaBadge(
                  deltas.expense_diff,
                  deltas.expense_pct,
                  true
                )}
              </div>
              <div className="compare-tile__vals tabular-nums">
                <strong>{formatINR(a.expense)}</strong>
                <span>vs {formatINR(b.expense)}</span>
              </div>
            </div>

            <div className="compare-tile">
              <div className="compare-tile__top">
                <span className="kpi-card__label">Net Savings</span>
                {renderDeltaBadge(
                  deltas.savings_diff,
                  deltas.savings_pct,
                  false
                )}
              </div>
              <div className="compare-tile__vals tabular-nums">
                <strong>{formatINR(a.savings)}</strong>
                <span>vs {formatINR(b.savings)}</span>
              </div>
            </div>
          </div>

          <div style={{ width: "100%", height: "230px", marginTop: "16px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.chart_data} barGap={8}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--glass-border-subtle)"
                  vertical={false}
                />
                <XAxis
                  dataKey="metric"
                  tick={{ fill: "var(--text-muted)", fontSize: 12.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactINR}
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<CompareTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12.5px" }} />
                <Bar
                  dataKey="period_a"
                  name={a.label}
                  fill="#6366f1"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="period_b"
                  name={b.label}
                  fill="#94a3b8"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : null}
    </GlassCard>
  );
}
