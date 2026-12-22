"use client";
import { PendingButton } from "@/app/pending-button";

import { useRef } from "react";
import Swal from "sweetalert2";

export function ProjectTaskDeleteButton({
  action,
}: {
  action: () => Promise<void>;
}) {
  const form = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  return (
    <form
      ref={form}
      action={action}
      onSubmit={async (event) => {
        if (confirmed.current) return;
        event.preventDefault();
        const result = await Swal.fire({
          icon: "warning",
          title: "ลบงานนี้?",
          text: "ข้อมูลและรูปภาพที่แนบจะถูกลบ",
          showCancelButton: true,
          confirmButtonText: "ลบ",
          cancelButtonText: "ยกเลิก",
          confirmButtonColor: "#a45d68",
          customClass: { popup: "app-swal" },
        });
        if (result.isConfirmed) {
          confirmed.current = true;
          form.current?.requestSubmit();
        }
      }}
    >
      <PendingButton className="table-delete-link" pendingLabel="กำลังลบ…">
        ลบ
      </PendingButton>
    </form>
  );
}
