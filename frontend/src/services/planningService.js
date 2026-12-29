import api from "./api";

export const FREQUENCIES = [
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

export const recurringService = {
  async list(accountId) {
    const { data } = await api.get(`/accounts/${accountId}/recurring_transactions`);
    return data.recurring_transactions;
  },

  async create(accountId, payload) {
    const { data } = await api.post(`/accounts/${accountId}/recurring_transactions`, {
      recurring_transaction: payload,
    });
    return data.recurring_transaction;
  },

  async update(accountId, id, payload) {
    const { data } = await api.patch(
      `/accounts/${accountId}/recurring_transactions/${id}`,
      { recurring_transaction: payload }
    );
    return data.recurring_transaction;
  },

  async remove(accountId, id) {
    await api.delete(`/accounts/${accountId}/recurring_transactions/${id}`);
  },
};

export const budgetService = {
  async list(accountId) {
    const { data } = await api.get(`/accounts/${accountId}/budgets`);
    return data;
  },

  async create(accountId, payload) {
    const { data } = await api.post(`/accounts/${accountId}/budgets`, { budget: payload });
    return data.budget;
  },

  async update(accountId, id, payload) {
    const { data } = await api.patch(`/accounts/${accountId}/budgets/${id}`, {
      budget: payload,
    });
    return data.budget;
  },

  async remove(accountId, id) {
    await api.delete(`/accounts/${accountId}/budgets/${id}`);
  },
};

export async function fetchReminders(accountId) {
  const { data } = await api.get("/reminders", { params: { account_id: accountId } });
  return data;
}

export async function searchEverything(query) {
  const { data } = await api.get("/search", { params: { q: query } });
  return data;
}
