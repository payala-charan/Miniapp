import {
  FileText,
  ListChecks,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import Skeleton from "../../components/common/Skeleton";
import { useDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import { NOTE_CATEGORIES, noteService } from "../../services/noteService";
import { checklistProgress, toggleChecklistLine } from "../../utils/checklist";
import { formatDate } from "../../utils/formatters";
import Markdown from "./Markdown";
import NoteFormModal from "./NoteFormModal";
import "./Notes.css";

function NoteCard({ note, onOpen, onToggleItem, onTogglePin, onEdit, onDelete }) {
  const progress = checklistProgress(note.content);

  return (
    <GlassCard
      interactive
      className={`note-card note-card--${note.color} ${note.pinned ? "note-card--pinned" : ""}`}
    >
      <div className="note-card__top">
        <div style={{ display: "grid", gap: "6px", minWidth: 0 }}>
          <h3 className="note-card__title">
            <button type="button" onClick={() => onOpen(note)}>
              {note.title}
            </button>
          </h3>
          <div className="note-card__badges">
            <Badge variant={note.pinned ? "purple" : "neutral"}>
              {note.category}
            </Badge>
            {progress.total > 0 && (
              <Badge variant={progress.done === progress.total ? "success" : "info"}>
                <ListChecks size={12} /> {progress.done}/{progress.total}
              </Badge>
            )}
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

      <div
        className="note-card__content"
        onClick={(e) => {
          // Taps on checkboxes and links do their own thing
          if (!e.target.closest("label, a")) onOpen(note);
        }}
      >
        <Markdown content={note.content} onToggle={(line) => onToggleItem(note, line)} />
      </div>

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
  const [saving, setSaving] = useState(false);

  // Full-note reader
  const [readerId, setReaderId] = useState(null);
  const readerNote = notes.find((item) => item.id === readerId);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);
  useDataChanged(() => setReloadTick((t) => t + 1));

  // Checkbox saves run one after another, so quick taps cannot overwrite each other.
  const saveQueue = useRef(Promise.resolve());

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
  }, [search, categoryFilter, pinnedOnly, reloadTick, toast]);

  const openCreateModal = () => {
    setEditingNote(null);
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setReaderId(null);
    setEditingNote(note);
    setModalOpen(true);
  };

  const handleToggleItem = (note, line) => {
    const content = toggleChecklistLine(note.content, line);
    setNotes((prev) => prev.map((item) => (item.id === note.id ? { ...item, content } : item)));
    saveQueue.current = saveQueue.current
      .then(() => noteService.update(note.id, { content }))
      .catch((err) => {
        toast.error(err.message);
        setReloadTick((t) => t + 1);
      });
  };

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (editingNote) {
        await saveQueue.current;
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
          .map((item) => (item.id === updated.id ? { ...item, pinned: updated.pinned } : item))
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
                    onOpen={(item) => setReaderId(item.id)}
                    onToggleItem={handleToggleItem}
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
                    onOpen={(item) => setReaderId(item.id)}
                    onToggleItem={handleToggleItem}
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

      {/* Full note */}
      <Modal
        isOpen={Boolean(readerNote)}
        wide
        onClose={() => setReaderId(null)}
        title={readerNote?.title}
        footer={
          <Button onClick={() => openEditModal(readerNote)}>
            <Pencil size={15} />
            Edit Note
          </Button>
        }
      >
        {readerNote && (
          <Markdown
            content={readerNote.content}
            onToggle={(line) => handleToggleItem(readerNote, line)}
          />
        )}
      </Modal>

      {modalOpen && (
        <NoteFormModal
          note={editingNote}
          onClose={() => !saving && setModalOpen(false)}
          onSave={handleSave}
          saving={saving}
        />
      )}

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
