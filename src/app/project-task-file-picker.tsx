"use client";

import Swal from "sweetalert2";

const MAX_FILES = 5;
const MAX_TOTAL_SIZE = 5_000_000;

export function ProjectTaskFilePicker() {
  return (
    <label className="span-2 task-images-field">
      ไฟล์แนบ <span>(สูงสุด 5 ไฟล์ รวมไม่เกิน 5 MB)</span>
      <input
        type="file"
        name="attachments"
        multiple
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          const totalSize = files.reduce((sum, file) => sum + file.size, 0);
          if (files.length <= MAX_FILES && totalSize <= MAX_TOTAL_SIZE) return;
          event.target.value = "";
          void Swal.fire({
            icon: "warning",
            title: "แนบไฟล์เกินกำหนด",
            text: "เลือกได้สูงสุด 5 ไฟล์ และมีขนาดรวมไม่เกิน 5 MB",
            confirmButtonText: "ตกลง",
            confirmButtonColor: "#4353b7",
            customClass: { popup: "app-swal" },
          });
        }}
      />
      <small className="form-help">
        ไฟล์จะถูกส่งไปยัง Discord Channel ของโปรเจกต์และไม่เก็บในฐานข้อมูล
      </small>
    </label>
  );
}
