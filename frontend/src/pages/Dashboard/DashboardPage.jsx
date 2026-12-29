import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  PiggyBank,
  Plus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ExpenseCharts from "../../components/analytics/ExpenseCharts";
import MiniCalendar from "../../components/dashboard/MiniCalendar";
import PeriodComparisonCard from "../../components/dashboard/PeriodComparisonCard";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Skeleton from "../../components/common/Skeleton";
import { useAuth } from "../../hooks/useAuth";
import { useDataChanged } from "../../hooks/useDataChanged";
import { dashboardService } from "../../services/dashboardService";
import { expenseService } from "../../services/expenseService";
import {
  formatDate,
  formatINR,
  formatTodayLabel,
  getGreeting,
} from "../../utils/formatters";
import "./Dashboard.css";

export default function DashboardPage() {
  const { user, accounts, activeAccountId, setActiveAccountId } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null);
  const [dayTransactions, setDayTransactions] = useState([]);
  const [dayLoading, setDayLoading] = useState(false);

  const loadDashboard = useCallback(() => {
    setLoading(true);
    setError("");
    setRefreshTick((t) => t + 1);
  }, []);

  useDataChanged(() => setRefreshTick((t) => t + 1));

  useEffect(() => {
    let active = true;
    dashboardService
      .getOverview(activeAccountId)
      .then((response) => {
        if (active) setData(response);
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
  }, [activeAccountId, refreshTick]);

  useEffect(() => {
    if (!selectedCalendarDate || !activeAccountId) return;
    let active = true;

    expenseService
      .list({
        account_id: activeAccountId,
        start_date: selectedCalendarDate,
        end_date: selectedCalendarDate,
        per_page: 50,
      })
      .then((res) => {
        if (active) setDayTransactions(res.expenses || []);
      })
      .catch(() => {
        if (active) setDayTransactions([]);
      })
      .finally(() => {
        if (active) setDayLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCalendarDate, activeAccountId, refreshTick]);

  const handleSelectCalendarDate = (isoDate) => {
    setSelectedCalendarDate(isoDate);
    setDayLoading(true);
  };

  const finance = data?.financial_overview;
  const stats = data?.quick_stats;
  const recentTransactions = data?.recent_transactions || [];
  const thresholdAlert = data?.threshold_alert;

  return (
    <div className="dashboard">
      <div className="dashboard__header">
        <div>
          <h1 className="dashboard__title">
            {getGreeting()}, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <p className="dashboard__subtitle">
            Here is your live overview across finances, documents, notes, and habits.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {accounts.length > 1 && (
            <select
              className="select-input"
              style={{ width: "auto", padding: "8px 14px", borderRadius: "999px" }}
              value={activeAccountId || ""}
              onChange={(e) => {
                setLoading(true);
                setActiveAccountId(Number(e.target.value));
              }}
              aria-label="Select financial account"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.account_type})
                </option>
              ))}
            </select>
          )}
          <div className="dashboard__date-pill">
            <Calendar size={15} />
            <span>{formatTodayLabel()}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={loadDashboard}
            disabled={loading}
            aria-label="Refresh dashboard"
          >
            <RefreshCw size={14} />
            Refresh
          </Button>
        </div>
      </div>

      {thresholdAlert?.triggered && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            padding: "13px 18px",
            borderRadius: "16px",
            background: "var(--warning-bg)",
            border: "1px solid rgba(245, 158, 11, 0.35)",
            color: "var(--warning-text)",
            fontSize: "13.5px",
            fontWeight: 600,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <TriangleAlert size={18} />
            <span>{thresholdAlert.message}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/expenses")}
          >
            Open Money Tracker
          </Button>
        </div>
      )}

      {error && (
        <GlassCard variant="strong">
          <EmptyState
            title="Could not load dashboard data"
            description={error}
            action={
              <Button size="sm" onClick={loadDashboard}>
                Try Again
              </Button>
            }
          />
        </GlassCard>
      )}

      {/* Financial Overview KPIs */}
      <section aria-label="Financial overview" className="kpi-grid">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <GlassCard key={index} className="kpi-card">
              <Skeleton width="42px" height={42} radius="14px" />
              <Skeleton width="55%" height={14} />
              <Skeleton width="80%" height={28} />
              <Skeleton width="100%" height={12} />
            </GlassCard>
          ))
        ) : (
          <>
            <GlassCard interactive className="kpi-card">
              <div className="kpi-card__top">
                <div className="kpi-card__icon kpi-card__icon--blue">
                  <Wallet size={20} />
                </div>
                <Badge variant={finance?.available_balance >= 0 ? "info" : "danger"}>
                  {finance?.currency || "INR"}
                </Badge>
              </div>
              <div>
                <div className="kpi-card__label">Available Balance</div>
                <div className="kpi-card__value tabular-nums">
                  {formatINR(finance?.available_balance)}
                </div>
              </div>
              <div className="kpi-card__footer">
                <span>Income − Expenses</span>
                <span>Live</span>
              </div>
            </GlassCard>

            <GlassCard interactive className="kpi-card">
              <div className="kpi-card__top">
                <div className="kpi-card__icon kpi-card__icon--green">
                  <TrendingUp size={20} />
                </div>
                <div className="kpi-card__top-right">
                  <Badge variant="success">Income</Badge>
                  <button
                    type="button"
                    className="kpi-card__add-btn"
                    onClick={() => navigate("/expenses?new=income")}
                    title="Add Income"
                    aria-label="Add Income"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
              <div>
                <div className="kpi-card__label">Total Income</div>
                <div className="kpi-card__value tabular-nums">
                  {formatINR(finance?.total_income)}
                </div>
              </div>
              <div className="kpi-card__footer">
                <span>All recorded inflows</span>
                <span>INR</span>
              </div>
            </GlassCard>

            <GlassCard interactive className="kpi-card">
              <div className="kpi-card__top">
                <div className="kpi-card__icon kpi-card__icon--red">
                  <TrendingDown size={20} />
                </div>
                <div className="kpi-card__top-right">
                  <Badge variant="danger">
                    {finance?.transaction_count ?? 0} entries
                  </Badge>
                  <button
                    type="button"
                    className="kpi-card__add-btn"
                    onClick={() => navigate("/expenses?new=expense")}
                    title="Add Expense"
                    aria-label="Add Expense"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
              <div>
                <div className="kpi-card__label">Total Expenses</div>
                <div className="kpi-card__value tabular-nums">
                  {formatINR(finance?.total_expenses)}
                </div>
              </div>
              <div className="kpi-card__footer">
                <span>Synced with PostgreSQL</span>
                <span>INR</span>
              </div>
            </GlassCard>

            <GlassCard interactive className="kpi-card">
              <div className="kpi-card__top">
                <div className="kpi-card__icon kpi-card__icon--purple">
                  <PiggyBank size={20} />
                </div>
                <Badge variant="purple">Savings</Badge>
              </div>
              <div>
                <div className="kpi-card__label">Monthly Savings</div>
                <div className="kpi-card__value tabular-nums">
                  {formatINR(finance?.monthly_savings)}
                </div>
              </div>
              <div className="kpi-card__footer">
                <span>Net period balance</span>
                <span>Current</span>
              </div>
            </GlassCard>
          </>
        )}
      </section>

      {/* Quick Statistics across Modules */}
      <section aria-label="Quick statistics" className="quick-stats-grid">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <GlassCard key={index} padding="sm">
              <Skeleton width="75%" height={20} />
            </GlassCard>
          ))
        ) : (
          <>
            <GlassCard
              interactive
              padding="sm"
              className="quick-stat"
              onClick={() => navigate("/documents")}
            >
              <div className="kpi-card__icon kpi-card__icon--blue">
                <FolderOpen size={19} />
              </div>
              <div>
                <div className="quick-stat__value tabular-nums">
                  {stats?.total_documents ?? 0}
                </div>
                <div className="quick-stat__label">Uploaded Documents</div>
              </div>
            </GlassCard>

            <GlassCard
              interactive
              padding="sm"
              className="quick-stat"
              onClick={() => navigate("/notes")}
            >
              <div className="kpi-card__icon kpi-card__icon--purple">
                <FileText size={19} />
              </div>
              <div>
                <div className="quick-stat__value tabular-nums">
                  {stats?.total_notes ?? 0}
                </div>
                <div className="quick-stat__label">Personal Notes</div>
              </div>
            </GlassCard>

            <GlassCard
              interactive
              padding="sm"
              className="quick-stat"
              onClick={() => navigate("/habits")}
            >
              <div className="kpi-card__icon kpi-card__icon--green">
                <CheckCircle2 size={19} />
              </div>
              <div>
                <div className="quick-stat__value tabular-nums">
                  {stats?.completed_habits_today ?? 0}
                </div>
                <div className="quick-stat__label">Completed Habits</div>
              </div>
            </GlassCard>

            <GlassCard
              interactive
              padding="sm"
              className="quick-stat"
              onClick={() => navigate("/habits")}
            >
              <div className="kpi-card__icon kpi-card__icon--amber">
                <Clock size={19} />
              </div>
              <div>
                <div className="quick-stat__value tabular-nums">
                  {stats?.pending_habits_today ?? 0}
                </div>
                <div className="quick-stat__label">Pending Habits</div>
              </div>
            </GlassCard>
          </>
        )}
      </section>

      {/* Main Split: Left (Analytics + Recent Transactions) | Right (Interactive Calendar) */}
      <section className="dashboard__main-grid">
        <div className="dashboard__left-col">
          <ExpenseCharts key={`charts-${refreshTick}`} accountId={activeAccountId} compact />
          <PeriodComparisonCard key={`compare-${refreshTick}`} accountId={activeAccountId} />

          <GlassCard>
            <div className="section-header">
              <div>
                <h2 className="section-title">
                  {selectedCalendarDate
                    ? `Transactions on ${formatDate(selectedCalendarDate)}`
                    : "Recent Transactions"}
                </h2>
                <p className="section-subtitle">
                  {selectedCalendarDate
                    ? "Filtered by selected calendar date"
                    : "Latest activity from PostgreSQL"}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {selectedCalendarDate && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedCalendarDate(null)}
                  >
                    Show Recent
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/expenses")}
                >
                  View all
                </Button>
              </div>
            </div>

            {(selectedCalendarDate ? dayLoading : loading) ? (
              <div className="tx-list">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} height={58} radius="14px" />
                ))}
              </div>
            ) : (selectedCalendarDate ? dayTransactions : recentTransactions)
                .length === 0 ? (
              <EmptyState
                icon={<Wallet size={24} />}
                title={
                  selectedCalendarDate
                    ? `No transactions on ${formatDate(selectedCalendarDate)}`
                    : "No transactions yet"
                }
                description={
                  selectedCalendarDate
                    ? "Pick another day on the calendar or add a new transaction."
                    : "Add your first expense or income entry to see live updates here."
                }
                action={
                  <Button size="sm" onClick={() => navigate("/expenses")}>
                    Add Transaction
                  </Button>
                }
              />
            ) : (
              <div className="tx-list">
                {(selectedCalendarDate
                  ? dayTransactions
                  : recentTransactions
                ).map((tx) => {
                  const isIncome = tx.transaction_type === "income";
                  return (
                    <div key={tx.id} className="tx-row">
                      <div className="tx-row__left">
                        <div
                          className={`tx-row__icon ${
                            isIncome
                              ? "kpi-card__icon--green"
                              : "kpi-card__icon--red"
                          }`}
                        >
                          {isIncome ? (
                            <ArrowDownLeft size={18} />
                          ) : (
                            <ArrowUpRight size={18} />
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="tx-row__title">{tx.title}</div>
                          <div className="tx-row__meta">
                            {tx.category || "General"}
                            {tx.transaction_date
                              ? ` • ${formatDate(tx.transaction_date)}`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`tx-row__amount tabular-nums ${
                          isIncome
                            ? "tx-row__amount--income"
                            : "tx-row__amount--expense"
                        }`}
                      >
                        {isIncome ? "+" : "−"}
                        {formatINR(tx.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>

        <div className="dashboard__right-col">
          <MiniCalendar
            selectedDate={selectedCalendarDate}
            onSelectDate={handleSelectCalendarDate}
            highlightedDates={recentTransactions
              .map((tx) => tx.transaction_date)
              .filter(Boolean)}
          />
        </div>
      </section>
    </div>
  );
}
