"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { deleteResignation } from "@/app/resignation-actions";
import { ResignationDeleteButton } from "@/app/resignation-delete-button";
import type { EmployeeResignation } from "@/lib/resignations";

type SortKey =
  | "employee_code"
  | "full_name"
  | "nickname"
  | "center_name"
  | "tenure_months"
  | "department"
  | "responsibility"
  | "jv_name"
  | "resignation_reason"
  | "last_working_date"
  | "reporter";

const PAGE_SIZE = 10;
const collator = new Intl.Collator("th", {
  numeric: true,
  sensitivity: "base",
});

function tenureLabel(totalMonths: number) {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return (
    [years ? `${years} ปี` : "", months ? `${months} เดือน` : ""]
      .filter(Boolean)
      .join(" ") || "น้อยกว่า 1 เดือน"
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(
    new Date(`${value}T00:00:00`),
  );
}

export function ResignationDataTable({
  resignations,
  canDelete = false,
}: {
  resignations: EmployeeResignation[];
  canDelete?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("last_working_date");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("th");
    const filtered = resignations.filter((item) =>
      [
        item.employee_code,
        item.first_name,
        item.last_name,
        item.nickname ?? "",
        item.center_name,
        tenureLabel(item.tenure_months),
        item.department,
        item.responsibility,
        item.jv_name,
        item.resignation_reason,
        item.last_working_date,
        formatDate(item.last_working_date),
        item.app_users?.name ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("th")
        .includes(needle),
    );

    return filtered.sort((a, b) => {
      const value = (item: EmployeeResignation): string | number => {
        if (sortKey === "full_name")
          return `${item.first_name} ${item.last_name}`;
        if (sortKey === "reporter") return item.app_users?.name ?? "";
        return item[sortKey] ?? "";
      };
      const result =
        sortKey === "tenure_months"
          ? Number(value(a)) - Number(value(b))
          : collator.compare(String(value(a)), String(value(b)));
      return direction === "asc" ? result : -result;
    });
  }, [resignations, query, sortKey, direction]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleRows = rows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const sort = (key: SortKey) => {
    setPage(1);
    if (sortKey === key)
      setDirection((value) => (value === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setDirection("asc");
    }
  };

  const heading = (key: SortKey, label: string) => (
    <button type="button" onClick={() => sort(key)}>
      {label}
      <span aria-hidden="true">
        {sortKey === key ? (direction === "asc" ? " ↑" : " ↓") : " ↕"}
      </span>
    </button>
  );

  return (
    <section className="data-table-panel">
      <div className="data-table-toolbar">
        <label className="table-search">
          <span className="sr-only">ค้นหาข้อมูลพนักงานที่ลาออก</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ค้นหารหัส ชื่อ ศูนย์ JV เหตุผล หรือผู้แจ้ง..."
          />
        </label>
      </div>
      <div className="data-table-scroll">
        <table className="employee-table resignation-data-table">
          <thead>
            <tr>
              <th>{heading("employee_code", "รหัสพนักงาน")}</th>
              <th>{heading("full_name", "ชื่อ–นามสกุล")}</th>
              <th>{heading("nickname", "ชื่อเล่น")}</th>
              <th>{heading("center_name", "ศูนย์")}</th>
              <th>{heading("tenure_months", "อายุงาน")}</th>
              <th>{heading("department", "ส่วนงาน")}</th>
              <th>{heading("responsibility", "งานที่รับผิดชอบ")}</th>
              <th>{heading("jv_name", "JV")}</th>
              <th>{heading("resignation_reason", "เหตุผลการลาออก")}</th>
              <th>{heading("last_working_date", "วันทำงานสุดท้าย")}</th>
              <th>{heading("reporter", "ผู้แจ้ง")}</th>
              <th>จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length ? (
              visibleRows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong className="employee-id">
                      {item.employee_code}
                    </strong>
                  </td>
                  <td>
                    <strong>
                      {item.first_name} {item.last_name}
                    </strong>
                  </td>
                  <td>{item.nickname || "—"}</td>
                  <td>{item.center_name}</td>
                  <td>{tenureLabel(item.tenure_months)}</td>
                  <td>{item.department}</td>
                  <td className="table-long-text">{item.responsibility}</td>
                  <td>{item.jv_name}</td>
                  <td className="table-long-text">{item.resignation_reason}</td>
                  <td>{formatDate(item.last_working_date)}</td>
                  <td>{item.app_users?.name ?? "—"}</td>
                  <td>
                    <div className="task-row-actions">
                      <Link
                        className="table-edit-link"
                        href={`/dashboard/resigned-employees/${item.id}/edit`}
                      >
                        แก้ไข
                      </Link>
                      {canDelete && (
                        <ResignationDeleteButton
                          action={deleteResignation.bind(null, item.id)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="table-empty" colSpan={12}>
                  ไม่พบข้อมูลที่ตรงกับการค้นหา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-pagination">
        <span>
          แสดง {rows.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–
          {Math.min(safePage * PAGE_SIZE, rows.length)} จาก {rows.length} รายการ
        </span>
        <div>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            ก่อนหน้า
          </button>
          <span>
            หน้า {safePage} / {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage >= pageCount}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          >
            ถัดไป
          </button>
        </div>
      </footer>
    </section>
  );
}
