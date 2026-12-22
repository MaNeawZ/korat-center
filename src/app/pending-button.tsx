"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";

const Searching = createContext(false);

export function FilterForm({ children, className }: { children: ReactNode; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const search = useSearchParams();
  return (
    <form key={search.toString()} method="get" className={className} aria-busy={pending} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(event.currentTarget)) {
        if (typeof value === "string") params.append(key, value);
      }
      const query = "?" + params.toString();
      start(() => {
        if (query === window.location.search) router.refresh();
        else router.push(query, { scroll: false });
      });
    }}>
      <Searching.Provider value={pending}>{children}</Searching.Provider>
    </form>
  );
}

export function PendingButton({ children, className, disabled, pendingLabel = "กำลังบันทึก…" }: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  const searching = useContext(Searching);
  const busy = pending || searching;
  return (
    <button type="submit" className={className} disabled={disabled || busy} aria-busy={busy} aria-live="polite">
      {busy ? <><span className="busy-spinner" aria-hidden="true" />{pendingLabel}</> : children}
    </button>
  );
}
