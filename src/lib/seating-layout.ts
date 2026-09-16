import type { SeatingZone } from "./seating";

export type SeatPosition = {
  number: number;
  x: number;
  y: number;
  angle: number;
};
type Point = readonly [number, number];

// Chair centres measured on the user's 563 × 402 source image, inspected at 4×.
// Keep these chair positions independent of the old occupancy colours in the image.
const aBanks: { left: Point[]; right: Point[]; end: Point }[] = [
  {
    left: [
      [130, 101],
      [121, 158],
      [111, 214],
      [101, 269],
      [89, 325],
      [78, 385],
      [69, 439],
      [58, 500],
    ],
    right: [
      [236, 120],
      [227, 176],
      [216, 234],
      [207, 290],
      [196, 347],
      [186, 404],
      [175, 462],
      [165, 518],
    ],
    end: [105, 592],
  },
  {
    left: [
      [330, 134],
      [319, 190],
      [308, 246],
      [297, 304],
      [285, 361],
      [274, 418],
      [263, 478],
      [251, 535],
    ],
    right: [
      [449, 154],
      [437, 210],
      [425, 269],
      [416, 326],
      [405, 384],
      [395, 441],
      [383, 499],
      [373, 554],
    ],
    end: [310, 631],
  },
  {
    left: [
      [546, 168],
      [533, 226],
      [521, 284],
      [509, 340],
      [498, 399],
      [487, 456],
      [477, 513],
      [464, 570],
    ],
    right: [
      [656, 188],
      [645, 246],
      [634, 303],
      [624, 360],
      [612, 417],
      [601, 476],
      [591, 534],
      [580, 589],
    ],
    end: [522, 661],
  },
  {
    left: [
      [778, 197],
      [778, 255],
      [778, 312],
      [778, 371],
      [778, 429],
      [778, 486],
      [778, 544],
      [778, 603],
    ],
    right: [
      [889, 198],
      [890, 257],
      [890, 315],
      [890, 372],
      [890, 431],
      [890, 488],
      [890, 547],
      [890, 606],
    ],
    end: [834, 685],
  },
];
const bBanks: { top: Point[]; bottom: Point[]; end: Point }[] = [
  {
    top: [
      [92, 204],
      [149, 188],
      [205, 173],
      [262, 158],
      [318, 145],
      [374, 128],
      [430, 112],
      [486, 97],
    ],
    bottom: [
      [120, 313],
      [176, 296],
      [232, 281],
      [289, 265],
      [345, 250],
      [402, 234],
      [458, 219],
      [514, 201],
    ],
    end: [580, 139],
  },
  {
    top: [
      [135, 389],
      [192, 374],
      [248, 359],
      [304, 344],
      [361, 329],
      [417, 313],
      [474, 297],
      [530, 282],
    ],
    bottom: [
      [164, 501],
      [221, 485],
      [279, 468],
      [336, 452],
      [392, 436],
      [449, 422],
      [506, 407],
      [563, 391],
    ],
    end: [630, 327],
  },
  {
    top: [
      [190, 577],
      [248, 561],
      [303, 544],
      [360, 529],
      [418, 513],
      [475, 497],
      [531, 482],
      [589, 465],
    ],
    bottom: [
      [219, 689],
      [275, 673],
      [332, 657],
      [389, 640],
      [446, 624],
      [503, 609],
      [560, 593],
      [617, 578],
    ],
    end: [680, 513],
  },
];
const cRows: Point[][] = [
  [
    [82, 179],
    [131, 166],
    [182, 152],
    [231, 139],
  ],
  [
    [100, 263],
    [149, 248],
    [199, 233],
    [250, 219],
  ],
  [
    [128, 366],
    [177, 352],
    [228, 336],
    [278, 323],
  ],
  [
    [144, 438],
    [194, 424],
    [245, 410],
    [295, 396],
  ],
  [
    [174, 539],
    [224, 526],
    [274, 512],
    [323, 497],
  ],
];

