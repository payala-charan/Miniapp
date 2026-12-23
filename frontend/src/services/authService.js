import api from "./api";

export const authService = {
  async register({ name, email, password, passwordConfirmation }) {
    const { data } = await api.post("/auth/register", {
      user: {
        name,
        email,
        password,
        password_confirmation: passwordConfirmation,
        currency: "INR",
      },
    });
    return data;
  },

  async login({ email, password }) {
    const { data } = await api.post("/auth/login", {
      user: { email, password },
    });
    return data;
  },

  async me() {
    const { data } = await api.get("/auth/me");
    return data;
  },
};
