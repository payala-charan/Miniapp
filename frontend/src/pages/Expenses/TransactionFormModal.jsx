import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "../../services/expenseService";
import { toIsoDate } from "../../utils/formatters";
import "./Expenses.css";

export default function TransactionFormModal({
  isOpen,
  onClose,
  onSave,
  initialTransaction = null,
  initialValues = {},
  defaultType = "expense",
  accountName,
  submitting = false,
}) {
  const isEditing = Boolean(initialTransaction);
  const initialType = initialTransaction?.transaction_type || defaultType;

  const [transactionType, setTransactionType] = useState(initialType);
  const [title, setTitle] = useState(
    initialTransaction?.title || initialTransaction?.name || initialValues.title || ""
  );
  const [amount, setAmount] = useState(
    initialTransaction ? String(initialTransaction.amount) : initialValues.amount || ""
  );
  const [category, setCategory] = useState(
    initialTransaction?.category ||
      initialValues.category ||
      (initialType === "income"
        ? INCOME_CATEGORIES[0]
        : EXPENSE_CATEGORIES[0])
  );
  const [transactionDate, setTransactionDate] = useState(
    initialTransaction?.transaction_date || toIsoDate()
  );
  const [description, setDescription] = useState(
    initialTransaction?.description || ""
  );

  const categories =
    transactionType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType) => {
    setTransactionType(nextType);
    const nextList =
      nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextList.includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave({
      title: title.trim(),
      amount: Number(amount),
      transaction_type: transactionType,
      category,
      transaction_date: transactionDate,
      description: description.trim(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? "Edit Transaction"
          : transactionType === "income"
            ? "Add Income"
            : "Add Expense"
      }
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      >
        {accountName && (
          <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            Saving to <strong>{accountName}</strong>
          </p>
        )}

        <div className="type-toggle" role="group" aria-label="Transaction type">
          <button
            type="button"
            className={`type-toggle__btn ${
              transactionType === "expense" ? "type-toggle__btn--expense" : ""
            }`}
            onClick={() => handleTypeChange("expense")}
          >
            <ArrowUpRight size={16} />
            Expense
          </button>
          <button
            type="button"
            className={`type-toggle__btn ${
              transactionType === "income" ? "type-toggle__btn--income" : ""
            }`}
            onClick={() => handleTypeChange("income")}
          >
            <ArrowDownLeft size={16} />
            Income
          </button>
        </div>

        <Input
          label="Title"
          type="text"
          placeholder={
            transactionType === "income"
              ? "e.g. Monthly Salary"
              : "e.g. Supermarket Groceries"
          }
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
          }}
        >
          <Input
            label="Amount (₹)"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus={!isEditing && !initialValues.amount}
          />
          <Input
            label="Date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="tx-category">
            Category
          </label>
          <select
            id="tx-category"
            className="select-input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="tx-description">
            Description (optional)
          </label>
          <textarea
            id="tx-description"
            className="textarea-input"
            placeholder="Add notes, receipt reference, or details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? "Save Changes" : "Add Transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
