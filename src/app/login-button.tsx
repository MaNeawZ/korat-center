"use client";

import { useFormStatus } from "react-dom";

export function LoginButton({ className = "" }: { className?: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      className={`button primary login-submit ${className}`}
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
    >
      {pending && <span className="login-submit-spinner" aria-hidden="true" />}
      <span role="status" aria-live="polite">
        {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ →"}
      </span>
    </button>
  );
}
