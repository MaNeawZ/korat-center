"use client";

import { useFormStatus } from "react-dom";

export function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button className="button primary" type="submit" disabled={pending} aria-busy={pending}>
      <span role="status">{pending ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}</span>
    </button>
  );
}
