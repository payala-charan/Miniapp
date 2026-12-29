import api from "./api";

export const EXPENSE_CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Housing & Rent",
  "Transport",
  "Utilities",
  "Shopping",
  "Healthcare",
  "Entertainment",
  "Education",
  "Travel",
  "Subscriptions",
  "Investments",
  "General",
];

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Investments",
  "Rental",
  "Gift",
  "Refund",
  "Other Income",
];

export const ALL_CATEGORIES = [
  ...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]),
];

export const expenseService = {
  async list(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value != null)
    );
    const { data } = await api.get("/expenses", { params: cleanParams });
    return data;
  },

  async create(accountId, payload) {
    const { data } = await api.post("/expenses", {
      account_id: accountId,
      expense: payload,
    });
    return data;
  },

  async update(id, accountId, payload) {
    const { data } = await api.patch(`/expenses/${id}`, {
      account_id: accountId,
      expense: payload,
    });
    return data;
  },

  async remove(id, accountId) {
    const { data } = await api.delete(`/expenses/${id}`, {
      params: { account_id: accountId },
    });
    return data;
  },
};
