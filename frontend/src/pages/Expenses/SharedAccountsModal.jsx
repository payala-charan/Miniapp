import { Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { accountService } from "../../services/accountService";
import "./Expenses.css";

export default function SharedAccountsModal({
  isOpen,
  onClose,
  activeAccountId,
  onAccountCreated,
}) {
  const { user, refreshAccounts } = useAuth();
  const { toast } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("editor");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    accountService
      .list()
      .then((list) => {
        if (active) setAccounts(list);
      })
      .catch((err) => {
        if (active) toast.error(err.message);
      });
    return () => {
      active = false;
    };
  }, [isOpen, toast]);

  const currentAccount =
    accounts.find((acc) => acc.id === activeAccountId) || accounts[0];
  const isOwner = currentAccount?.role === "owner";

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await accountService.create({
        name: newName.trim(),
        account_type: "shared",
      });
      setNewName("");
      const updated = await refreshAccounts();
      setAccounts(updated);
      toast.success(`Shared account "${created.name}" created`);
      onAccountCreated?.(created.id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (event) => {
    event.preventDefault();
    if (!currentAccount || !inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await accountService.invite(currentAccount.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail("");
      const updated = await refreshAccounts();
      setAccounts(updated);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    if (!currentAccount) return;
    try {
      await accountService.updateMemberRole(currentAccount.id, userId, nextRole);
      const updated = await refreshAccounts();
      setAccounts(updated);
      toast.success("Member role updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!currentAccount) return;
    try {
      await accountService.removeMember(currentAccount.id, userId);
      const updated = await refreshAccounts();
      setAccounts(updated);
      toast.success("Member removed");
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Shared Accounts & Access">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {/* Create a new shared account */}
        <form
          onSubmit={handleCreateAccount}
          style={{ display: "flex", flexDirection: "column", gap: "10px" }}
        >
          <h4 style={{ fontSize: "14px", fontWeight: 700 }}>
            Create New Shared Account
          </h4>
          <div style={{ display: "flex", gap: "8px" }}>
            <div style={{ flex: 1 }}>
              <Input
                placeholder="e.g. Family Budget, Trip Fund"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>
            <Button type="submit" loading={creating}>
              <Users size={15} />
              Create
            </Button>
          </div>
        </form>

        {/* Manage members of the currently selected account */}
        {currentAccount && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              paddingTop: "14px",
              borderTop: "1px solid var(--glass-border-subtle)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <h4 style={{ fontSize: "14px", fontWeight: 700 }}>
                Members of "{currentAccount.name}"
              </h4>
              <Badge variant="purple">{currentAccount.role}</Badge>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {(currentAccount.members || []).map((member) => {
                const isAccountOwner =
                  member.user_id === currentAccount.owner_id;
                const isSelf = member.user_id === user?.id;
                return (
                  <div key={member.user_id} className="member-row">
                    <div>
                      <div style={{ fontSize: "13.5px", fontWeight: 600 }}>
                        {member.name} {isSelf ? "(You)" : ""}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        {member.email}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {isOwner && !isAccountOwner ? (
                        <>
                          <select
                            className="select-input"
                            style={{ padding: "5px 8px", fontSize: "12.5px", width: "auto" }}
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(member.user_id, e.target.value)
                            }
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMember(member.user_id)}
                            aria-label={`Remove ${member.name}`}
                          >
                            <Trash2 size={14} color="var(--danger)" />
                          </Button>
                        </>
                      ) : (
                        <Badge variant="neutral">{member.role}</Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {isOwner && (
              <form
                onSubmit={handleInvite}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto auto",
                  gap: "8px",
                  alignItems: "center",
                  marginTop: "4px",
                }}
              >
                <Input
                  type="email"
                  placeholder="Invite user by email..."
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
                <select
                  className="select-input"
                  style={{ width: "auto" }}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <Button type="submit" size="sm" loading={inviting}>
                  <UserPlus size={15} />
                  Invite
                </Button>
              </form>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
