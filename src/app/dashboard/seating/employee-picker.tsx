"use client";

import { useId, useRef, useState } from "react";
import {
  seatCode,
  type SeatAssignment,
  type SeatingEmployee,
} from "@/lib/seating";

function employeeLabel(employee: SeatingEmployee) {
  return `${employee.first_name} ${employee.last_name}${employee.nick_name ? ` (${employee.nick_name})` : ""} · ${employee.id}`;
}

export function EmployeePicker({
  employees,
  assignments,
  zoneId,
  seatNumber,
  value,
  fallbackName,
  onChange,
}: {
  employees: SeatingEmployee[];
  assignments: SeatAssignment[];
  zoneId: string;
  seatNumber: number;
  value: string;
  fallbackName?: string;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const selected = employees.find((employee) => employee.id === value);
  const [query, setQuery] = useState(
    selected ? employeeLabel(selected) : (fallbackName ?? ""),
  );
  const [open, setOpen] = useState(!value);
  const words = query
    .trim()
    .toLocaleLowerCase("th")
    .split(/\s+/)
    .filter(Boolean);
  const results = employees.filter((employee) => {
    const text = employeeLabel(employee).toLocaleLowerCase("th");
    return words.every((word) => text.includes(word));
  });

  return (
    <div className="seating-employee-picker">
      <label htmlFor={id}>
        ค้นหาพนักงาน <span aria-hidden="true">*</span>
      </label>
      <input
        ref={input}
        id={id}
        type="search"
        autoFocus
        autoComplete="off"
        value={query}
        placeholder="พิมพ์ชื่อ นามสกุล ชื่อเล่น หรือรหัสพนักงาน"
        aria-controls={`${id}-results`}
        aria-describedby={`${id}-status`}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          onChange("");
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          // Search Enter must not accidentally save the seat before choosing a person.
          if (event.key === "Enter") {
            event.preventDefault();
            setOpen(true);
          }
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
          if (event.key === "ArrowDown" && open) {
            event.preventDefault();
            document
              .getElementById(`${id}-results`)
              ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
              ?.focus();
          }
        }}
      />
      <p id={`${id}-status`} className="seating-hint" role="status">
        {value
          ? selected
            ? `เลือกแล้ว: ${employeeLabel(selected)}`
            : `${fallbackName ?? value} ไม่อยู่ในรายชื่อปัจจุบัน กรุณาเลือกพนักงานใหม่`
          : open
            ? `พบ ${results.length} คน · เลือกพนักงานจากรายการด้านล่าง`
            : "ยังไม่ได้เลือกพนักงาน"}
      </p>
      <ul
        id={`${id}-results`}
        className="seating-employee-results"
        aria-label="ผลการค้นหาพนักงาน"
        hidden={!open}
      >
        {results.map((employee) => {
          const occupied = assignments.find(
            (seat) =>
              seat.employee_id === employee.id &&
              !(seat.zone_id === zoneId && seat.seat_number === seatNumber),
          );
          return (
            <li key={employee.id}>
              <button
                type="button"
                disabled={!!occupied}
                aria-pressed={value === employee.id}
                onClick={() => {
                  onChange(employee.id);
                  setQuery(employeeLabel(employee));
                  input.current?.focus();
                  setOpen(false);
                }}
              >
                <strong>
                  {employee.first_name} {employee.last_name}
                  {employee.nick_name ? ` (${employee.nick_name})` : ""}
                </strong>
                <small>
                  {employee.id} ·{" "}
                  {occupied
                    ? `นั่ง ${seatCode(occupied.zone_id, occupied.seat_number)} แล้ว`
                    : value === employee.id
                      ? "เลือกแล้ว"
                      : "เลือกพนักงานคนนี้"}
                </small>
              </button>
            </li>
          );
        })}
        {!results.length && (
          <li className="seating-employee-empty">
            ไม่พบพนักงาน ลองค้นหาด้วยชื่อหรือรหัสอื่น
          </li>
        )}
      </ul>
    </div>
  );
}
