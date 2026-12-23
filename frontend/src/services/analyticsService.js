import api from "./api";

export const analyticsService = {
  async getExpenseAnalytics(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value != null)
    );
    const { data } = await api.get("/analytics/expenses", {
      params: cleanParams,
    });
    return data;
  },

  async comparePeriods(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value != null)
    );
    const { data } = await api.get("/analytics/compare", {
      params: cleanParams,
    });
    return data;
  },

  async exportTransactions({ formatType = "csv", ...filters }) {
    const cleanParams = Object.fromEntries(
      Object.entries({ ...filters, format_type: formatType }).filter(
        ([, value]) => value !== "" && value != null
      )
    );

    const response = await api.get("/expenses/export", {
      params: cleanParams,
      responseType: "blob",
    });

    const disposition = response.headers["content-disposition"] || "";
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const fallbackExt = formatType === "excel" ? "xls" : "csv";
    const filename = match?.[1] || `transactions.${fallbackExt}`;

    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);

    return filename;
  },
};
