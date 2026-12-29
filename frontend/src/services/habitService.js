import api from "./api";

export const WEEKDAYS = [
  { id: 0, short: "Sun", label: "Sunday" },
  { id: 1, short: "Mon", label: "Monday" },
  { id: 2, short: "Tue", label: "Tuesday" },
  { id: 3, short: "Wed", label: "Wednesday" },
  { id: 4, short: "Thu", label: "Thursday" },
  { id: 5, short: "Fri", label: "Friday" },
  { id: 6, short: "Sat", label: "Saturday" },
];

export const HABIT_COLORS = [
  "#6366f1",
  "#10b981",
  "#0ea5e9",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
];

export const habitService = {
  async list(date) {
    const params = date ? { date } : {};
    const { data } = await api.get("/habits", { params });
    return data;
  },

  async create(payload) {
    const { data } = await api.post("/habits", { habit: payload });
    return data.habit;
  },

  async update(id, payload) {
    const { data } = await api.patch(`/habits/${id}`, { habit: payload });
    return data.habit;
  },

  async remove(id) {
    const { data } = await api.delete(`/habits/${id}`);
    return data;
  },

  async complete(habitId, { completed_on, notes, proofPhoto }) {
    const formData = new FormData();
    if (completed_on) formData.append("completed_on", completed_on);
    if (notes !== undefined) formData.append("notes", notes);
    if (proofPhoto) formData.append("proof_photo", proofPhoto);

    const { data } = await api.post(`/habits/${habitId}/complete`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  async uncomplete(habitId, date) {
    const { data } = await api.delete(`/habits/${habitId}/uncomplete`, {
      params: { date },
    });
    return data;
  },

  async getAnalytics() {
    const { data } = await api.get("/habits/analytics");
    return data;
  },

  async getHeatmap(habitId) {
    const { data } = await api.get("/habits/heatmap", {
      params: habitId ? { habit_id: habitId } : {},
    });
    return data;
  },

  async fetchProofPhotoUrl(habitId, date) {
    const response = await api.get(`/habits/${habitId}/proof_photo`, {
      params: { date },
      responseType: "blob",
    });
    return window.URL.createObjectURL(response.data);
  },
};
