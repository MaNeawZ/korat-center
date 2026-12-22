"use client";
import { FilterForm, PendingButton } from "@/app/pending-button";

import { useState } from "react";
import Link from "next/link";

type Option = { value: string; label: string };

export function LeaveDashboardFilters({
  mode,
  month,
  date,
  employeeId,
  leaveTypeCode,
  threshold,
  employees,
  leaveTypes,
}: {
  mode: "month" | "day";
  month: string;
  date: string;
  employeeId: string;
  leaveTypeCode: string;
  threshold: number;
  employees: Option[];
  leaveTypes: Option[];
}) {
  const [periodMode, setPeriodMode] = useState(mode);

  return (
    <FilterForm className="leave-filter-form panel">
      <label>
        กรองตาม
        <select
          name="mode"
          value={periodMode}
          onChange={(event) =>
            setPeriodMode(event.target.value as "month" | "day")
          }
        >
          <option value="month">เดือน</option>
          <option value="day">วัน</option>
        </select>
      </label>
      {periodMode === "month" ? (
        <label>
          เลือกเดือน
          <input name="month" type="month" defaultValue={month} required />
        </label>
      ) : (
        <label>
          เลือกวันที่
          <input name="date" type="date" defaultValue={date} required />
        </label>
      )}
      <label>
        พนักงาน
        <select name="employee" defaultValue={employeeId}>
          <option value="">พนักงานทั้งหมด</option>
          {employees.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        ประเภทการลา
        <select name="leave_type" defaultValue={leaveTypeCode}>
          <option value="">ทุกประเภท</option>
          {leaveTypes.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        แสดงผู้ที่ลาเกิน (ครั้ง)
        <input
          name="threshold"
          type="number"
          min="0"
          max="365"
          defaultValue={threshold}
        />
      </label>
      <div className="leave-filter-actions">
        <Link className="button secondary" href="/dashboard/leave-records">
          ล้างตัวกรอง
        </Link>
        <PendingButton className="button primary" pendingLabel="กำลังโหลด…">
          แสดงผล
        </PendingButton>
      </div>
    </FilterForm>
  );
}
