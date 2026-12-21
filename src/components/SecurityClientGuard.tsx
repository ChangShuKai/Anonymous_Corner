"use client";

import { useEffect } from "react";

export default function SecurityClientGuard() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // Block F12
      if (e.key === "F12" || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block DevTools shortcuts: Ctrl/Cmd + Shift + I / J / C / K
      if (
        ctrlOrMeta &&
        e.shiftKey &&
        (key === "I" || key === "J" || key === "C" || key === "K")
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block macOS Cmd + Option + I / J / C / U
      if (
        e.metaKey &&
        e.altKey &&
        (key === "I" || key === "J" || key === "C" || key === "U")
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Block View Source: Ctrl/Cmd + U and Save Page: Ctrl/Cmd + S
      if (ctrlOrMeta && (key === "U" || key === "S")) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      return true;
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA") {
        return;
      }
      e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("contextmenu", handleContextMenu, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("contextmenu", handleContextMenu, true);
    };
  }, []);

  return null;
}