function coordinates(
  points: Point[],
  offsetX: number,
  offsetY: number,
  angle: number,
): SeatPosition[] {
  return points.map(([x, y], index) => ({
    number: index + 1,
    x: offsetX + x / 4,
    y: offsetY + y / 4,
    angle,
  }));
}
const positions = {
  A: aBanks.flatMap((bank, bankIndex) =>
    coordinates(
      [
        ...bank.left.flatMap((point, index) => [point, bank.right[index]]),
        bank.end,
      ],
      20,
      220,
      bankIndex === 3 ? 0 : 10,
    ).map((seat) => ({ ...seat, number: bankIndex * 17 + seat.number })),
  ),
  B: bBanks.flatMap((bank, bankIndex) =>
    coordinates([...bank.top, ...bank.bottom, bank.end], 310, 0, -16).map(
      (seat) => ({ ...seat, number: bankIndex * 17 + seat.number }),
    ),
  ),
  C: coordinates(cRows.flat(), 465, 230, -16),
};

type Vector = { x: number; y: number };
type Desk = { points: string };
const add = (a: Vector, b: Vector, factor = 1): Vector => ({
  x: a.x + b.x * factor,
  y: a.y + b.y * factor,
});
const midpoint = (a: Vector, b: Vector): Vector => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const unit = (a: Vector, b: Vector): Vector => {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
};
const polygon = (...points: Vector[]): Desk => ({
  points: points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "),
});

// Opposing chairs define continuous desk banks. White/green patches in the
// reference are occupancy highlights, so they never create gaps in these desks.
function deskBank(
  first: SeatPosition[],
  opposite: SeatPosition[],
  end?: SeatPosition,
): Desk[] {
  const across = unit(first[0], opposite[0]);
  const boundary = (row: SeatPosition[], index: number): Vector => {
    if (index === 0)
      return add(
        row[0],
        { x: row[0].x - row[1].x, y: row[0].y - row[1].y },
        0.5,
      );
    if (index === row.length)
      return add(
        row.at(-1)!,
        { x: row.at(-1)!.x - row.at(-2)!.x, y: row.at(-1)!.y - row.at(-2)!.y },
        0.5,
      );
    return midpoint(row[index - 1], row[index]);
  };
  const desks: Desk[] = [];
  for (let index = 0; index < first.length; index++) {
    const a = add(boundary(first, index), across, 5.5);
    const b = add(boundary(opposite, index), across, -5.5);
    const c = add(boundary(opposite, index + 1), across, -5.5);
    const d = add(boundary(first, index + 1), across, 5.5);
    const start = midpoint(a, b),
      finish = midpoint(d, c);
    desks.push(polygon(a, start, finish, d), polygon(start, b, c, finish));
  }
  if (end) {
    const a = add(boundary(first, first.length), across, 5.5);
    const b = add(boundary(opposite, opposite.length), across, -5.5);
    const along = unit(
      midpoint(first[0], opposite[0]),
      midpoint(first.at(-1)!, opposite.at(-1)!),
    );
    const tip = add(end, along, -5.5);
    const halfWidth = Math.hypot(b.x - a.x, b.y - a.y) / 2;
    desks.push(
      polygon(a, b, add(tip, across, halfWidth), add(tip, across, -halfWidth)),
    );
  }
  return desks;
}

const desks = {
  A: aBanks.flatMap((_, index) => {
    const bank = positions.A.slice(index * 17, index * 17 + 17);
    return deskBank(
      bank.slice(0, 16).filter((_, i) => i % 2 === 0),
      bank.slice(0, 16).filter((_, i) => i % 2 === 1),
      bank[16],
    );
  }),
  B: bBanks.flatMap((_, index) => {
    const bank = positions.B.slice(index * 17, index * 17 + 17);
    return deskBank(bank.slice(0, 8), bank.slice(8, 16), bank[16]);
  }),
  C: [
    ...positions.C.slice(0, 4).map((seat) => {
      const angle = (seat.angle * Math.PI) / 180;
      const along = { x: Math.cos(angle), y: Math.sin(angle) },
        across = { x: -Math.sin(angle), y: Math.cos(angle) };
      return polygon(
        add(add(seat, along, -6.5), across, -5.5),
        add(add(seat, along, 6.5), across, -5.5),
        add(add(seat, along, 6.5), across, -15),
        add(add(seat, along, -6.5), across, -15),
      );
    }),
    ...deskBank(positions.C.slice(4, 8), positions.C.slice(8, 12)),
    ...deskBank(positions.C.slice(12, 16), positions.C.slice(16, 20)),
  ],
};
export function getZoneLayout(id: SeatingZone["id"], count: number) {
  return {
    seats: positions[id].slice(0, count),
    desks: desks[id],
    mappedCount: positions[id].length,
  };
}
export const mapViews = {
  all: "0 0 563 402",
  A: "12 215 255 187",
  B: "304 0 197 194",
  C: "462 238 101 145",
};
