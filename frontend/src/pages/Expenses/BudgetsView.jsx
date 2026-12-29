import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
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
import { EXPENSE_CATEGORIES } from "../../services/expenseService";
import { budgetService } from "../../services/planningService";
import { formatINR } from "../../utils/formatters";

const STATUS = {
  ok: { label: "On track", badge: "success" },
  warning: { label: "Almost used", badge: "warning" },
  over: { label: "Limit reached", badge: "danger" },
};

const rupees = (amount) => formatINR(amount, { decimals: 0 });

function BudgetBar({ percent, status }) {
  return (
    <div
      className="budget-bar"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${Math.round(percent)}% of budget used`}
    >
      <div
        className={`budget-bar__fill budget-bar__fill--${status}`}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  );
}

export default function BudgetsView({ accountId, canEdit }) {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [form, setForm] = useState(null); // { id?, category, monthly_limit }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useDataChanged(() => setReloadTick((t) => t + 1));

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    budgetService
      .list(accountId)
      .then((res) => active && setData(res))
      .catch((err) => active && toast.error(err.message));
    return () => {
      active = false;
    };
  }, [accountId, reloadTick, toast]);

  const budgets = data?.budgets || [];
  const unused = EXPENSE_CATEGORIES.filter(
    (category) => !budgets.some((budget) => budget.category === category)
  );

  const run = async (action, message, close) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      close();
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = (event) => {
    event.preventDefault();
    const payload = { category: form.category, monthly_limit: Number(form.monthly_limit) };
    run(
      () =>
        form.id
          ? budgetService.update(accountId, form.id, payload)
          : budgetService.create(accountId, payload),
      "Budget saved",
      () => setForm(null)
    );
  };

  const addButton = canEdit && unused.length > 0 && (
    <Button size="sm" onClick={() => setForm({ category: unused[0], monthly_limit: "" })}>
      <Plus size={15} />
      Add Budget
    </Button>
  );

  const totalPercent = data?.total_limit ? (data.total_spent / data.total_limit) * 100 : 0;
  const totalStatus = totalPercent >= 100 ? "over" : totalPercent >= 80 ? "warning" : "ok";

  return (
    <GlassCard>
      <div className="section-header">
        <div>
          <h2 className="section-title">Monthly Budgets</h2>
          <p className="section-subtitle">
            {data?.month || "This month"}. You get an alert at 80% and 100%.
          </p>
        </div>
        {budgets.length > 0 && addButton}
      </div>

      {!data ? (
        <div className="tx-table">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} height={92} radius="14px" />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={<Target size={26} />}
          title="No budgets yet"
          description="Set a monthly limit for a category like Groceries and watch it fill up as you spend."
          action={addButton}
        />
      ) : (
        <>
          <div className="budget-total">
            <div className="budget-card__row">
              <strong>{rupees(data.total_spent)} spent</strong>
              <span>of {rupees(data.total_limit)}</span>
            </div>
            <BudgetBar percent={totalPercent} status={totalStatus} />
          </div>

          <div className="budget-grid">
            {budgets.map((budget) => (
              <div key={budget.id} className="budget-card">
                <div className="budget-card__row">
                  <strong className="budget-card__title">{budget.category}</strong>
                  <Badge variant={STATUS[budget.status].badge}>{STATUS[budget.status].label}</Badge>
                </div>
                <BudgetBar percent={budget.percent} status={budget.status} />
                <div className="budget-card__row">
                  <span className="tabular-nums">
                    {rupees(budget.spent)} of {rupees(budget.monthly_limit)}
                  </span>
                  <strong className="tabular-nums">{Math.round(budget.percent)}%</strong>
                </div>
                <div className="budget-card__row">
                  <small>
                    {budget.remaining >= 0
                      ? `${rupees(budget.remaining)} left`
                      : `${rupees(-budget.remaining)} over the limit`}
                  </small>
                  {canEdit && (
                    <span className="tx-item__actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setForm({ ...budget, monthly_limit: String(budget.monthly_limit) })}
                        aria-label={`Edit ${budget.category} budget`}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(budget)}
                        aria-label={`Delete ${budget.category} budget`}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </Button>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal
        isOpen={Boolean(form)}
        onClose={() => !busy && setForm(null)}
        title={form?.id ? "Edit Budget" : "Add Budget"}
      >
        {form && (
          <form onSubmit={handleSave} className="stack-form">
            <div className="field">
              <label className="field__label" htmlFor="budget-category">
                Category
              </label>
              <select
                id="budget-category"
                className="select-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {(form.id ? [...new Set([form.category, ...unused])] : unused).map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Monthly limit (₹)"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="e.g. 8000"
              value={form.monthly_limit}
              onChange={(e) => setForm({ ...form, monthly_limit: e.target.value })}
              required
              autoFocus
            />
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setForm(null)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                Save Budget
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() =>
          run(
            () => budgetService.remove(accountId, deleteTarget.id),
            "Budget deleted",
            () => setDeleteTarget(null)
          )
        }
        loading={busy}
        title="Delete Budget"
        message={`Delete the ${deleteTarget?.category} budget? Your transactions stay as they are.`}
      />
    </GlassCard>
  );
}
