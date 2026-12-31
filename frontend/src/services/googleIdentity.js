// Google's own sign-in script. It opens the Google popup and hands back an ID
// token, which only the API may verify. The client ID is public by design.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const SCRIPT_URL = "https://accounts.google.com/gsi/client";

let loading = null;
let handleCredential = null;

function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      // Google asks for this to run only once per page
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => handleCredential?.(response.credential),
      });
      resolve(window.google.accounts.id);
    };
    script.onerror = () => {
      script.remove();
      loading = null; // Lets the next attempt load it again
      reject(new Error("Google sign-in could not be loaded."));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function renderGoogleButton(container, { theme, isCurrent }) {
  const google = await loadGoogle();
  if (!isCurrent()) return;

  container.replaceChildren();
  google.renderButton(container, {
    type: "standard",
    size: "large",
    text: "continue_with",
    shape: "pill",
    logo_alignment: "center",
    theme: theme === "dark" ? "filled_black" : "outline",
    width: Math.min(container.parentElement.clientWidth, 400), // Google's maximum
  });
}

// Returns a function that stops listening.
export function onGoogleCredential(callback) {
  handleCredential = callback;
  return () => {
    if (handleCredential === callback) handleCredential = null;
  };
}
