"use client";
import { useRef } from "react";
import Swal from "sweetalert2";
export function ResignationDeleteButton({
  action,
}: {
  action: () => Promise<void>;
}) {
  const form = useRef<HTMLFormElement>(null),
    confirmed = useRef(false);
  return (
    <form
      ref={form}
      action={action}
      onSubmit={async (event) => {
        if (confirmed.current) return;
        event.preventDefault();
        const result = await Swal.fire({
          icon: "warning",
          title: "ลบข้อมูลการลาออกนี้?",
          text: "ข้อมูลที่ลบแล้วจะไม่สามารถเรียกคืนได้",
          showCancelButton: true,
          confirmButtonText: "ลบข้อมูล",
          cancelButtonText: "ยกเลิก",
          confirmButtonColor: "#a45d68",
          cancelButtonColor: "#74798a",
          reverseButtons: true,
          customClass: { popup: "app-swal" },
        });
        if (result.isConfirmed) {
          confirmed.current = true;
          form.current?.requestSubmit();
        }
      }}
    >
      <button className="button danger" type="submit">
        ลบ
      </button>
    </form>
  );
}
