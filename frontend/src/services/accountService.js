import api from "./api";

export const accountService = {
  async list() {
    const { data } = await api.get("/accounts");
    return data.accounts;
  },

  async create({ name, account_type = "shared" }) {
    const { data } = await api.post("/accounts", {
      account: { name, account_type },
    });
    return data.account;
  },

  async invite(accountId, { email, role = "editor" }) {
    const { data } = await api.post(`/accounts/${accountId}/invite`, {
      email,
      role,
    });
    return data;
  },

  async updateMemberRole(accountId, userId, role) {
    const { data } = await api.patch(
      `/accounts/${accountId}/members/${userId}`,
      { role }
    );
    return data.account;
  },

  async removeMember(accountId, userId) {
    const { data } = await api.delete(
      `/accounts/${accountId}/members/${userId}`
    );
    return data;
  },

  async getThreshold(accountId) {
    const { data } = await api.get(`/accounts/${accountId}/balance_threshold`);
    return data;
  },

  async saveThreshold(accountId, { minimum_balance, is_active }) {
    const { data } = await api.put(`/accounts/${accountId}/balance_threshold`, {
      balance_threshold: { minimum_balance, is_active },
    });
    return data;
  },
};
