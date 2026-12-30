import { Download, Share, SquarePlus } from "lucide-react";
import { useState } from "react";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import Button from "../common/Button";
import Modal from "../common/Modal";
import "./Pwa.css";

// Renders nothing when the app is installed, can't be installed, or was dismissed recently.
export default function InstallButton({ className = "" }) {
  const { mode, install, dismiss } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);

  if (!mode) return null;

  return (
    <>
      <Button
        size="sm"
        className={className}
        onClick={() => (mode === "ios" ? setShowSteps(true) : install())}
      >
        <Download size={15} />
        Install Trackit
      </Button>

      <Modal
        isOpen={showSteps}
        onClose={() => setShowSteps(false)}
        title="Install Trackit"
        footer={
          <>
            <Button variant="ghost" onClick={dismiss}>
              Not now
            </Button>
            <Button onClick={() => setShowSteps(false)}>Got it</Button>
          </>
        }
      >
        <ol className="install-steps">
          <li>
            <Share size={18} color="var(--primary)" />
            <span>
              Tap <strong>Share</strong> in your browser.
            </span>
          </li>
          <li>
            <SquarePlus size={18} color="var(--primary)" />
            <span>
              Choose <strong>Add to Home Screen</strong>.
            </span>
          </li>
        </ol>
        <p className="install-note">
          On iPhone and iPad, habit notifications only work after you do this and open Trackit from
          the Home Screen.
        </p>
      </Modal>
    </>
  );
}
