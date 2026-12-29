import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  RotateCcw,
  Search,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import Skeleton from "../../components/common/Skeleton";
import { useToast } from "../../hooks/useToast";
import {
  ALLOWED_EXTENSIONS,
  DOCUMENT_CATEGORIES,
  documentService,
  formatFileSize,
  MAX_FILE_SIZE_BYTES,
} from "../../services/documentService";
import DocumentCard from "./DocumentCard";
import "./Documents.css";

export default function DocumentsPage() {
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 12,
    total_count: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [searchParams] = useSearchParams();
  // Filters
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  // Upload Modal
  const [uploadOpen, setUploadOpen] = useState(() => searchParams.has("new"));
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Edit / Rename Modal
  const [editingDoc, setEditingDoc] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [editDesc, setEditDesc] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Preview Lightbox & Delete Dialog
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    documentService
      .list({
        search,
        category: categoryFilter,
        file_type: fileTypeFilter,
        page,
        per_page: 12,
      })
      .then((res) => {
        if (!active) return;
        setDocuments(res.documents || []);
        setPagination(res.pagination);
      })
      .catch((err) => {
        if (active) toast.error(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, categoryFilter, fileTypeFilter, page, reloadTick, toast]);

  const validateAndSelectFile = (file) => {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      toast.error(
        `Unsupported file format (.${ext}). Allowed: ${ALLOWED_EXTENSIONS.join(", ").toUpperCase()}`
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error("File size exceeds the 15 MB limit.");
      return;
    }
    setSelectedFile(file);
    if (!uploadTitle) {
      setUploadTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const resetUploadForm = () => {
    setSelectedFile(null);
    setUploadTitle("");
    setUploadCategory(DOCUMENT_CATEGORIES[0]);
    setUploadDesc("");
    setUploadProgress(0);
    setUploadOpen(false);
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a file to upload.");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      await documentService.upload({
        file: selectedFile,
        title: uploadTitle.trim(),
        category: uploadCategory,
        description: uploadDesc.trim(),
        onProgress: setUploadProgress,
      });
      toast.success("Document uploaded successfully");
      resetUploadForm();
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEdit = (doc) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditCategory(doc.category || "General");
    setEditDesc(doc.description || "");
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editingDoc) return;
    setSavingEdit(true);
    try {
      const updated = await documentService.update(editingDoc.id, {
        title: editTitle.trim(),
        category: editCategory,
        description: editDesc.trim(),
      });
      setDocuments((prev) =>
        prev.map((d) => (d.id === updated.id ? updated : d))
      );
      toast.success("Document updated");
      setEditingDoc(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDownload = async (doc) => {
    try {
      await documentService.downloadFile(doc);
      toast.success(`Downloading ${doc.title}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentService.remove(deleteTarget.id);
      toast.success("Document deleted");
      setDeleteTarget(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setFileTypeFilter("");
    setPage(1);
    setLoading(true);
  };

  return (
    <div className="docs-page">
      <div className="docs-header">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 800 }}>Document Storage</h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "14px",
              marginTop: "4px",
            }}
          >
            Securely upload, preview, rename, categorize, and download your important files.
          </p>
        </div>

        <Button onClick={() => setUploadOpen(true)}>
          <UploadCloud size={16} />
          Upload Document
        </Button>
      </div>

      {/* Filters */}
      <GlassCard padding="sm">
        <div className="docs-filters">
          <Input
            label="Search Documents"
            placeholder="Search by title, category, or description..."
            icon={<Search size={15} />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />

          <div className="field">
            <label className="field__label" htmlFor="doc-filter-cat">
              Category
            </label>
            <select
              id="doc-filter-cat"
              className="select-input"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
                setLoading(true);
              }}
            >
              <option value="">All Categories</option>
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="doc-filter-type">
              File Type
            </label>
            <select
              id="doc-filter-type"
              className="select-input"
              value={fileTypeFilter}
              onChange={(e) => {
                setFileTypeFilter(e.target.value);
                setPage(1);
                setLoading(true);
              }}
            >
              <option value="">All Formats</option>
              <option value="images">Images (PNG, JPG, GIF)</option>
              <option value="pdf">PDF</option>
              <option value="docs">Word (DOC, DOCX)</option>
              <option value="spreadsheets">Spreadsheets (XLS, XLSX, CSV)</option>
            </select>
          </div>

          <Button variant="secondary" onClick={handleResetFilters}>
            <RotateCcw size={15} />
            Reset
          </Button>
        </div>
      </GlassCard>

      {/* Documents Grid */}
      {loading ? (
        <div className="docs-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <GlassCard key={idx}>
              <Skeleton height={130} radius="14px" />
              <div style={{ marginTop: "12px", display: "grid", gap: "8px" }}>
                <Skeleton width="75%" height={16} />
                <Skeleton width="50%" height={13} />
              </div>
            </GlassCard>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<FolderOpen size={28} />}
            title="No documents found"
            description={
              search || categoryFilter || fileTypeFilter
                ? "Try adjusting your search or filter criteria."
                : "Upload PDFs, Word docs, spreadsheets, or images (up to 15 MB) to keep them safely organized."
            }
            action={
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <UploadCloud size={15} />
                Upload First Document
              </Button>
            }
          />
        </GlassCard>
      ) : (
        <>
          <div className="docs-grid">
            {documents.map((doc) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                onPreview={(targetDoc, thumb) => {
                  setPreviewDoc(targetDoc);
                  setPreviewUrl(thumb);
                }}
                onDownload={handleDownload}
                onEdit={handleOpenEdit}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>

          {pagination.total_pages > 1 && (
            <GlassCard padding="sm">
              <div
                className="pagination"
                style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}
              >
                <span>
                  Page {pagination.page} of {pagination.total_pages} (
                  {pagination.total_count} files)
                </span>
                <div className="pagination__controls">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      setLoading(true);
                    }}
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.total_pages}
                    onClick={() => {
                      setPage((p) => p + 1);
                      setLoading(true);
                    }}
                  >
                    Next
                    <ChevronRight size={15} />
                  </Button>
                </div>
              </div>
            </GlassCard>
          )}
        </>
      )}

      {/* Upload Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => !uploading && resetUploadForm()}
        title="Upload Document"
      >
        <form
          onSubmit={handleUploadSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <div
            className={`dropzone ${dragActive ? "dropzone--active" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              validateAndSelectFile(e.dataTransfer.files?.[0]);
            }}
          >
            <UploadCloud size={28} color="var(--primary)" />
            <div style={{ fontWeight: 600, fontSize: "14px" }}>
              {selectedFile
                ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                : "Click to browse or drag & drop a file"}
            </div>
            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              PDF, DOC/DOCX, XLS/XLSX, CSV, PNG, JPG, GIF • Max 15 MB
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.gif"
              style={{ display: "none" }}
              onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
            />
          </div>

          <Input
            label="Document Title"
            placeholder="e.g. Rental Agreement 2026"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            required
          />

          <div className="field">
            <label className="field__label" htmlFor="upload-category">
              Category
            </label>
            <select
              id="upload-category"
              className="select-input"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
            >
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="upload-desc">
              Description (optional)
            </label>
            <textarea
              id="upload-desc"
              className="textarea-input"
              placeholder="Add any helpful notes about this document..."
              value={uploadDesc}
              onChange={(e) => setUploadDesc(e.target.value)}
            />
          </div>

          {uploading && (
            <div style={{ display: "grid", gap: "6px" }}>
              <div className="progress-bar">
                <div
                  className="progress-bar__fill"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                Uploading... {uploadProgress}%
              </span>
            </div>
          )}

          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={resetUploadForm}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={uploading} disabled={!selectedFile}>
              Upload File
            </Button>
          </div>
        </form>
      </Modal>

      {/* Rename / Edit Modal */}
      <Modal
        isOpen={Boolean(editingDoc)}
        onClose={() => setEditingDoc(null)}
        title="Rename & Organize Document"
      >
        <form
          onSubmit={handleSaveEdit}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <Input
            label="Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            required
          />

          <div className="field">
            <label className="field__label" htmlFor="edit-doc-category">
              Category
            </label>
            <select
              id="edit-doc-category"
              className="select-input"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
            >
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="edit-doc-desc">
              Description
            </label>
            <textarea
              id="edit-doc-desc"
              className="textarea-input"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => setEditingDoc(null)}
              disabled={savingEdit}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Image Preview Lightbox Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => {
          setPreviewDoc(null);
          setPreviewUrl(null);
        }}
        title={previewDoc?.title || "Image Preview"}
        footer={
          previewDoc && (
            <Button size="sm" onClick={() => handleDownload(previewDoc)}>
              Download Image
            </Button>
          )
        }
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={previewDoc?.title}
            style={{
              width: "100%",
              maxHeight: "65vh",
              objectFit: "contain",
              borderRadius: "12px",
            }}
          />
        ) : (
          <Skeleton height={240} radius="12px" />
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Document"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
