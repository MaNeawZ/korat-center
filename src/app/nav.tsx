"use client";
import { PendingButton } from "@/app/pending-button";

import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { isWorkspaceUser } from "@/lib/access";
import { pageCatalog } from "@/lib/page-catalog";

function MenuIcon({ icon, label }: { icon: string; label: string }) {
  const { pending } = useLinkStatus();
  return pending
    ? <i className="menu-pending" role="status" aria-label={`กำลังเปิด${label}`}><b className="busy-spinner" /></i>
    : <i aria-hidden="true">{icon}</i>;
}

function MenuLink({ item, active, close }: {
  item: { href: string; label: string; icon: string };
  active: boolean;
  close: () => void;
}) {
  const [intent, setIntent] = useState(false);
  const prepare = () => setIntent(true);
  return (
    <Link
      href={item.href}
      className={active ? "active" : ""}
      aria-current={active ? "page" : undefined}
      aria-label={item.label}
      title={item.label}
      prefetch={intent ? null : false}
      onMouseEnter={prepare}
      onFocus={prepare}
      onTouchStart={prepare}
      onNavigate={close}
    >
      <MenuIcon icon={item.icon} label={item.label} />
      <span>{item.label}</span>
    </Link>
  );
}

export const items = [
  {
    key: "portfolio",
    href: "/dashboard/portfolio",
    label: "จัดการ Portfolio",
    icon: "PF",
    exact: false,
  },
  ...pageCatalog.map((page) => ({
    ...page,
    exact: page.key === "users" || page.key === "leave_dashboard",
  })),
  {
    key: "discord",
    href: "/dashboard/discord",
    label: "แจ้งเตือน Discord",
    icon: "DC",
    exact: false,
  },
  {
    key: "permissions",
    href: "/dashboard/permissions",
    label: "กำหนดสิทธิ์",
    icon: "AC",
    exact: false,
  },
  { key: "settings", href: "/dashboard/settings", label: "ตั้งค่าบัญชี", icon: "ME", exact: true },
];

export function Nav({
  name,
  username,
  role,
  avatar,
  allowedPages,
  logout,
}: {
  name: string;
  username: string;
  role: string;
  avatar: React.ReactNode;
  allowedPages: string[];
  logout: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);
  const owner = isWorkspaceUser(username);
  const homeHref =
    pageCatalog.find((page) => allowedPages.includes(page.key))?.href ??
    "/dashboard/no-access";
  return (
    <>
      <header className="mobile-topbar">
        <Link href={homeHref} className="mobile-brand" onNavigate={close}>
          <b>T</b>
          <span>TeamSpace</span>
        </Link>
        <button
          className="menu-button"
          aria-label="เปิดเมนู"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <i />
          <i />
          <i />
        </button>
      </header>
      {open && (
        <button className="nav-backdrop" aria-label="ปิดเมนู" onClick={close} />
      )}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <Link href={homeHref} className="sidebar-brand" onClick={close}>
          <b>T</b>
          <span>
            <strong>TeamSpace</strong>
            <small>WORKFLOW OS</small>
          </span>
        </Link>
        <p className="nav-label">Workspace</p>
        <nav className="sidebar-nav">
          {items
            .filter((item) =>
              item.key === "permissions" || item.key === "portfolio" || item.key === "discord"
                ? owner
                : item.key === "settings" || allowedPages.includes(item.key),
            )
            .map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
              return (
                <MenuLink key={item.href} item={item} active={active} close={close} />
              );
            })}
        </nav>
        <div className="sidebar-account">
          {avatar}
          <div>
            <strong>{name}</strong>
            <span>{role}</span>
          </div>
        </div>
        <form action={logout} className="logout-form">
          <PendingButton pendingLabel="กำลังออกจากระบบ…">ออกจากระบบ</PendingButton>
        </form>
      </aside>
    </>
  );
}
