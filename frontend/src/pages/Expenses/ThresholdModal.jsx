import { useEffect, useState } from "react";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import { useToast } from "../../hooks/useToast";
import { accountService } from "../../services/accountService";

export default function ThresholdModal({
  isOpen,
  onClose,
  accountId,
  accountName,
  onSaved,
}) {
  const { toast } = useToast();
  const [minimumBalance, setMinimumBalance] = useState("5000");
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !accountId) return;
    let active = true;
    accountService
      .getThreshold(accountId)
      .then((res) => {
        if (!active) return;
        if (res.balance_threshold) {
          setMinimumBalance(String(res.balance_threshold.minimum_balance));
          setIsActive(Boolean(res.balance_threshold.is_active));
        } else {
          setMinimumBalance("5000");
          setIsActive(true);
        }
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
  }, [isOpen, accountId, toast]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await accountService.saveThreshold(accountId, {
        minimum_balance: Number(minimumBalance),
        is_active: isActive,
      });
      toast.success("Balance threshold alert updated");
      onSaved?.(res.threshold_alert);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Balance Alert — ${accountName || "Account"}`}
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "16px" }}
      >
        <p style={{ fontSize: "13.5px", color: "var(--text-muted)" }}>
          Get notified once when your available balance reaches or drops below
          this minimum amount. Alerts automatically reset when your balance
          recovers above the threshold.
        </p>

        <Input
          label="Minimum Balance Threshold (₹)"
          type="number"
          min="0"
          step="0.01"
          value={minimumBalance}
          onChange={(e) => setMinimumBalance(e.target.value)}
          disabled={loading}
          required
        />

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "14px",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>Enable low-balance alert notifications</span>
        </label>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save Alert Rule
          </Button>
        </div>
      </form>
    </Modal>
  );
}
