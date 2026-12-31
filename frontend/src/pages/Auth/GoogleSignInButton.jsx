import { useEffect, useRef, useState } from "react";
import Button from "../../components/common/Button";
import { useTheme } from "../../hooks/useTheme";
import { onGoogleCredential, renderGoogleButton } from "../../services/googleIdentity";

// Google requires its own rendered button for this flow. Closing the popup
// reports nothing, so the loading state starts only once a token arrives.
export default function GoogleSignInButton({ onCredential, loading, disabled }) {
  const containerRef = useRef(null);
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => onGoogleCredential(onCredential), [onCredential]);

  useEffect(() => {
    let current = true;
    renderGoogleButton(containerRef.current, { theme, isCurrent: () => current }).catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [theme, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  return (
    <div className="auth-google">
      <div
        ref={containerRef}
        className={`auth-google__button ${loading || failed ? "auth-google__button--hidden" : ""}`}
        inert={loading || disabled}
      />
      {loading && (
        <Button variant="secondary" size="lg" fullWidth loading>
          Signing in with Google...
        </Button>
      )}
      {failed && !loading && (
        <Button variant="secondary" size="lg" fullWidth onClick={retry}>
          Google sign-in didn&apos;t load. Try again
        </Button>
      )}
    </div>
  );
}
