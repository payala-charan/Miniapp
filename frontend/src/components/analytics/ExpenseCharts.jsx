import { BarChart3, PieChart as PieIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import EmptyState from "../common/EmptyState";
import GlassCard from "../common/GlassCard";
import Skeleton from "../common/Skeleton";
import { analyticsService } from "../../services/analyticsService";
import { formatINR } from "../../utils/formatters";
import "./Analytics.css";

const PERIODS = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

const CATEGORY_COLORS = [
  "#6366f1",
  "#22d3ee",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#3b82f6",
  "#f97316",
];

function formatCompactINR(value) {
  const num = Number(value || 0);
  if (Math.abs(num) >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (Math.abs(num) >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
  return `₹${num}`;
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="glass-tooltip">
      {label && <div className="glass-tooltip__label">{label}</div>}
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="glass-tooltip__row">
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

export default function ExpenseCharts({
  accountId,
  compact = false,
  filters = {},
}) {
  const [period, setPeriod] = useState("monthly");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { category, start_date: startDate, end_date: endDate } = filters;

  useEffect(() => {
    if (!accountId) return;
    let active = true;

    analyticsService
      .getExpenseAnalytics({
        account_id: accountId,
        period,
        category,
        start_date: startDate,
        end_date: endDate,
      })
      .then((res) => {
        if (active) {
          setAnalytics(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accountId, period, category, startDate, endDate]);

  const series = analytics?.series || [];
  const categories = analytics?.category_distribution || [];
  const hasAnyData = (analytics?.totals?.transaction_count || 0) > 0;

  const periodSwitcher = (
    <div className="period-tabs" role="tablist" aria-label="Analytics period">
      {PERIODS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={period === p.id}
          className={`period-tab ${period === p.id ? "period-tab--active" : ""}`}
          onClick={() => {
            setPeriod(p.id);
            setLoading(true);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );

  // Compact mode: used inside DashboardPage's main Expense Dynamics card
  if (compact) {
    return (
      <GlassCard>
        <div className="section-header">
          <div>
            <h2 className="section-title">Expense & Income Dynamics</h2>
            <p className="section-subtitle">
              Live {period} comparison in INR from PostgreSQL
            </p>
          </div>
          {periodSwitcher}
        </div>

        {loading ? (
          <Skeleton height={270} radius="16px" />
        ) : error ? (
          <EmptyState title="Unable to load chart" description={error} />
        ) : !hasAnyData ? (
          <EmptyState
            icon={<BarChart3 size={24} />}
            title="No data for this period yet"
            description="Record income or expenses in Money Tracker to see live interactive charts."
          />
        ) : (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={4}>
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
                  tickFormatter={formatCompactINR}
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12.5px" }} />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="expense"
                  name="Expenses"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </GlassCard>
    );
  }

  // Full mode: used inside Money Tracker's Analytics tab
  return (
    <div className="analytics-stack">
      <GlassCard>
        <div className="section-header">
          <div>
            <h2 className="section-title">Income vs. Expense Comparison</h2>
            <p className="section-subtitle">
              Compare {period} inflows against outflows in INR
            </p>
          </div>
          {periodSwitcher}
        </div>

        {loading ? (
          <Skeleton height={300} radius="16px" />
        ) : error ? (
          <EmptyState title="Unable to load analytics" description={error} />
        ) : !hasAnyData ? (
          <EmptyState
            icon={<BarChart3 size={26} />}
            title="No transactions in this period"
            description="Add transactions or switch to a wider period (Monthly / Yearly) to view analytics."
          />
        ) : (
          <div className="chart-box chart-box--tall">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={6}>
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
                  tickFormatter={formatCompactINR}
                  tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12.5px" }} />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#10b981"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="expense"
                  name="Expenses"
                  fill="#ef4444"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </GlassCard>

      <div className="analytics-grid">
        {/* Savings Trend Area Chart */}
        <GlassCard>
          <div className="section-header">
            <div>
              <h2 className="section-title">Savings Trend</h2>
              <p className="section-subtitle">
                Net savings (Income − Expenses) per {period.replace(/ly$/, "")}
              </p>
            </div>
          </div>

          {loading ? (
            <Skeleton height={260} radius="16px" />
          ) : !hasAnyData ? (
            <EmptyState
              title="No savings trend yet"
              description="Savings trends appear once transactions are logged."
            />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="savingsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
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
                    tickFormatter={formatCompactINR}
                    tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="savings"
                    name="Net Savings"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fill="url(#savingsGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        {/* Category-wise Expense Distribution Donut */}
        <GlassCard>
          <div className="section-header">
            <div>
              <h2 className="section-title">Category Breakdown</h2>
              <p className="section-subtitle">Expense share by category</p>
            </div>
          </div>

          {loading ? (
            <Skeleton height={260} radius="16px" />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={<PieIcon size={24} />}
              title="No expense categories"
              description="Add expense entries to see how your spending is distributed."
            />
          ) : (
            <div className="category-layout">
              <div style={{ width: "100%", height: "210px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {categories.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="category-legend">
                {categories.map((item, idx) => (
                  <div key={item.category} className="category-legend__row">
                    <div className="category-legend__left">
                      <span
                        className="category-legend__dot"
                        style={{
                          background:
                            CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                        }}
                      />
                      <span className="category-legend__name">
                        {item.category}
                      </span>
                    </div>
                    <div className="category-legend__right tabular-nums">
                      <span>{formatINR(item.amount, { decimals: 0 })}</span>
                      <span className="category-legend__pct">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
