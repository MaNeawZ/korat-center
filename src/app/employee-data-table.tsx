"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { Employee } from "@/lib/employees";

type SortKey =
  "id" | "full_name" | "nick_name" | "position_name" | "start_date" | "status";
const PAGE_SIZE = 10;
const collator = new Intl.Collator("th", {
  numeric: true,
  sensitivity: "base",
});

export function EmployeeDataTable({
  employees,
  canEdit,
  showStatusFilter = true,
}: {
  employees: Employee[];
  canEdit: boolean;
  showStatusFilter?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Employee["status"]>("all");
  const [sortKey, setSortKey] = useState<SortKey>("id");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(
      new Date(value),
    );
  const sorted = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("th");
    const filtered = employees.filter((item) => {
      if (status !== "all" && item.status !== status) return false;
      const haystack = [
        item.id,
        item.first_name,
        item.last_name,
        `${item.first_name} ${item.last_name}`,
        item.nick_name ?? "",
        item.position_name,
        item.start_date,
        formatDate(item.start_date),
        item.status,
        item.status === "active" ? "กำลังทำงาน" : "ลาออกแล้ว",
      ]
        .join(" ")
        .toLocaleLowerCase("th");
      return !needle || haystack.includes(needle);
    });
    return filtered.sort((a, b) => {
      const value = (item: Employee) =>
        sortKey === "full_name"
          ? `${item.first_name} ${item.last_name}`
          : (item[sortKey] ?? "");
      const result =
        sortKey === "start_date"
          ? new Date(String(value(a))).getTime() -
            new Date(String(value(b))).getTime()
          : collator.compare(String(value(a)), String(value(b)));
      return direction === "asc" ? result : -result;
    });
  }, [employees, query, status, sortKey, direction]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)),
    safePage = Math.min(page, pageCount),
    rows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const sort = (key: SortKey) => {
    setPage(1);
    if (sortKey === key)
      setDirection((value) => (value === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setDirection("asc");
    }
  };
  const sortButton = (column: SortKey, label: string) => (
    <button type="button" onClick={() => sort(column)}>
      {label}
      <span aria-hidden="true">
        {sortKey === column ? (direction === "asc" ? " ↑" : " ↓") : " ↕"}
      </span>
    </button>
  );
  return (
    <section className="data-table-panel">
      <div className="data-table-toolbar">
        <label className="table-search">
          <span className="sr-only">ค้นหาพนักงาน</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ค้นหารหัส ชื่อ ชื่อเล่น ตำแหน่ง วันที่ หรือสถานะ..."
          />
        </label>
        {showStatusFilter && (
          <select
            aria-label="กรองตามสถานะ"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as typeof status);
              setPage(1);
            }}
          >
            <option value="all">ทุกสถานะ</option>
            <option value="active">กำลังทำงาน</option>
            <option value="resigned">ลาออกแล้ว</option>
          </select>
        )}
      </div>
      <div className="data-table-scroll">
        <table className="employee-table">
          <thead>
            <tr>
              <th
                aria-sort={
                  sortKey === "id"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("id", "รหัสพนักงาน")}
              </th>
              <th
                aria-sort={
                  sortKey === "full_name"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("full_name", "ชื่อ–นามสกุล")}
              </th>
              <th
                aria-sort={
                  sortKey === "nick_name"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("nick_name", "ชื่อเล่น")}
              </th>
              <th
                aria-sort={
                  sortKey === "position_name"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("position_name", "ตำแหน่ง")}
              </th>
              <th
                aria-sort={
                  sortKey === "start_date"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("start_date", "วันเริ่มงาน")}
              </th>
              <th
                aria-sort={
                  sortKey === "status"
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {sortButton("status", "สถานะ")}
              </th>
              {canEdit && <th>จัดการ</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <strong className="employee-id">{employee.id}</strong>
                  </td>
                  <td>
                    <div className="table-person">
                      <span className={`table-avatar ${employee.status}`}>
                        {employee.first_name.charAt(0)}
                      </span>
                      <strong>
                        {employee.first_name} {employee.last_name}
                      </strong>
                    </div>
                  </td>
                  <td>{employee.nick_name || "—"}</td>
                  <td>{employee.position_name}</td>
                  <td>{formatDate(employee.start_date)}</td>
                  <td>
                    <span className={`employment-status ${employee.status}`}>
                      {employee.status === "active"
                        ? "กำลังทำงาน"
                        : "ลาออกแล้ว"}
                    </span>
                  </td>
                  {canEdit && (
                    <td>
                      <Link
                        className="table-edit-link"
                        href={`/dashboard/employees/${encodeURIComponent(employee.id)}/edit`}
                      >
                        แก้ไข
                      </Link>
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td className="table-empty" colSpan={canEdit ? 7 : 6}>
                  ไม่พบข้อมูลที่ตรงกับการค้นหา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-pagination">
        <span>
          แสดง {sorted.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–
          {Math.min(safePage * PAGE_SIZE, sorted.length)} จาก {sorted.length}{" "}
          รายการ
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
