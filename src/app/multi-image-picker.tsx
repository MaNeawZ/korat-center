"use client";

import { useState } from "react";
import Swal from "sweetalert2";

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 600_000;

export function MultiImagePicker({
  defaultValue = [],
}: {
  defaultValue?: string[];
}) {
  const [images, setImages] = useState(defaultValue);

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;
    const selected = [...files];
    if (images.length + selected.length > MAX_IMAGES) {
      await Swal.fire({
        icon: "warning",
        title: "แนบรูปได้สูงสุด 5 รูป",
        text: `ขณะนี้มี ${images.length} รูป กรุณาเลือกเพิ่มไม่เกิน ${MAX_IMAGES - images.length} รูป`,
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#4353b7",
        customClass: { popup: "app-swal" },
      });
      return;
    }
    const tooLarge = selected.find((file) => file.size > MAX_FILE_SIZE);
    if (tooLarge) {
      await Swal.fire({
        icon: "error",
        title: "รูปมีขนาดใหญ่เกินไป",
        text: "แต่ละรูปต้องมีขนาดไม่เกิน 600 KB",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#a93325",
        customClass: { popup: "app-swal" },
      });
      return;
    }
    const encoded = await Promise.all(
      selected.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = reject;
            reader.readAsDataURL(file);
          }),
      ),
    );
    setImages((current) => [...current, ...encoded]);
  };

  return (
    <label className="span-2 task-images-field">
      รูปภาพเพิ่มเติม <span>(สูงสุด 5 รูป รูปละไม่เกิน 600 KB)</span>
      <div className="task-image-grid">
        {images.map((image, index) => (
          <figure key={`${image.slice(-24)}-${index}`}>
            <img src={image} alt={`รูปแนบ ${index + 1}`} />
            <button
              type="button"
              aria-label={`ลบรูปที่ ${index + 1}`}
              onClick={() =>
                setImages((current) =>
                  current.filter((_, imageIndex) => imageIndex !== index),
                )
              }
            >
              ×
            </button>
          </figure>
        ))}
        {images.length < MAX_IMAGES && (
          <div className="task-image-add">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => {
                void addImages(event.target.files);
                event.target.value = "";
              }}
            />
            <b>+ เพิ่มรูป</b>
          </div>
        )}
      </div>
      <input type="hidden" name="images_b64" value={JSON.stringify(images)} />
    </label>
  );
}
