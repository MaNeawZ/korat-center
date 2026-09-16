"use client";

import { getZoneLayout, mapViews } from "@/lib/seating-layout";
import {
  seatCode,
  type SeatAssignment,
  type SeatingEmployee,
  type SeatingZone,
} from "@/lib/seating";

export type MapView = keyof typeof mapViews;

export function SeatingMap({
  zones,
  assigned,
  employees,
  view,
  zoom,
  showNames,
  showNumbers,
  isFiltering,
  matches,
  onSelect,
}: {
  zones: SeatingZone[];
  assigned: Map<string, SeatAssignment>;
  employees: SeatingEmployee[];
  view: MapView;
  zoom: number;
  showNames: boolean;
  showNumbers: boolean;
  isFiltering: boolean;
  matches: (assignment: SeatAssignment | undefined, code: string) => boolean;
  onSelect: (
    zone: SeatingZone,
    number: number,
    assignment?: SeatAssignment,
  ) => void;
}) {
  const visibleZones = zones.filter(
    (zone) => view === "all" || zone.id === view,
  );
  const extraSeats = visibleZones.flatMap((zone) => {
    const { mappedCount } = getZoneLayout(zone.id, zone.seat_count);
    return Array.from(
      { length: Math.max(0, zone.seat_count - mappedCount) },
      (_, index) => ({ zone, number: mappedCount + index + 1 }),
    );
  });
  return (
    <>
      <div
        className="seating-map-scroll"
        tabIndex={0}
        aria-label="พื้นที่ผังที่นั่ง เลื่อนเพื่อดูผังที่ขยายแล้ว"
      >
        <svg
          className={`seating-map ${view !== "all" ? "is-focused" : ""} ${isFiltering ? "is-filtered" : ""}`}
          viewBox={mapViews[view]}
          style={{
            width: `${zoom}%`,
            height: `calc(min(${view === "all" ? "72vw, 780px" : "90vw, 640px"}) * ${zoom / 100})`,
          }}
          role="group"
          aria-label="ผังที่นั่ง โซน A ซ้ายล่าง โซน B ด้านบน โซน C ขวาล่าง"
        >
          <title>ผังที่นั่ง 139 ที่นั่งตามตำแหน่งในภาพอ้างอิง</title>
          <desc>
            คลิกเก้าอี้เพื่อใส่ชื่อ สีขาวคือที่นั่งว่าง
            สีเขียวคือที่นั่งที่บันทึกชื่อแล้ว
          </desc>
          {visibleZones.map((zone) => (
            <g key={zone.id} data-zone={zone.id}>
              <g
                className="floor-furniture"
                aria-hidden="true"
                pointerEvents="none"
              >
                {getZoneLayout(zone.id, zone.seat_count).desks.map(
                  (desk, index) => (
                    <polygon
                      key={index}
                      className="floor-desktop"
                      points={desk.points}
                    />
                  ),
                )}
              </g>
              {getZoneLayout(zone.id, zone.seat_count).seats.map((seat) => {
                const code = seatCode(zone.id, seat.number),
                  assignment = assigned.get(code);
                const nickname = employees.find(
                  (employee) => employee.id === assignment?.employee_id,
                )?.nick_name;
                const label =
                  nickname || assignment?.occupant_name.split(" ")[0] || "";
                const match = matches(assignment, code);
                const select = () => onSelect(zone, seat.number, assignment);
                return (
                  <g
                    key={code}
                    transform={`translate(${seat.x} ${seat.y}) rotate(${seat.angle})`}
                    className={`floor-seat ${assignment ? "is-occupied" : "is-empty"} ${match ? "" : "is-dimmed"} ${showNumbers ? "show-number" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${code} ${assignment?.occupant_name ?? "ว่าง"}`}
                    onClick={select}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        select();
                      }
                    }}
                  >
                    <title>{`${code} · ${assignment?.occupant_name ?? "ที่นั่งว่าง"}${assignment?.note ? ` · ${assignment.note}` : ""}`}</title>
                    <rect
                      className="floor-seat-target"
                      x={-4.5}
                      y={-4.5}
                      width={9}
                      height={9}
                      rx={1}
                    />
                    <path
                      className="floor-chair-back"
                      d="M -3 -2.7 H 3"
                      aria-hidden="true"
                    />
                    {showNumbers && (
                      <text
                        className="floor-seat-number"
                        textAnchor="middle"
                        y={1.5}
                      >
                        {String(seat.number).padStart(2, "0")}
                      </text>
                    )}
                    {showNames && assignment && (
                      <g className="floor-name-badge" pointerEvents="none">
                        <rect
                          x={-12}
                          y={-12}
                          width={24}
                          height={6.5}
                          rx={1.5}
                        />
                        <clipPath id={`name-${code}`}>
                          <rect x={-11.5} y={-12} width={23} height={6.5} />
                        </clipPath>
                        <text
                          className="floor-seat-name"
                          textAnchor="middle"
                          y={-7.2}
                          clipPath={`url(#name-${code})`}
                        >
                          {label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      {extraSeats.length > 0 && (
        <section className="seating-search-results">
          <h3>ที่นั่งเพิ่มเติมนอกผังหลัก</h3>
          <div>
            {extraSeats.map(({ zone, number }) => {
              const code = seatCode(zone.id, number),
                assignment = assigned.get(code);
              return (
                <button
                  type="button"
                  key={code}
                  onClick={() => onSelect(zone, number, assignment)}
                >
                  <b>{code}</b>
                  <span>{assignment?.occupant_name ?? "ที่นั่งว่าง"}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
