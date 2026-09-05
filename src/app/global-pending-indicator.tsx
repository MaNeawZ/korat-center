"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function GlobalPendingIndicator() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setPending(false);
    });
    return () => {
      active = false;
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      setPending(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setPending(false), 30_000);
    };
    const onSubmit = (event: SubmitEvent) => {
      setTimeout(() => {
        if (!event.defaultPrevented) start();
      });
    };
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === pathname && url.search === window.location.search)
        return;
      setTimeout(() => {
        if (!event.defaultPrevented) start();
      });
    };

    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [pathname]);

  useEffect(() => {
    document.body.setAttribute("aria-busy", String(pending));
    const overlay = document.getElementById("global-loading-overlay");
    const lockedElements = [...document.body.children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && element !== overlay,
    );
    for (const element of lockedElements) element.inert = pending;
    document.documentElement.classList.toggle("app-is-loading", pending);
    return () => {
      document.body.removeAttribute("aria-busy");
      document.documentElement.classList.remove("app-is-loading");
      for (const element of lockedElements) element.inert = false;
    };
  }, [pending]);

  if (!pending) return null;
  return (
    <div
      id="global-loading-overlay"
      className="global-loading-overlay"
      role="status"
      aria-live="polite"
    >
      <div className="global-loading-card">
        <span className="global-loading-spinner" aria-hidden="true" />
        <strong>กำลังดำเนินการ</strong>
        <p>กรุณารอสักครู่ อย่าเพิ่งกดซ้ำหรือปิดหน้านี้</p>
      </div>
    </div>
  );
}
