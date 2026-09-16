export type SeatingZone = {
  id: "A" | "B" | "C";
  name: string;
  seat_count: number;
  revision: string;
};

export type SeatAssignment = {
  zone_id: SeatingZone["id"];
  seat_number: number;
  occupant_name: string;
  employee_id: string | null;
  note: string;
  revision: string;
};

export type SeatingEmployee = {
  id: string;
  first_name: string;
  last_name: string;
  nick_name: string | null;
};

export type SeatingResult = { success: boolean; message: string };

export const zonePositions = { A: "ซ้ายล่าง", B: "ด้านบน", C: "ขวาล่าง" };

export function seatCode(zone: string, number: number) {
  return `${zone}-${String(number).padStart(2, "0")}`;
}
