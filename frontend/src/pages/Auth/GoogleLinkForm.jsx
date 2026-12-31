import { Lock } from "lucide-react";
import { useState } from "react";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";

// Shown when the Google email already has a password account: its password
// proves both belong to the same person before they are connected.
export default function GoogleLinkForm({ onSubmit, onCancel, submitting, error }) {
  const [password, setPassword] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(password);
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <div>
        <h2 className="auth-link-title">Connect Google to your account</h2>
        <p className="auth-subtitle">
          You already have a Trackit account with this email. Enter its password
          once to connect Google. You can use either way to sign in afterwards.
        </p>
      </div>

      <Input
        label="Trackit Password"
        type="password"
        placeholder="Your existing password"
        icon={<Lock size={16} />}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
        required
      />

      {error && <div className="auth-error">{error}</div>}

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        Connect and Sign In
      </Button>
      <Button variant="secondary" fullWidth onClick={onCancel} disabled={submitting}>
        Cancel
      </Button>
    </form>
  );
}
