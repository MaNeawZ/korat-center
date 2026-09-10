"use client";

import { useFormStatus } from "react-dom";

export function LoginButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="button primary login-submit"
      type="submit"
      disabled={pending}
      aria-busy={pending}
    >
      {pending && <span className="login-submit-spinner" aria-hidden="true" />}
      <span role="status" aria-live="polite">
        {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ →"}
      </span>
    </button>
  );
}
