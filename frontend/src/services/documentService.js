import api from "./api";

export const DOCUMENT_CATEGORIES = [
  "Personal",
  "Finance",
  "Tax & Legal",
  "ID & Certificates",
  "Medical",
  "Work",
  "Receipts",
  "Education",
  "General",
];

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "gif",
];

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function formatFileSize(bytes = 0) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export const documentService = {
  async list(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value != null)
    );
    const { data } = await api.get("/documents", { params: cleanParams });
    return data;
  },

  async upload({ file, title, category, description, onProgress }) {
    const formData = new FormData();
    formData.append("file", file);
    if (title) formData.append("title", title);
    if (category) formData.append("category", category);
    if (description) formData.append("description", description);

    const { data } = await api.post("/documents", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percent);
        }
      },
    });
    return data.document;
  },

  async update(id, payload) {
    const { data } = await api.patch(`/documents/${id}`, {
      document: payload,
    });
    return data.document;
  },

  async remove(id) {
    const { data } = await api.delete(`/documents/${id}`);
    return data;
  },

  async downloadFile(doc) {
    const response = await api.get(`/documents/${doc.id}/download`, {
      responseType: "blob",
    });

    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    const ext = doc.extension ? `.${doc.extension}` : "";
    const filename = doc.title?.toLowerCase().endsWith(ext)
      ? doc.title
      : `${doc.title || "document"}${ext}`;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  async fetchPreviewBlobUrl(docId) {
    const response = await api.get(`/documents/${docId}/download`, {
      params: { inline: "true" },
      responseType: "blob",
    });
    return window.URL.createObjectURL(response.data);
  },
};
