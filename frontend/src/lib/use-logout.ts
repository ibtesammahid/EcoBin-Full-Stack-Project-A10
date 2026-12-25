"use client";

import { useState } from "react";
import { authClient, freshSession } from "./auth-client";
import { notificationStore } from "./notification-store";

let signingOut = false;

export function isSigningOut() {
  return signingOut;
}

export function useLogout(destination = "/") {
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logout() {
    if (signingOut) return;
    signingOut = true;
    setLoggingOut(true);
    setLogoutError("");
    // Include portalled menus and keyboard navigation in the lock.
    document.documentElement.inert = true;
    try {
      const result = await authClient.signOut();
      if (result.error || !result.data?.success || await freshSession()) {
        throw new Error("Logout was not confirmed.");
      }
      notificationStore.reset();
      // Discard the Better Auth store and cached Next route trees together.
      window.location.replace(destination);
    } catch {
      document.documentElement.inert = false;
      signingOut = false;
      setLoggingOut(false);
      setLogoutError("Could not confirm logout. Please try again.");
    }
  }

  return { logout, loggingOut, logoutError };
}
