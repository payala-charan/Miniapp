import { Bold, Eye, Heading, Italic, List, ListChecks, Pencil, Quote } from "lucide-react";
import { useRef, useState } from "react";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import { NOTE_CATEGORIES, NOTE_COLORS } from "../../services/noteService";
import { toggleChecklistLine } from "../../utils/checklist";
import Markdown from "./Markdown";
import "../Expenses/Expenses.css";
import "./Notes.css";

const TOOLS = [
  { label: "Checklist", icon: ListChecks, prefix: "- [ ] " },
  { label: "Bullet list", icon: List, prefix: "- " },
  { label: "Heading", icon: Heading, prefix: "## " },
  { label: "Quote", icon: Quote, prefix: "> " },
  { label: "Bold", icon: Bold, wrap: "**" },
  { label: "Italic", icon: Italic, wrap: "*" },
];

// Create or edit a note. Render it only while open; `note` is set when editing.
export default function NoteFormModal({ note, initialValues = {}, onClose, onSave, saving }) {
  const textareaRef = useRef(null);
  const start = note || initialValues;
  const [title, setTitle] = useState(start.title || "");
  const [content, setContent] = useState(start.content || "");
  const [category, setCategory] = useState(start.category || NOTE_CATEGORIES[0]);
  const [color, setColor] = useState(start.color || "default");
  const [pinned, setPinned] = useState(Boolean(start.pinned));
  const [preview, setPreview] = useState(false);

  // setRangeText keeps the cursor where the user expects it.
  const replaceRange = (from, to, text, mode = "end") => {
    const area = textareaRef.current;
    area.setRangeText(text, from, to, mode);
    setContent(area.value);
  };

  const applyTool = ({ prefix, wrap }) => {
    const area = textareaRef.current;
    const { selectionStart, selectionEnd, value } = area;
    area.focus();
    if (wrap) {
      const chosen = value.slice(selectionStart, selectionEnd);
      replaceRange(selectionStart, selectionEnd, `${wrap}${chosen}${wrap}`);
      const caret = selectionStart + wrap.length;
      area.setSelectionRange(caret, caret + chosen.length);
      return;
    }
    const from = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const lines = value.slice(from, selectionEnd).split("\n");
    replaceRange(from, selectionEnd, lines.map((line) => prefix + line).join("\n"));
  };

  // Enter continues a list; Enter on an empty item ends it.
  const handleKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    const { selectionStart, selectionEnd, value } = event.currentTarget;
    if (selectionStart !== selectionEnd) return;

    const from = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const match = value
      .slice(from, selectionStart)
      .match(/^(\s*)([-*] \[[ xX]\] |[-*] |(\d+)\. )(.*)$/);
    if (!match) return;

    event.preventDefault();
    if (!match[4].trim()) {
      replaceRange(from, selectionStart, "");
      return;
    }
    let marker = match[2].replace(/\[[xX]\]/, "[ ]");
    if (match[3]) marker = `${Number(match[3]) + 1}. `;
    replaceRange(selectionStart, selectionStart, `\n${match[1]}${marker}`);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave({ title: title.trim(), content: content.trim(), category, color, pinned });
  };

  return (
    <Modal isOpen wide onClose={onClose} title={note ? "Edit Note" : "New Note"}>
      <form onSubmit={handleSubmit} className="stack-form">
        <Input
          label="Title"
          id="note-title"
          placeholder="e.g. Weekend Trip Checklist"
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          autoFocus={!title}
        />

        <div className="field">
          <div className="note-tools">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.label}
                  type="button"
                  className="note-tool"
                  disabled={preview}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTool(tool)}
                  aria-label={tool.label}
                  title={tool.label}
                >
                  <Icon size={17} />
                </button>
              );
            })}
            <button
              type="button"
              className={`note-tool note-tool--preview ${preview ? "note-tool--active" : ""}`}
              onClick={() => setPreview((prev) => !prev)}
              aria-pressed={preview}
            >
              {preview ? <Pencil size={15} /> : <Eye size={15} />}
              {preview ? "Edit" : "Preview"}
            </button>
          </div>

          {preview ? (
            <div className="note-preview">
              {content.trim() ? (
                <Markdown
                  content={content}
                  onToggle={(line) => setContent((prev) => toggleChecklistLine(prev, line))}
                />
              ) : (
                <p>Nothing to preview yet.</p>
              )}
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              className="textarea-input note-editor"
              aria-label="Note content"
              placeholder={"Write here, or tap the checklist button\n- [ ] Buy milk\n- [ ] Pay rent"}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              required
            />
          )}
        </div>

        <div className="form-pair">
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
              {[...new Set([category, ...NOTE_CATEGORIES])].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <span className="field__label">Colour</span>
            <div className="note-colors" role="group" aria-label="Note colour">
              {NOTE_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`note-color note-color--${option} ${
                    color === option ? "note-color--active" : ""
                  }`}
                  onClick={() => setColor(option)}
                  aria-label={option}
                  aria-pressed={color === option}
                />
              ))}
            </div>
          </div>
        </div>

        <label className="note-pin-option">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <span>Pin this note to the top</span>
        </label>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={!content.trim()}>
            {note ? "Save Changes" : "Create Note"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
