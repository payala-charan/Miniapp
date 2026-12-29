import {
  ArrowDownLeft,
  ArrowUpRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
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
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../services/expenseService";
import { FREQUENCIES, recurringService } from "../../services/planningService";
import { formatDate, formatINR, toIsoDate } from "../../utils/formatters";

const PRESETS = [
  { label: "Salary", title: "Monthly Salary", transaction_type: "income", category: "Salary" },
  { label: "Rent", title: "House Rent", transaction_type: "expense", category: "Housing & Rent" },
  { label: "SIP", title: "SIP Investment", transaction_type: "expense", category: "Investments" },
  { label: "Subscription", title: "Subscription", transaction_type: "expense", category: "Subscriptions" },
];

function blankForm() {
  return {
    title: "",
    amount: "",
    transaction_type: "expense",
    category: EXPENSE_CATEGORIES[0],
    frequency: "monthly",
    start_date: toIsoDate(),
    end_date: "",
    description: "",
  };
}

export default function RecurringView({ accountId, canEdit }) {
  const { toast } = useToast();
  const [items, setItems] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [form, setForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useDataChanged(() => setReloadTick((t) => t + 1));

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    recurringService
      .list(accountId)
      .then((res) => active && setItems(res))
      .catch((err) => active && toast.error(err.message));
    return () => {
      active = false;
    };
  }, [accountId, reloadTick, toast]);

  const run = async (action, message, close) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      close?.();
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const update = (changes) => setForm((prev) => ({ ...prev, ...changes }));
  const categories = form?.transaction_type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (type) => {
    const list = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    update({
      transaction_type: type,
      category: list.includes(form.category) ? form.category : list[0],
    });
  };

  const handleSave = (event) => {
    event.preventDefault();
    const payload = {
      title: form.title.trim(),
      amount: Number(form.amount),
      transaction_type: form.transaction_type,
      category: form.category,
      frequency: form.frequency,
      start_date: form.start_date,
      end_date: form.end_date || null,
      description: form.description.trim(),
    };
    run(
      () =>
        form.id
          ? recurringService.update(accountId, form.id, payload)
          : recurringService.create(accountId, payload),
      form.id ? "Schedule updated" : "Schedule created",
      () => setForm(null)
    );
  };

  const addButton = canEdit && (
    <Button size="sm" onClick={() => setForm(blankForm())}>
      <Plus size={15} />
      Add Recurring
    </Button>
  );
  const original = form?.id && items?.find((item) => item.id === form.id);

  return (
    <GlassCard>
      <div className="section-header">
        <div>
          <h2 className="section-title">Recurring Transactions</h2>
          <p className="section-subtitle">
            Salary, rent, SIPs and subscriptions are logged for you on their due date.
          </p>
        </div>
        {items?.length > 0 && addButton}
      </div>

      {!items ? (
        <div className="tx-table">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} height={74} radius="14px" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Repeat size={26} />}
          title="Nothing recurring yet"
          description="Add your salary or rent once and it will be logged automatically every time it is due."
          action={addButton}
        />
      ) : (
        <div className="tx-table">
          {items.map((item) => {
            const isIncome = item.transaction_type === "income";
            const finished = !item.active && item.end_date && item.next_run_on > item.end_date;
            return (
              <div key={item.id} className={`tx-item ${item.active ? "" : "tx-item--paused"}`}>
                <div className="tx-item__main">
                  <div
                    className={`tx-row__icon ${
                      isIncome ? "kpi-card__icon--green" : "kpi-card__icon--red"
                    }`}
                  >
                    {isIncome ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="tx-item__title">{item.title}</div>
                    <div className="tx-item__meta">
                      <Badge variant={isIncome ? "success" : "neutral"}>{item.category}</Badge>
                      <span>{FREQUENCIES.find((f) => f.id === item.frequency)?.label}</span>
                      <span>
                        {item.active
                          ? `Next: ${formatDate(item.next_run_on)}`
                          : finished
                            ? "Finished"
                            : "Paused"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="tx-item__right">
                  <div
                    className={`tx-row__amount tabular-nums ${
                      isIncome ? "tx-row__amount--income" : "tx-row__amount--expense"
                    }`}
                  >
                    {isIncome ? "+" : "−"}
                    {formatINR(item.amount)}
                  </div>
                  {canEdit && (
                    <div className="tx-item__actions">
                      {!finished && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            run(
                              () => recurringService.update(accountId, item.id, { active: !item.active }),
                              item.active ? "Schedule paused" : "Schedule resumed"
                            )
                          }
                          aria-label={`${item.active ? "Pause" : "Resume"} ${item.title}`}
                          title={item.active ? "Pause" : "Resume"}
                        >
                          {item.active ? <Pause size={14} /> : <Play size={14} />}
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setForm({
                            ...item,
                            amount: String(item.amount),
                            end_date: item.end_date || "",
                            description: item.description || "",
                          })
                        }
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.title}`}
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
      )}

      <Modal
        isOpen={Boolean(form)}
        onClose={() => !busy && setForm(null)}
        title={form?.id ? "Edit Recurring Transaction" : "Add Recurring Transaction"}
      >
        {form && (
          <form onSubmit={handleSave} className="stack-form">
            {!form.id && (
              <div className="scroll-row" aria-label="Templates">
                {PRESETS.map(({ label, ...values }) => (
                  <button
                    key={label}
                    type="button"
                    className={`account-pill ${form.title === values.title ? "account-pill--active" : ""}`}
                    onClick={() => update(values)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="type-toggle" role="group" aria-label="Transaction type">
              <button
                type="button"
                className={`type-toggle__btn ${
                  form.transaction_type === "expense" ? "type-toggle__btn--expense" : ""
                }`}
                onClick={() => handleTypeChange("expense")}
              >
                <ArrowUpRight size={16} />
                Expense
              </button>
              <button
                type="button"
                className={`type-toggle__btn ${
                  form.transaction_type === "income" ? "type-toggle__btn--income" : ""
                }`}
                onClick={() => handleTypeChange("income")}
              >
                <ArrowDownLeft size={16} />
                Income
              </button>
            </div>

            <Input
              label="Title"
              id="recurring-title"
              placeholder="e.g. House Rent"
              maxLength={140}
              value={form.title}
              onChange={(e) => update({ title: e.target.value })}
              required
            />

            <div className="form-pair">
              <Input
                label="Amount (₹)"
                id="recurring-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => update({ amount: e.target.value })}
                required
              />
              <div className="field">
                <label className="field__label" htmlFor="recurring-frequency">
                  Repeats
                </label>
                <select
                  id="recurring-frequency"
                  className="select-input"
                  value={form.frequency}
                  onChange={(e) => update({ frequency: e.target.value })}
                >
                  {FREQUENCIES.map((frequency) => (
                    <option key={frequency.id} value={frequency.id}>
                      {frequency.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="recurring-category">
                Category
              </label>
              <select
                id="recurring-category"
                className="select-input"
                value={form.category}
                onChange={(e) => update({ category: e.target.value })}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-pair">
              <Input
                label="Starts on"
                id="recurring-start"
                type="date"
                min={original && original.start_date === form.start_date ? undefined : toIsoDate()}
                value={form.start_date}
                onChange={(e) => update({ start_date: e.target.value })}
                required
              />
              <Input
                label="Ends on (optional)"
                id="recurring-end"
                type="date"
                min={form.start_date}
                value={form.end_date}
                onChange={(e) => update({ end_date: e.target.value })}
              />
            </div>

            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setForm(null)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                {form.id ? "Save Changes" : "Create Schedule"}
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
            () => recurringService.remove(accountId, deleteTarget.id),
            "Schedule deleted",
            () => setDeleteTarget(null)
          )
        }
        loading={busy}
        title="Delete Recurring Transaction"
        message={`Stop logging "${deleteTarget?.title}"? Transactions already logged stay in your history.`}
      />
    </GlassCard>
  );
}
