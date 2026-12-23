import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Pencil,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import GlassCard from "../../components/common/GlassCard";
import {
  documentService,
  formatFileSize,
} from "../../services/documentService";
import { formatDate } from "../../utils/formatters";
import "./Documents.css";

function getFileVisual(ext = "") {
  const lower = ext.toLowerCase();
  if (lower === "pdf") {
    return { kind: "pdf", icon: <FileText size={28} /> };
  }
  if (["xls", "xlsx", "csv"].includes(lower)) {
    return { kind: "sheet", icon: <FileSpreadsheet size={28} /> };
  }
  if (["png", "jpg", "jpeg", "gif"].includes(lower)) {
    return { kind: "image", icon: <ImageIcon size={28} /> };
  }
  return { kind: "doc", icon: <FileText size={28} /> };
}

export default function DocumentCard({
  doc,
  onPreview,
  onDownload,
  onEdit,
  onDelete,
}) {
  const [thumbUrl, setThumbUrl] = useState(null);

  useEffect(() => {
    if (!doc.is_image) return;
    let active = true;
    let createdUrl = null;

    documentService
      .fetchPreviewBlobUrl(doc.id)
      .then((url) => {
        if (active) {
          createdUrl = url;
          setThumbUrl(url);
        } else {
          window.URL.revokeObjectURL(url);
        }
      })
      .catch(() => {
        // Fallback to image icon if thumbnail fetch fails
      });

    return () => {
      active = false;
      if (createdUrl) window.URL.revokeObjectURL(createdUrl);
    };
  }, [doc.id, doc.is_image]);

  const visual = getFileVisual(doc.extension);

  return (
    <GlassCard interactive className="doc-card">
      <div
        className={`doc-card__preview ${
          doc.is_image ? "doc-card__preview--clickable" : ""
        }`}
        onClick={() => doc.is_image && onPreview(doc, thumbUrl)}
      >
        {doc.is_image && thumbUrl ? (
          <img src={thumbUrl} alt={doc.title} className="doc-card__img" />
        ) : (
          <div className={`doc-card__icon-wrap doc-card__icon-wrap--${visual.kind}`}>
            {visual.icon}
          </div>
        )}
        <span className="doc-card__ext">{doc.extension || "file"}</span>
      </div>

      <div className="doc-card__body">
        <div className="doc-card__title" title={doc.title}>
          {doc.title}
        </div>

        <div className="doc-card__meta">
          <Badge variant="neutral">{doc.category}</Badge>
          <span>{formatFileSize(doc.byte_size)}</span>
        </div>

        <div className="doc-card__meta">
          <span>Uploaded {formatDate(doc.created_at)}</span>
        </div>

        <div className="doc-card__actions">
          {doc.is_image && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPreview(doc, thumbUrl)}
              title="Preview image"
              aria-label={`Preview ${doc.title}`}
            >
              <Eye size={15} />
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onDownload(doc)}
            title="Download"
            aria-label={`Download ${doc.title}`}
          >
            <Download size={14} />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEdit(doc)}
            title="Rename or recategorize"
            aria-label={`Edit ${doc.title}`}
          >
            <Pencil size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(doc)}
            title="Delete"
            aria-label={`Delete ${doc.title}`}
          >
            <Trash2 size={14} color="var(--danger)" />
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}
