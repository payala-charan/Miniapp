import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  List,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ExpenseCharts from "../../components/analytics/ExpenseCharts";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import Skeleton from "../../components/common/Skeleton";
import { useAuth } from "../../hooks/useAuth";
import { emitDataChanged, useDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import { analyticsService } from "../../services/analyticsService";
import {
  ALL_CATEGORIES,
  expenseService,
} from "../../services/expenseService";
import { formatDate, formatINR } from "../../utils/formatters";
import { showTransactionAlerts } from "../../utils/transactionAlerts";
import BudgetsView from "./BudgetsView";
import RecurringView from "./RecurringView";
import SharedAccountsModal from "./SharedAccountsModal";
import ThresholdModal from "./ThresholdModal";
import TransactionFormModal from "./TransactionFormModal";
import "./Expenses.css";

const VIEWS = [
  { id: "transactions", label: "Transactions", icon: List },
  { id: "budgets", label: "Budgets", icon: Target },
  { id: "recurring", label: "Recurring", icon: Repeat },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export default function ExpensesPage() {
  const { accounts, activeAccountId, setActiveAccountId } = useAuth();
  const { toast } = useToast();

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({
    total_income: 0,
    total_expenses: 0,
    available_balance: 0,
    monthly_savings: 0,
    transaction_count: 0,
  });
  const [thresholdAlert, setThresholdAlert] = useState(null);
  const [accountMeta, setAccountMeta] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 20,
    total_count: 0,
    total_pages: 1,
  });

  const [searchParams, setSearchParams] = useSearchParams();
  // Filters
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  // UI / Modals
  const initialNewParam = searchParams.get("new");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(
    () => initialNewParam === "income" || initialNewParam === "expense"
  );
  const [defaultTxType, setDefaultTxType] = useState(() =>
    initialNewParam === "income" ? "income" : "expense"
  );
  const [editingTx, setEditingTx] = useState(null);
  const [savingTx, setSavingTx] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [thresholdOpen, setThresholdOpen] = useState(false);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const view = searchParams.get("view");
    return VIEWS.some((item) => item.id === view) ? view : "transactions";
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [exporting, setExporting] = useState("");

  const activeAccount =
    accounts.find((acc) => acc.id === activeAccountId) || accounts[0];
  const canEdit = (accountMeta?.role || activeAccount?.role || "owner") !== "viewer";

  const activeFilterCount = [typeFilter, categoryFilter, startDate, endDate].filter(Boolean).length;

  useDataChanged(() => setReloadTick((t) => t + 1));

  useEffect(() => {
    if (!activeAccountId) return;
    let active = true;

    expenseService
      .list({
        account_id: activeAccountId,
        search,
        transaction_type: typeFilter,
        category: categoryFilter,
        start_date: startDate,
        end_date: endDate,
        page,
        per_page: 15,
      })
      .then((res) => {
        if (!active) return;
        setExpenses(res.expenses || []);
        setSummary(res.summary);
        setThresholdAlert(res.threshold_alert);
        setAccountMeta(res.account);
        setPagination(res.pagination);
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
  }, [
    activeAccountId,
    search,
    typeFilter,
    categoryFilter,
    startDate,
    endDate,
    page,
    reloadTick,
    toast,
  ]);

  const handleExport = async (formatType) => {
    setExporting(formatType);
    try {
      const filename = await analyticsService.exportTransactions({
        formatType,
        account_id: activeAccountId,
        search,
        transaction_type: typeFilter,
        category: categoryFilter,
        start_date: startDate,
        end_date: endDate,
      });
      toast.success(`Exported ${filename}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting("");
    }
  };

  const openNewTransaction = (type = "expense") => {
    setEditingTx(null);
    setDefaultTxType(type);
    setFormOpen(true);
    if (searchParams.get("new")) {
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setTypeFilter("");
    setCategoryFilter("");
    setStartDate("");
    setEndDate("");
    setPage(1);
    setLoading(true);
  };

  const handleSaveTransaction = async (payload) => {
    setSavingTx(true);
    try {
      let res;
      if (editingTx) {
        res = await expenseService.update(editingTx.id, activeAccountId, payload);
        toast.success("Transaction updated");
      } else {
        res = await expenseService.create(activeAccountId, payload);
        toast.success("Transaction added");
      }

      if (res.summary) setSummary(res.summary);
      if (res.threshold_alert !== undefined) {
        setThresholdAlert(res.threshold_alert);
      }
      showTransactionAlerts(toast, res);

      setFormOpen(false);
      setEditingTx(null);
      setLoading(true);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingTx(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await expenseService.remove(deleteTarget.id, activeAccountId);
      if (res.summary) setSummary(res.summary);
      if (res.threshold_alert !== undefined) {
        setThresholdAlert(res.threshold_alert);
      }
      toast.success("Transaction deleted");
      setDeleteTarget(null);
      setLoading(true);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="money-page">
      {/* Header */}
      <div className="money-header">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 800 }}>
            Personal Money Tracker
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px", marginTop: "4px" }}>
            Track income, expenses, real-time INR balance, threshold alerts & shared accounts.
          </p>
        </div>

        <div className="money-header__actions">
          <Button
            variant="secondary"
            size="sm"
            loading={exporting === "csv"}
            onClick={() => handleExport("csv")}
          >
            <Download size={15} />
            CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={exporting === "excel"}
            onClick={() => handleExport("excel")}
          >
            <FileSpreadsheet size={15} />
            Excel
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSharingOpen(true)}
          >
            <Users size={15} />
            Shared Accounts
          </Button>
          {canEdit && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setThresholdOpen(true)}
            >
              <BellRing size={15} />
              Balance Alert
            </Button>
          )}
          {canEdit && (
            <Button size="sm" onClick={() => openNewTransaction("expense")}>
              <Plus size={16} />
              Add Transaction
            </Button>
          )}
        </div>
      </div>

      {/* Account Switcher */}
      <div className="account-bar">
        <div className="account-pills" role="tablist" aria-label="Financial accounts">
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              role="tab"
              aria-selected={acc.id === activeAccountId}
              className={`account-pill ${
                acc.id === activeAccountId ? "account-pill--active" : ""
              }`}
              onClick={() => {
                setActiveAccountId(acc.id);
                setPage(1);
                setLoading(true);
              }}
            >
              <Wallet size={14} />
              <span>{acc.name}</span>
              {acc.account_type === "shared" && (
                <Users size={13} aria-label="Shared account" />
              )}
            </button>
          ))}
        </div>

        <div className="account-bar__views">
          {!canEdit && (
            <Badge variant="warning">View-only access on this account</Badge>
          )}
          <div className="view-tabs" role="tablist" aria-label="Money tracker view">
            {VIEWS.map((view) => {
              const Icon = view.icon;
              return (
                <button
                  key={view.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === view.id}
                  className={`view-tab ${activeTab === view.id ? "view-tab--active" : ""}`}
                  onClick={() => setActiveTab(view.id)}
                >
                  <Icon size={14} />
                  {view.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Threshold Alert Banner */}
      {thresholdAlert?.triggered && (
        <div className="threshold-banner" role="alert">
          <div className="threshold-banner__left">
            <TriangleAlert size={18} />
            <span>{thresholdAlert.message}</span>
          </div>
          {canEdit && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setThresholdOpen(true)}
            >
              Adjust Threshold
            </Button>
          )}
        </div>
      )}

      {/* Balance Summary Cards */}
      <section className="kpi-grid" aria-label="Balance summary">
        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--blue">
              <Wallet size={20} />
            </div>
            <Badge variant={summary.available_balance >= 0 ? "info" : "danger"}>
              INR
            </Badge>
          </div>
          <div>
            <div className="kpi-card__label">Available Balance</div>
            <div className="kpi-card__value tabular-nums">
              {formatINR(summary.available_balance)}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--green">
              <TrendingUp size={20} />
            </div>
            <div className="kpi-card__top-right">
              <Badge variant="success">Income</Badge>
              {canEdit && (
                <button
                  type="button"
                  className="kpi-card__add-btn"
                  onClick={() => openNewTransaction("income")}
                  title="Add Income"
                  aria-label="Add Income"
                >
                  <Plus size={15} />
                </button>
              )}
            </div>
          </div>
          <div>
            <div className="kpi-card__label">Total Income</div>
            <div className="kpi-card__value tabular-nums">
              {formatINR(summary.total_income)}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--red">
              <TrendingDown size={20} />
            </div>
            <div className="kpi-card__top-right">
              <Badge variant="danger">Expenses</Badge>
              {canEdit && (
                <button
                  type="button"
                  className="kpi-card__add-btn"
                  onClick={() => openNewTransaction("expense")}
                  title="Add Expense"
                  aria-label="Add Expense"
                >
                  <Plus size={15} />
                </button>
              )}
            </div>
          </div>
          <div>
            <div className="kpi-card__label">Total Expenses</div>
            <div className="kpi-card__value tabular-nums">
              {formatINR(summary.total_expenses)}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="kpi-card">
          <div className="kpi-card__top">
            <div className="kpi-card__icon kpi-card__icon--purple">
              <PiggyBank size={20} />
            </div>
            <Badge variant="purple">This Month</Badge>
          </div>
          <div>
            <div className="kpi-card__label">Monthly Savings</div>
            <div className="kpi-card__value tabular-nums">
              {formatINR(summary.monthly_savings)}
            </div>
          </div>
        </GlassCard>
      </section>

      {/* Search & Filter Bar */}
      {(activeTab === "transactions" || activeTab === "analytics") && (
      <GlassCard padding="sm">
        <div className={`filter-grid ${filtersOpen ? "filter-grid--open" : ""}`}>
          <Input
            label="Search"
            placeholder="Title, description, category..."
            icon={<Search size={15} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />

          <Button
            variant="secondary"
            className="filter-toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={15} />
            {filtersOpen ? "Hide filters" : "Filters"}
            {activeFilterCount > 0 && ` (${activeFilterCount})`}
          </Button>

          <div className="field">
            <label className="field__label" htmlFor="filter-type">
              Type
            </label>
            <select
              id="filter-type"
              className="select-input"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
                setLoading(true);
              }}
            >
              <option value="">All Types</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="filter-category">
              Category
            </label>
            <select
              id="filter-category"
              className="select-input"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
                setLoading(true);
              }}
            >
              <option value="">All Categories</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="From Date"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />

          <Input
            label="To Date"
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />

          <Button
            variant="secondary"
            size="md"
            onClick={handleResetFilters}
            title="Reset filters"
          >
            <RotateCcw size={15} />
            Reset
          </Button>
        </div>
      </GlassCard>
      )}

      {/* Active view */}
      {activeTab === "budgets" ? (
        <BudgetsView key={activeAccountId} accountId={activeAccountId} canEdit={canEdit} />
      ) : activeTab === "recurring" ? (
        <RecurringView key={activeAccountId} accountId={activeAccountId} canEdit={canEdit} />
      ) : activeTab === "analytics" ? (
        <ExpenseCharts
          key={reloadTick}
          accountId={activeAccountId}
          filters={{
            category: categoryFilter,
            start_date: startDate,
            end_date: endDate,
          }}
        />
      ) : (
      <GlassCard>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "14px",
          }}
        >
          <h2 style={{ fontSize: "16px", fontWeight: 700 }}>
            Transactions ({pagination.total_count})
          </h2>
          {activeAccount && (
            <Badge variant="neutral">{activeAccount.name}</Badge>
          )}
        </div>

        {loading ? (
          <div className="tx-table">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} height={66} radius="14px" />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={<Wallet size={26} />}
            title="No matching transactions"
            description={
              search || typeFilter || categoryFilter || startDate || endDate
                ? "Try clearing your filters or search query."
                : "Add your first income or expense record to start tracking your INR balance."
            }
            action={
              canEdit ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingTx(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus size={15} />
                  Add Transaction
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="tx-table">
              {expenses.map((tx) => {
                const isIncome = tx.transaction_type === "income";
                return (
                  <div key={tx.id} className="tx-item">
                    <div className="tx-item__main">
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
                        <div className="tx-item__title">{tx.title}</div>
                        {tx.description && (
                          <div className="tx-item__desc">{tx.description}</div>
                        )}
                        <div className="tx-item__meta">
                          <Badge variant={isIncome ? "success" : "neutral"}>
                            {tx.category}
                          </Badge>
                          <span>{formatDate(tx.transaction_date)}</span>
                          {tx.recurring && (
                            <Badge variant="info">
                              <Repeat size={11} /> Auto
                            </Badge>
                          )}
                          {tx.created_by && <span>• by {tx.created_by}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="tx-item__right">
                      <div
                        className={`tx-row__amount tabular-nums ${
                          isIncome
                            ? "tx-row__amount--income"
                            : "tx-row__amount--expense"
                        }`}
                        style={{ fontSize: "15.5px" }}
                      >
                        {isIncome ? "+" : "−"}
                        {formatINR(tx.amount)}
                      </div>

                      {canEdit && (
                        <div className="tx-item__actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingTx(tx);
                              setFormOpen(true);
                            }}
                            aria-label={`Edit ${tx.title}`}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(tx)}
                            aria-label={`Delete ${tx.title}`}
                          >
                            <Trash2 size={14} color="var(--danger)" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {pagination.total_pages > 1 && (
              <div className="pagination">
                <span>
                  Page {pagination.page} of {pagination.total_pages} (
                  {pagination.total_count} total)
                </span>
                <div className="pagination__controls">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      setLoading(true);
                    }}
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.total_pages}
                    onClick={() => {
                      setPage((p) => p + 1);
                      setLoading(true);
                    }}
                  >
                    Next
                    <ChevronRight size={15} />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </GlassCard>
      )}

      {/* Modals */}
      {formOpen && (
        <TransactionFormModal
          key={`${editingTx?.id ?? "new"}-${defaultTxType}`}
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingTx(null);
          }}
          onSave={handleSaveTransaction}
          initialTransaction={editingTx}
          defaultType={defaultTxType}
          submitting={savingTx}
        />
      )}

      <ThresholdModal
        isOpen={thresholdOpen}
        onClose={() => setThresholdOpen(false)}
        accountId={activeAccountId}
        accountName={activeAccount?.name}
        onSaved={(alert) => {
          setThresholdAlert(alert);
          if (alert?.triggered && alert?.should_notify) {
            toast.warning(alert.message, 6000);
          }
        }}
      />

      <SharedAccountsModal
        isOpen={sharingOpen}
        onClose={() => setSharingOpen(false)}
        activeAccountId={activeAccountId}
        onAccountCreated={(newId) => {
          setActiveAccountId(newId);
          setPage(1);
          setLoading(true);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${deleteTarget?.title}" (${formatINR(
          deleteTarget?.amount
        )})?`}
      />
    </div>
  );
}
