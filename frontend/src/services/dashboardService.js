import api from "./api";

export const dashboardService = {
  async getOverview(accountId) {
    const params = accountId ? { account_id: accountId } : {};
    const { data } = await api.get("/dashboard", { params });
    return data;
  },
};
