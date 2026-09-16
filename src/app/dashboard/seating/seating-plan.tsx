"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { saveSeat, saveZone } from "./actions";
import { SeatingMap, type MapView } from "./seating-map";
import {
  seatCode,
  type SeatAssignment,
  type SeatingEmployee,
  type SeatingResult,
  type SeatingZone,
} from "@/lib/seating";

type Props = {
  zones: SeatingZone[];
  assignments: SeatAssignment[];
  employees: SeatingEmployee[];
  canEdit: boolean;
};
type Selection = {
  zone: SeatingZone;
  number: number;
  assignment?: SeatAssignment;
};

function Dialog({
  title,
  onClose,
  children,
  pending,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  pending: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="seating-dialog"
      aria-labelledby="seating-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <header>
        <h2 id="seating-dialog-title">{title}</h2>
        <button
          type="button"
          className="seating-close"
          aria-label="ปิด"
          onClick={onClose}
          disabled={pending}
        >
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}

function SeatEditor({
  selection,
  employees,
  assignments,
  canEdit,
  onClose,
  onSaved,
}: {
  selection: Selection;
  employees: SeatingEmployee[];
  assignments: SeatAssignment[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { zone, number, assignment } = selection;
  const [mode, setMode] = useState(
    assignment?.employee_id ? "employee" : "name",
  );
  const [employeeId, setEmployeeId] = useState(assignment?.employee_id ?? "");
  const [name, setName] = useState(assignment?.occupant_name ?? "");
  const [note, setNote] = useState(assignment?.note ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [confirmClear, setConfirmClear] = useState(false);
  function submit(clear: boolean) {
    setError("");
    startTransition(async () => {
      try {
        const result = await saveSeat({
          zone: zone.id,
          number,
          name,
          employeeId: mode === "employee" ? employeeId || null : null,
          note,
          revision: assignment?.revision ?? null,
          clear,
        });
        if (result.success)
          onSaved(
            clear
              ? `คืนที่นั่ง ${seatCode(zone.id, number)} เรียบร้อยแล้ว`
              : `บันทึกที่นั่ง ${seatCode(zone.id, number)} เรียบร้อยแล้ว`,
          );
        else setError(result.message);
      } catch {
        setError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่ ข้อมูลที่กรอกยังอยู่");
      }
    });
  }
  return (
    <Dialog
      title={`ที่นั่ง ${seatCode(zone.id, number)}`}
      onClose={onClose}
      pending={pending}
    >
      <p className="seating-dialog-subtitle">
        {zone.name} · {assignment ? "มีคนนั่ง" : "ที่นั่งว่าง"}
      </p>
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit(false);
          }}
        >
          <fieldset disabled={pending}>
            <label>
              ระบุผู้ที่นั่งด้วย
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="name">พิมพ์ชื่อเอง</option>
                <option value="employee">เลือกจากรายชื่อพนักงาน</option>
              </select>
            </label>
            {mode === "name" ? (
              <label>
                ชื่อผู้ที่นั่ง <span aria-hidden="true">*</span>
                <input
                  autoFocus
                  required
                  maxLength={200}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="ชื่อ–นามสกุล หรือชื่อเล่น"
                />
              </label>
            ) : (
              <label>
                พนักงาน <span aria-hidden="true">*</span>
                <select
                  autoFocus
                  required
                  value={employeeId}
                  onChange={(event) => setEmployeeId(event.target.value)}
                >
                  <option value="">เลือกพนักงาน</option>
                  {assignment?.employee_id &&
                    !employees.some(
                      (employee) => employee.id === assignment.employee_id,
                    ) && (
                      <option value={assignment.employee_id} disabled>
                        {assignment.occupant_name} (ไม่อยู่ในรายชื่อปัจจุบัน)
                      </option>
                    )}
                  {employees.map((employee) => {
                    const occupied = assignments.find(
                      (seat) =>
                        seat.employee_id === employee.id &&
                        !(
                          seat.zone_id === zone.id &&
                          seat.seat_number === number
                        ),
                    );
                    return (
                      <option
                        key={employee.id}
                        value={employee.id}
                        disabled={!!occupied}
                      >
                        {employee.first_name} {employee.last_name}
                        {employee.nick_name
                          ? ` (${employee.nick_name})`
                          : ""} · {employee.id}
                        {occupied
                          ? ` — นั่ง ${seatCode(occupied.zone_id, occupied.seat_number)}`
                          : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            <label>
              หมายเหตุ
              <textarea
                rows={3}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="เช่น ทีม หรือรายละเอียดเพิ่มเติม"
              />
            </label>
            {error && (
              <p className="seating-error" role="alert">
                {error}
              </p>
            )}
            {confirmClear && (
              <div className="seating-confirm">
                <p>คืนที่นั่งนี้เป็นว่าง และนำชื่อกับหมายเหตุออก?</p>
                <button
                  type="button"
                  className="button seating-danger"
                  onClick={() => submit(true)}
                >
                  ยืนยันคืนที่นั่ง
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => setConfirmClear(false)}
                >
                  เก็บที่นั่งไว้
                </button>
              </div>
            )}
            <div className="seating-form-actions">
              {assignment && (
                <button
                  type="button"
                  className="seating-text-button"
                  onClick={() => setConfirmClear(true)}
                >
                  คืนที่นั่ง
                </button>
              )}
              <button type="button" className="button" onClick={onClose}>
                ยกเลิก
              </button>
              <button className="button primary" type="submit">
                {pending ? "กำลังบันทึก…" : "บันทึกที่นั่ง"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <div className="seating-readonly">
          <h3>{assignment?.occupant_name ?? "ยังไม่มีคนนั่ง"}</h3>
          {assignment?.employee_id && (
            <p>รหัสพนักงาน {assignment.employee_id}</p>
          )}
          <p>{assignment?.note || "ไม่มีหมายเหตุ"}</p>
          <p className="seating-hint">ติดต่อผู้ดูแลเพื่อเปลี่ยนข้อมูลที่นั่ง</p>
        </div>
      )}
    </Dialog>
  );
}

function ZoneEditor({
  zone,
  onClose,
  onSaved,
}: {
  zone: SeatingZone;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <Dialog title={`ตั้งค่าโซน ${zone.id}`} onClose={onClose} pending={pending}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setError("");
          startTransition(async () => {
            try {
              const result: SeatingResult = await saveZone({
                zone: zone.id,
                name: form.get("name"),
                count: Number(form.get("count")),
                revision: zone.revision,
              });
              if (result.success) onSaved("บันทึกการตั้งค่าโซนเรียบร้อยแล้ว");
              else setError(result.message);
            } catch {
              setError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
            }
          });
        }}
      >
        <fieldset disabled={pending}>
          <label>
            ชื่อโซน
            <input
              name="name"
              required
              maxLength={60}
              defaultValue={zone.name}
              autoFocus
            />
          </label>
          <label>
            จำนวนที่นั่ง
            <input
              name="count"
              type="number"
              required
              min={1}
              max={200}
              step={1}
              defaultValue={zone.seat_count}
            />
          </label>
          <p className="seating-hint">
            เพิ่มหรือลดที่นั่งจากท้ายโซนได้ (1–200 ที่นั่ง)
            ที่นั่งที่ยังมีคนอยู่จะไม่ถูกนำออก
            ที่นั่งที่เพิ่มเกินผังหลักจะแสดงเป็นรายการใต้ผัง
          </p>
          {error && (
            <p className="seating-error" role="alert">
              {error}
            </p>
          )}
          <div className="seating-form-actions">
            <button type="button" className="button" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="button primary">
              {pending ? "กำลังบันทึก…" : "บันทึกโซน"}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

export function SeatingPlan({ zones, assignments, employees, canEdit }: Props) {
  const [view, setView] = useState<MapView>("all");
  const [zoom, setZoom] = useState(100);
  const [showNames, setShowNames] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [editingZone, setEditingZone] = useState<SeatingZone | null>(null);
  const [message, setMessage] = useState("");
  const total = zones.reduce((sum, zone) => sum + zone.seat_count, 0);
  const assigned = new Map(
    assignments.map((seat) => [seatCode(seat.zone_id, seat.seat_number), seat]),
  );
  const search = query.trim().toLocaleLowerCase("th");
  const activeZone = zones.find((zone) => zone.id === view);

  function changeView(next: MapView) {
    setView(next);
    setZoom(100);
  }
  function matches(assignment: SeatAssignment | undefined, code: string) {
    if (
      (filter === "occupied" && !assignment) ||
      (filter === "empty" && assignment)
    )
      return false;
    const employee = employees.find(
      (item) => item.id === assignment?.employee_id,
    );
    return (
      !search ||
      [
        code,
        assignment?.occupant_name,
        assignment?.employee_id,
        assignment?.note,
        employee?.nick_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("th")
        .includes(search)
    );
  }
  function onSaved(text: string) {
    setSelection(null);
    setEditingZone(null);
    setMessage(text);
  }
  const searchResults = search
    ? zones
        .flatMap((zone) =>
          Array.from({ length: zone.seat_count }, (_, i) => ({
            zone,
            number: i + 1,
            assignment: assigned.get(seatCode(zone.id, i + 1)),
          })),
        )
        .filter((item) =>
          matches(item.assignment, seatCode(item.zone.id, item.number)),
        )
    : [];

  return (
    <>
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">SEATING PLAN</p>
          <h1>ผังที่นั่ง</h1>
          <p className="subtitle">คลิกที่นั่งเพื่อดูหรือระบุว่าใครนั่งตรงไหน</p>
        </div>
        <div className="seating-summary" aria-label="สรุปที่นั่ง">
          <strong>
            {total}
            <span>ที่นั่ง</span>
          </strong>
          <span>
            <i className="seating-dot occupied" />
            มีคนนั่ง {assignments.length}
          </span>
          <span>
            <i className="seating-dot" />
            ว่าง {total - assignments.length}
          </span>
        </div>
      </header>
      <div className="seating-notice" role="status" aria-live="polite">
        {message}
      </div>
      <section className="seating-workspace" aria-label="ผังที่นั่งทั้ง 3 โซน">
        <div className="seating-toolbar">
          <label className="seating-search">
            <span className="sr-only">ค้นหาที่นั่งทุกโซน</span>
            <input
              type="search"
              placeholder="ค้นหาชื่อ ชื่อเล่น รหัสพนักงาน หรือที่นั่ง…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">สถานะที่นั่ง</span>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">สถานะทั้งหมด</option>
              <option value="empty">ที่นั่งว่าง</option>
              <option value="occupied">มีคนนั่ง</option>
            </select>
          </label>
        </div>
        <div className="seating-map-controls">
          <div className="seating-view-options" aria-label="มุมมองผัง">
            <button
              type="button"
              className={view === "all" ? "active" : ""}
              aria-pressed={view === "all"}
              onClick={() => changeView("all")}
            >
              ดูทั้งผัง
            </button>
            {zones.map((zone) => (
              <button
                type="button"
                key={zone.id}
                className={view === zone.id ? "active" : ""}
                aria-pressed={view === zone.id}
                onClick={() => changeView(zone.id)}
              >
                {zone.name}
                <small>{zone.seat_count}</small>
              </button>
            ))}
          </div>
          <div className="seating-zoom-controls">
            <button
              type="button"
              aria-label="ย่อผัง"
              disabled={zoom <= 100}
              onClick={() => setZoom(Math.max(100, zoom - 25))}
            >
              −
            </button>
            <output aria-live="polite">{zoom}%</output>
            <button
              type="button"
              aria-label="ขยายผัง"
              disabled={zoom >= 250}
              onClick={() => setZoom(Math.min(250, zoom + 25))}
            >
              +
            </button>
            <button
              type="button"
              className="seating-fit"
              onClick={() => changeView("all")}
            >
              พอดีหน้าจอ
            </button>
          </div>
        </div>
        <div className="seating-map-caption">
          <p>
            {activeZone
              ? `${activeZone.name} · ${activeZone.seat_count} ที่นั่ง`
              : "A ซ้ายล่าง · B ด้านบน · C ขวาล่าง"}
          </p>
          <div>
            <label className="seating-name-toggle">
              <input
                type="checkbox"
                checked={showNames}
                onChange={(event) => setShowNames(event.target.checked)}
              />
              แสดงชื่อ
            </label>
            <label className="seating-name-toggle">
              <input
                type="checkbox"
                checked={showNumbers}
                onChange={(event) => setShowNumbers(event.target.checked)}
              />
              แสดงหมายเลข
            </label>
            {canEdit && activeZone && (
              <button
                type="button"
                className="seating-text-button"
                onClick={() => setEditingZone(activeZone)}
              >
                ตั้งค่าโซน
              </button>
            )}
          </div>
        </div>
        {search && (
          <div className="seating-search-results">
            <h3>ผลการค้นหาทุกโซน · {searchResults.length} ที่นั่ง</h3>
            {searchResults.length ? (
              <div>
                {searchResults.map((item) => (
                  <button
                    type="button"
                    key={seatCode(item.zone.id, item.number)}
                    onClick={() => {
                      changeView(item.zone.id);
                      setSelection(item);
                    }}
                  >
                    <b>{seatCode(item.zone.id, item.number)}</b>
                    <span>
                      {item.assignment?.occupant_name ?? "ที่นั่งว่าง"}
                    </span>
                    <small>{item.zone.name}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p>ไม่พบที่นั่งที่ตรงกับการค้นหา ลองเปลี่ยนคำค้นหรือสถานะ</p>
            )}
          </div>
        )}
        <SeatingMap
          zones={zones}
          assigned={assigned}
          employees={employees}
          view={view}
          zoom={zoom}
          showNames={showNames}
          showNumbers={showNumbers}
          isFiltering={filter !== "all" || Boolean(search)}
          matches={matches}
          onSelect={(zone, number, assignment) =>
            setSelection({ zone, number, assignment })
          }
        />
        <footer className="seating-map-footer">
          <span>
            คลิกเก้าอี้เพื่อ{canEdit ? "ใส่ชื่อ" : "ดูรายละเอียด"} ·
            เลือกโซนหรือกด + เพื่อขยาย
          </span>
          <span>ขาว = ว่าง · เขียว = บันทึกชื่อแล้ว</span>
        </footer>
      </section>
      {selection && (
        <SeatEditor
          selection={selection}
          employees={employees}
          assignments={assignments}
          canEdit={canEdit}
          onClose={() => setSelection(null)}
          onSaved={onSaved}
        />
      )}
      {editingZone && (
        <ZoneEditor
          zone={editingZone}
          onClose={() => setEditingZone(null)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
