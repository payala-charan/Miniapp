import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { emitDataChanged } from "../../hooks/useDataChanged";
import { useToast } from "../../hooks/useToast";
import TransactionFormModal from "../../pages/Expenses/TransactionFormModal";
import NoteFormModal from "../../pages/Notes/NoteFormModal";
import { expenseService } from "../../services/expenseService";
import { noteService } from "../../services/noteService";
import { showTransactionAlerts } from "../../utils/transactionAlerts";
import CommandPalette from "./CommandPalette";

// The floating + button, Ctrl/Cmd+K, and the forms they open from any page.
// `palette` is null, "actions" (from the + button) or "search".
export default function QuickActions({ palette, setPalette }) {
  const { accounts, activeAccountId } = useAuth();
  const { toast } = useToast();
  const [transaction, setTransaction] = useState(null);
  const [note, setNote] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((current) => (current ? null : "search"));
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [setPalette]);

  const saveTransaction = async (payload) => {
    setSaving(true);
    try {
      const res = await expenseService.create(activeAccountId, payload);
      toast.success(payload.transaction_type === "income" ? "Income added" : "Expense added");
      showTransactionAlerts(toast, res);
      setTransaction(null);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveNote = async (payload) => {
    setSaving(true);
    try {
      await noteService.create(payload);
      toast.success("Note created");
      setNote(null);
      emitDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="quick-fab"
        onClick={() => setPalette("actions")}
        aria-label="Quick add"
        title="Quick add (Ctrl/Cmd + K)"
      >
        <Plus size={26} />
      </button>

      {palette && (
        <CommandPalette
          focusSearch={palette === "search"}
          onClose={() => setPalette(null)}
          onAddTransaction={(values) => {
            setPalette(null);
            setTransaction(values);
          }}
          onAddNote={(values) => {
            setPalette(null);
            setNote(values);
          }}
        />
      )}

      {transaction && (
        <TransactionFormModal
          isOpen
          onClose={() => !saving && setTransaction(null)}
          onSave={saveTransaction}
          initialValues={transaction}
          defaultType={transaction.transaction_type}
          accountName={
            accounts.length > 1
              ? accounts.find((acc) => acc.id === activeAccountId)?.name
              : undefined
          }
          submitting={saving}
        />
      )}

      {note && (
        <NoteFormModal
          initialValues={note}
          onClose={() => !saving && setNote(null)}
          onSave={saveNote}
          saving={saving}
        />
      )}
    </>
  );
}
