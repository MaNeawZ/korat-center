"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { deleteEvaluation } from "@/app/evaluation-actions";
import { EvaluationDeleteButton } from "@/app/evaluation-delete-button";
import type { EmployeeEvaluation } from "@/lib/evaluations";
import styles from "./evaluation-data-table.module.css";

const PAGE_SIZE = 10;
const columns = [
  { key: "evaluation_round", label: "รอบประเมิน" },
  { key: "evaluation_date", label: "วันที่ / เวลา" },
  { key: "employee_code", label: "รหัสพนักงาน" },
  { key: "employee_name", label: "ชื่อพนักงาน" },
  { key: "employee_position", label: "ตำแหน่ง" },
  { key: "evaluator", label: "ผู้ประเมิน" },
] as const;
type SortKey = (typeof columns)[number]["key"];
const collator = new Intl.Collator("th", { numeric: true, sensitivity: "base" });
const dateFormatter = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" });

function formatDate(value: string) {
  return dateFormatter.format(new Date(`${value}T00:00:00`));
}

function EvaluationDetailsDialog({ item, onClose }: {
  item: EmployeeEvaluation;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="evaluation-details-title"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      <div className={styles.dialogContent}>
        <header className={styles.dialogHeader}>
          <div>
            <h2 id="evaluation-details-title">รายละเอียดการประเมิน</h2>
            <p>{item.employee_name} · {item.employee_code}</p>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="ปิดรายละเอียดการประเมิน"
            autoFocus
            onClick={() => dialogRef.current?.close()}
          >
            ×
          </button>
        </header>
        <div className={styles.dialogBody}>
          <dl className={styles.facts}>
            <div>
              <dt>รอบประเมิน</dt>
              <dd><span className={`round-badge round-${item.evaluation_round}`}>{item.evaluation_round} วัน</span></dd>
            </div>
            <div>
              <dt>ตำแหน่ง</dt>
              <dd>{item.employee_position ?? "ยังไม่ระบุ"}</dd>
            </div>
            <div>
              <dt>วันที่ / เวลา</dt>
              <dd>{formatDate(item.evaluation_date)} · {item.evaluation_time.slice(0, 5)} น.</dd>
            </div>
            <div>
              <dt>ผู้ประเมิน</dt>
              <dd>{item.app_users?.name ?? "—"}</dd>
            </div>
          </dl>
          <h3 className={styles.detailHeading}>บันทึกการประเมิน</h3>
          <p className={styles.detailText}>{item.evaluation_details}</p>
        </div>
        <footer className={styles.dialogFooter}>
          <button type="button" className="button secondary" onClick={() => dialogRef.current?.close()}>
            ปิด
          </button>
        </footer>
      </div>
    </dialog>
  );
}

export function EvaluationDataTable({ evaluations, canEdit }: {
  evaluations: EmployeeEvaluation[];
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const [round, setRound] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("evaluation_date");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = evaluations.find((item) => item.id === selectedId);

  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("th");
    return evaluations.filter((item) =>
      (round === "all" || String(item.evaluation_round) === round) &&
      [
        item.employee_code,
        item.employee_name,
        item.employee_position ?? "ยังไม่ระบุ",
        `${item.evaluation_round} วัน`,
        item.evaluation_date,
        formatDate(item.evaluation_date),
        item.evaluation_time.slice(0, 5),
        item.app_users?.name ?? "",
        item.evaluation_details,
      ].join(" ").toLocaleLowerCase("th").includes(needle),
    ).sort((a, b) => {
      const value = (item: EmployeeEvaluation) => {
        if (sortKey === "evaluator") return item.app_users?.name ?? "";
        if (sortKey === "evaluation_date") return `${item.evaluation_date}T${item.evaluation_time}`;
        return item[sortKey] ?? "";
      };
      const result = collator.compare(String(value(a)), String(value(b)));
      return (direction === "asc" ? result : -result) || b.id - a.id;
    });
  }, [evaluations, query, round, sortKey, direction]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function sort(key: SortKey) {
    setPage(1);
    if (sortKey === key) setDirection((value) => value === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setDirection("asc");
    }
  }

  return (
    <>
      <div className="data-table-panel">
        <div className="data-table-toolbar">
          <label className="table-search">
            <span className="sr-only">ค้นหาประวัติการประเมิน</span>
            <input
              type="search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              placeholder="ค้นหารหัส ชื่อ ตำแหน่ง ผู้ประเมิน หรือรายละเอียด..."
            />
          </label>
          <select
            aria-label="กรองตามรอบประเมิน"
            value={round}
            onChange={(event) => { setRound(event.target.value); setPage(1); }}
          >
            <option value="all">ทุกรอบประเมิน</option>
            {[7, 15, 30, 90].map((value) => <option key={value} value={value}>{value} วัน</option>)}
          </select>
        </div>
        <div className="data-table-scroll">
          <table className="employee-table">
            <caption className="sr-only">ประวัติการประเมินพนักงานใหม่</caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    scope="col"
                    key={column.key}
                    aria-sort={sortKey === column.key ? direction === "asc" ? "ascending" : "descending" : "none"}
                  >
                    <button type="button" onClick={() => sort(column.key)}>
                      {column.label}
                      <span aria-hidden="true">{sortKey === column.key ? direction === "asc" ? " ↑" : " ↓" : " ↕"}</span>
                    </button>
                  </th>
                ))}
                <th scope="col">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length ? visibleRows.map((item) => (
                <tr key={item.id} id={`evaluation-${item.id}`}>
                  <td><span className={`round-badge round-${item.evaluation_round}`}>{item.evaluation_round} วัน</span></td>
                  <td className={styles.dateCell}>
                    {formatDate(item.evaluation_date)}
                    <small>{item.evaluation_time.slice(0, 5)} น.</small>
                  </td>
                  <td><strong className="employee-id">{item.employee_code}</strong></td>
                  <td><strong>{item.employee_name}</strong></td>
                  <td>{item.employee_position ?? "ยังไม่ระบุ"}</td>
                  <td>{item.app_users?.name ?? "—"}</td>
                  <td>
                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        className={`table-edit-link ${styles.viewButton}`}
                        aria-label={`ดูรายละเอียดการประเมิน ${item.employee_name} รอบ ${item.evaluation_round} วัน วันที่ ${formatDate(item.evaluation_date)}`}
                        onClick={() => setSelectedId(item.id)}
                      >
                        ดูรายละเอียด
                      </button>
                      {canEdit && (
                        <>
                          <Link className="table-edit-link" href={`/dashboard/evaluations?edit=${item.id}#evaluation-form`}>แก้ไข</Link>
                          <EvaluationDeleteButton action={deleteEvaluation.bind(null, item.id)} />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td className="table-empty" colSpan={7}>
                    {evaluations.length ? "ไม่พบข้อมูลที่ตรงกับการค้นหา" : "ยังไม่มีผลการประเมิน"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="table-pagination">
          <span aria-live="polite">
            แสดง {rows.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(safePage * PAGE_SIZE, rows.length)} จาก {rows.length} รายการ
          </span>
          <div>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>ก่อนหน้า</button>
            <span>หน้า {safePage} / {pageCount}</span>
            <button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>ถัดไป</button>
          </div>
        </footer>
      </div>
      {selected && <EvaluationDetailsDialog item={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}
