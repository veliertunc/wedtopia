"use client";

import { useEffect, useRef, useState } from "react";

import { authClient } from "~/auth/client";

const item =
  "block w-full rounded-[5px] p-3 text-left text-ink hover:bg-[#f1f3eb]";
/** The signed-in person's icon in the header, with a small menu behind it. */
export default function ProfileMenu({
  name,
  email,
  className = "",
}: {
  name: string;
  email: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    // `focusin` closes the menu when someone tabs past its last item.
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function signOut() {
    setBusy(true);
    setStatus("");
    try {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message);
      // A full page load leaves none of this account's data on screen.
      window.location.assign("/weddings");
    } catch {
      setStatus("Could not sign out. Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className={`relative ${className}`} ref={menu}>
      <button
        ref={toggle}
        className="border-leaf text-ink hover:bg-mist aria-expanded:bg-mist grid size-11 place-items-center rounded-full border"
        type="button"
        aria-label="Your account"
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen(!open)}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      </button>
      <div
        className="border-line absolute top-[calc(100%+8px)] right-0 z-30 w-60 rounded-[8px] border bg-white p-2 text-[14px] shadow-[0_10px_30px_rgb(39_62_52/15%)]"
        id="profile-menu"
        hidden={!open}
      >
        <p className="text-soft px-3 pt-2 pb-3 text-[13px] wrap-anywhere">
          <strong className="text-ink">{name}</strong>
          <br />
          {email}
        </p>
        {/* A plain link, so the home page also notices it when already open. */}
        <a
          className={item}
          href="/weddings#favorites"
          onClick={() => setOpen(false)}
        >
          Saved favorites
        </a>
        <button
          className={item}
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
        >
          {busy ? "Signing out…" : "Sign out"}
        </button>
        {status && (
          <p className="text-alert" role="alert">
            {status}
          </p>
        )}
      </div>
    </div>
  );
}
