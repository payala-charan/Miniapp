import {
  FileText,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import Skeleton from "../../components/common/Skeleton";
import { useToast } from "../../hooks/useToast";
import { NOTE_CATEGORIES, noteService } from "../../services/noteService";
import { formatDate } from "../../utils/formatters";
import "./Notes.css";

function NoteCard({ note, onTogglePin, onEdit, onDelete }) {
  return (
    <GlassCard
      interactive
      className={`note-card ${note.pinned ? "note-card--pinned" : ""}`}
    >
      <div className="note-card__top">
        <div style={{ display: "grid", gap: "6px", minWidth: 0 }}>
          <h3 className="note-card__title">{note.title}</h3>
          <div>
            <Badge variant={note.pinned ? "purple" : "neutral"}>
              {note.category}
            </Badge>
          </div>
        </div>

        <button
          type="button"
          className={`note-card__pin ${
            note.pinned ? "note-card__pin--active" : ""
          }`}
          onClick={() => onTogglePin(note)}
          title={note.pinned ? "Unpin note" : "Pin note"}
          aria-label={note.pinned ? "Unpin note" : "Pin note"}
        >
          {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
        </button>
      </div>

      <p className="note-card__content">{note.content}</p>

      <div className="note-card__footer">
        <span className="note-card__date">
          Updated {formatDate(note.updated_at)}
        </span>
        <div className="note-card__actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEdit(note)}
            aria-label={`Edit ${note.title}`}
          >
            <Pencil size={13} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(note)}
            aria-label={`Delete ${note.title}`}
          >
            <Trash2 size={14} color="var(--danger)" />
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}

export default function NotesPage() {
  const { toast } = useToast();

  const [searchParams] = useSearchParams();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(NOTE_CATEGORIES[0]);
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    noteService
      .list({
        search,
        category: categoryFilter,
        pinned: pinnedOnly ? "true" : "",
      })
      .then((res) => {
        if (active) setNotes(res.notes || []);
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
  }, [search, categoryFilter, pinnedOnly, toast]);

  const openCreateModal = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setCategory(NOTE_CATEGORIES[0]);
    setPinned(false);
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category || "General");
    setPinned(Boolean(note.pinned));
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        category,
        pinned,
      };

      if (editingNote) {
        const updated = await noteService.update(editingNote.id, payload);
        setNotes((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => Number(b.pinned) - Number(a.pinned))
        );
        toast.success("Note updated");
      } else {
        const created = await noteService.create(payload);
        setNotes((prev) =>
          [created, ...prev].sort((a, b) => Number(b.pinned) - Number(a.pinned))
        );
        toast.success("Note created");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note) => {
    try {
      const updated = await noteService.update(note.id, {
        pinned: !note.pinned,
      });
      setNotes((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
      toast.info(updated.pinned ? "Note pinned" : "Note unpinned");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await noteService.remove(deleteTarget.id);
      setNotes((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success("Note deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const pinnedNotes = notes.filter((n) => n.pinned);
  const regularNotes = notes.filter((n) => !n.pinned);

  return (
    <div className="notes-page">
      <div className="notes-header">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 800 }}>Personal Notes</h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "14px",
              marginTop: "4px",
            }}
          >
            Organize thoughts, pin important notes, and search instantly across categories.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus size={16} />
          New Note
        </Button>
      </div>

      {/* Search & Category Filter Bar */}
      <GlassCard padding="sm">
        <div className="notes-toolbar">
          <div style={{ flex: "1 1 260px", maxWidth: "420px" }}>
            <Input
              placeholder="Search notes by title, content, or category..."
              icon={<Search size={15} />}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLoading(true);
              }}
            />
          </div>

          <Button
            variant={pinnedOnly ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setPinnedOnly((p) => !p);
              setLoading(true);
            }}
          >
            <Pin size={14} />
            {pinnedOnly ? "Showing Pinned" : "Pinned Only"}
          </Button>
        </div>

        <div className="notes-categories" style={{ marginTop: "12px" }}>
          <button
            type="button"
            className={`account-pill ${
              categoryFilter === "" ? "account-pill--active" : ""
            }`}
            onClick={() => {
              setCategoryFilter("");
              setLoading(true);
            }}
          >
            All
          </button>
          {NOTE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`account-pill ${
                categoryFilter === cat ? "account-pill--active" : ""
              }`}
              onClick={() => {
                setCategoryFilter(cat);
                setLoading(true);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Notes Grid */}
      {loading ? (
        <div className="notes-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <GlassCard key={idx}>
              <Skeleton width="65%" height={20} />
              <div style={{ marginTop: "12px", display: "grid", gap: "8px" }}>
                <Skeleton height={13} />
                <Skeleton height={13} />
                <Skeleton width="80%" height={13} />
              </div>
            </GlassCard>
          ))}
        </div>
      ) : notes.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<FileText size={28} />}
            title="No notes found"
            description={
              search || categoryFilter || pinnedOnly
                ? "Try clearing your search or category filter."
                : "Capture your first personal note and pin important ones for quick access."
            }
            action={
              <Button size="sm" onClick={openCreateModal}>
                <Plus size={15} />
                Create First Note
              </Button>
            }
          />
        </GlassCard>
      ) : (
        <>
          {pinnedNotes.length > 0 && (
            <section>
              <div className="notes-section-label">
                <Pin size={13} />
                <span>Pinned ({pinnedNotes.length})</span>
              </div>
              <div className="notes-grid">
                {pinnedNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onTogglePin={handleTogglePin}
                    onEdit={openEditModal}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section>
              {pinnedNotes.length > 0 && (
                <div className="notes-section-label">
                  <span>All Notes ({regularNotes.length})</span>
                </div>
              )}
              <div className="notes-grid">
                {regularNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onTogglePin={handleTogglePin}
                    onEdit={openEditModal}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Create / Edit Note Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingNote ? "Edit Note" : "Create New Note"}
      >
        <form
          onSubmit={handleSave}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <Input
            label="Title"
            placeholder="e.g. Weekend Trip Checklist"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="field">
            <label className="field__label" htmlFor="note-category">
              Category
            </label>
            <select
              id="note-category"
              className="select-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {NOTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="note-content">
              Description / Content
            </label>
            <textarea
              id="note-content"
              className="textarea-input"
              style={{ minHeight: "140px" }}
              placeholder="Write your note details here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "14px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            <span>Pin this note to the top</span>
          </label>

          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingNote ? "Save Changes" : "Create Note"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Note"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
