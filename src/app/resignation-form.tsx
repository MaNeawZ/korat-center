"use client";
import { PendingButton } from "@/app/pending-button";

import { useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  createResignation,
  lookupEmployeeForResignation,
} from "@/app/resignation-actions";

export function ResignationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [searching, setSearching] = useState(false);
  const [employee, setEmployee] = useState({
    firstName: "",
    lastName: "",
    nickname: "",
    tenureYears: "",
    tenureMonths: "",
  });

  const lookup = async (code: string) => {
    if (searching) return;
    setSearching(true);
    try {
      const result = await lookupEmployeeForResignation(code);
      if (!result.found) {
        setEmployee({
          firstName: "",
          lastName: "",
          nickname: "",
          tenureYears: "",
          tenureMonths: "",
        });
        await Swal.fire({
          icon: "warning",
          title:
            result.error === "ไม่พบข้อมูลพนักงาน"
              ? "ไม่พบข้อมูลพนักงาน"
              : "ไม่สามารถคำนวณอายุงานได้",
          text: `${result.error} คุณสามารถกรอกข้อมูลเองได้`,
          confirmButtonText: "ตกลง",
          confirmButtonColor: "#4353b7",
          customClass: { popup: "app-swal" },
        });
        const firstNameField =
          formRef.current?.elements.namedItem("first_name");
        if (firstNameField instanceof HTMLInputElement) firstNameField.focus();
        return;
      }

      setEmployee({
        firstName: result.employee.firstName,
        lastName: result.employee.lastName,
        nickname: result.employee.nickname,
        tenureYears: String(result.employee.tenureYears),
        tenureMonths: String(result.employee.tenureMonths),
      });
      await Swal.fire({
        icon: "success",
        title: "พบข้อมูลพนักงาน",
        text: "ระบบกรอกชื่อและอายุงานให้เรียบร้อยแล้ว",
        timer: 1400,
        showConfirmButton: false,
        customClass: { popup: "app-swal" },
      });
    } catch {
      await Swal.fire({
        icon: "error",
        title: "ค้นหาข้อมูลไม่สำเร็จ",
        text: "กรุณาลองใหม่อีกครั้ง หรือกรอกข้อมูลด้วยตนเอง",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#a93325",
        customClass: { popup: "app-swal" },
      });
    } finally {
      setSearching(false);
    }
  };

  return (
    <form ref={formRef} action={createResignation} className="work-form">
      <label>
        ศูนย์
        <input
          name="center_name"
          required
          maxLength={150}
          defaultValue="นครราชสีมา"
          placeholder="เช่น นครราชสีมา"
        />
      </label>
      <label>
        รหัสพนักงาน
        <input
          name="employee_code"
          required
          maxLength={50}
          placeholder="เช่น EMP-001 (กด Enter เพื่อค้นหา)"
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void lookup(event.currentTarget.value);
          }}
        />
        <span aria-live="polite">
          {searching ? "กำลังค้นหา..." : "กด Enter เพื่อดึงข้อมูลพนักงาน"}
        </span>
      </label>
      <label>
        ชื่อจริง
        <input
          name="first_name"
          required
          maxLength={100}
          value={employee.firstName}
          onChange={(event) =>
            setEmployee((value) => ({
              ...value,
              firstName: event.target.value,
            }))
          }
        />
      </label>
      <label>
        นามสกุล
        <input
          name="last_name"
          required
          maxLength={100}
          value={employee.lastName}
          onChange={(event) =>
            setEmployee((value) => ({
              ...value,
              lastName: event.target.value,
            }))
          }
        />
      </label>
      <label>
        ชื่อเล่น <span>(ไม่บังคับ)</span>
        <input
          name="nickname"
          maxLength={100}
          value={employee.nickname}
          onChange={(event) =>
            setEmployee((value) => ({
              ...value,
              nickname: event.target.value,
            }))
          }
        />
      </label>
      <label>
        อายุงาน (ปี)
        <input
          name="tenure_years"
          type="number"
          required
          min="0"
          max="100"
          placeholder="เช่น 2"
          value={employee.tenureYears}
          onChange={(event) =>
            setEmployee((value) => ({
              ...value,
              tenureYears: event.target.value,
            }))
          }
        />
      </label>
      <label>
        อายุงาน (เดือนที่เหลือ)
        <input
          name="tenure_months"
          type="number"
          required
          min="0"
          max="11"
          placeholder="เช่น 3"
          value={employee.tenureMonths}
          onChange={(event) =>
            setEmployee((value) => ({
              ...value,
              tenureMonths: event.target.value,
            }))
          }
        />
      </label>
      <label>
        ส่วนงาน
        <select name="department" defaultValue="Dev" required>
          <option value="Dev">Dev</option>
          <option value="BA">BA</option>
          <option value="UX">UX</option>
          <option value="UI">UI</option>
          <option value="DevOp">DevOp</option>
          <option value="Tester">Tester</option>
        </select>
      </label>
      <label>
        JV ที่รับผิดชอบ
        <input name="jv_name" required maxLength={150} placeholder="ชื่อ JV" />
      </label>
      <label className="span-2">
        งานที่รับผิดชอบ
        <textarea
          name="responsibility"
          required
          rows={4}
          placeholder="รายละเอียดหน้าที่และงานที่รับผิดชอบ..."
        />
      </label>
      <label className="span-2">
        เหตุผลการลาออก
        <textarea
          name="resignation_reason"
          required
          rows={5}
          placeholder="ระบุเหตุผลการลาออก..."
        />
      </label>
      <label>
        วันทำงานสุดท้าย
        <input name="last_working_date" type="date" required />
      </label>
      <PendingButton className="button primary" disabled={searching}>
        บันทึกข้อมูลลาออก
      </PendingButton>
    </form>
  );
}
