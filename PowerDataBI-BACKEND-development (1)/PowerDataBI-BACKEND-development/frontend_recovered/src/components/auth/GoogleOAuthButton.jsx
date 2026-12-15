import { useEffect, useRef, useState } from "react";

const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let googleScriptPromise = null;

const loadGoogleScript = () => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (googleScriptPromise) {
    return googleScriptPromise;
  }

  googleScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      `script[src="${GOOGLE_SCRIPT_SRC}"]`,
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Failed to load Google sign-in script")),
        {
          once: true,
        },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Google sign-in script"));
    document.head.appendChild(script);
  });

  return googleScriptPromise;
};

export default function GoogleOAuthButton({
  onSuccess,
  onError,
  label = "Continue with Google",
  mode = "signin",
  className = "",
}) {
  const containerRef = useRef(null);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      return undefined;
    }

    let cancelled = false;

    const initializeGoogleButton = async () => {
      try {
        await loadGoogleScript();

        if (
          cancelled ||
          !containerRef.current ||
          !window.google?.accounts?.id
        ) {
          return;
        }

        containerRef.current.innerHTML = "";

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            try {
              setStatusMessage("");
              await onSuccess?.(response.credential);
            } catch (error) {
              const message = error?.message || "Google sign-in failed";
              setStatusMessage(message);
              onError?.(message);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          width: containerRef.current.clientWidth || 320,
          text: mode === "signup" ? "signup_with" : "signin_with",
          shape: "rectangular",
          logo_alignment: "left",
        });
      } catch (error) {
        const message = error?.message || "Failed to load Google sign-in";
        setStatusMessage(message);
        onError?.(message);
      }
    };

    initializeGoogleButton();

    return () => {
      cancelled = true;
    };
  }, [mode, onError, onSuccess]);

  return (
    <div className={className}>
      <div ref={containerRef} className="flex justify-center" />
      {statusMessage ? (
        <p className="mt-2 text-xs text-red-600">{statusMessage}</p>
      ) : null}
      {!statusMessage ? (
        <p className="mt-2 text-xs text-gray-500 text-center">{label}</p>
      ) : null}
    </div>
  );
}
