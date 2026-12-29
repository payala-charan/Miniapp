import api from "./api";

export const NOTE_CATEGORIES = [
  "Personal",
  "Work",
  "Ideas",
  "Finance",
  "Goals",
  "Learning",
  "Shopping",
  "General",
];

export const NOTE_COLORS = ["default", "red", "amber", "green", "blue", "purple"];

export const noteService = {
  async list(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value != null)
    );
    const { data } = await api.get("/notes", { params: cleanParams });
    return data;
  },

  async create(payload) {
    const { data } = await api.post("/notes", { note: payload });
    return data.note;
  },

  async update(id, payload) {
    const { data } = await api.patch(`/notes/${id}`, { note: payload });
    return data.note;
  },

  async remove(id) {
    const { data } = await api.delete(`/notes/${id}`);
    return data;
  },
};
