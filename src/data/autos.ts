export type AutoId =
  | "ballygunge-classic"
  | "howrah-express"
  | "park-street-rani"
  | "shyambazar-shakti"
  | "tollygunge-gold"
  | "salt-lake-cyber";

export interface AutoSpec {
  id: AutoId;
  name: string;
  classTag: "STARTER" | "STREET" | "DRIFT" | "HEAVY" | "PRO" | "TURBO";
  price: number;
  tagline: string;
  bodyColor: string;
  canopyColor: string;
  bumperColor: string;
  accentGlow: string;
  rimColor: string;
  plateNumber: string;
  hasTwinFogLamps?: boolean;
  hasUnderglow?: boolean;
  hasBullbar?: boolean;
  hasTwinExhaust?: boolean;
  hasGlowingRims?: boolean;
  stats: {
    topSpeed: number; // 0..100
    acceleration: number; // 0..100
    handling: number; // 0..100
    armour: number; // 0..100
  };
}

export const KOLKATA_AUTOS: AutoSpec[] = [
  {
    id: "ballygunge-classic",
    name: "BALLYGUNGE CLASSIC",
    classTag: "STARTER",
    price: 0,
    tagline: "Iconic Kolkata emerald green & taxi yellow",
    bodyColor: "#157A3F",
    canopyColor: "#F4C01E",
    bumperColor: "#FACC15",
    accentGlow: "#FDE68A",
    rimColor: "#D4D4D8",
    plateNumber: "WB-04-E-1984",
    stats: {
      topSpeed: 58,
      acceleration: 60,
      handling: 65,
      armour: 55,
    },
  },
  {
    id: "howrah-express",
    name: "HOWRAH EXPRESS",
    classTag: "STREET",
    price: 1200,
    tagline: "Electric cobalt blue, white roof & twin fog lamps",
    bodyColor: "#1D4ED8",
    canopyColor: "#F8FAFC",
    bumperColor: "#E4E4E7",
    accentGlow: "#60A5FA",
    rimColor: "#E2E8F0",
    plateNumber: "WB-04-H-2040",
    hasTwinFogLamps: true,
    stats: {
      topSpeed: 74,
      acceleration: 66,
      handling: 68,
      armour: 62,
    },
  },
  {
    id: "park-street-rani",
    name: "PARK STREET RANI",
    classTag: "DRIFT",
    price: 2500,
    tagline: "Hot magenta-pink, matte black hood & neon underglow",
    bodyColor: "#EC4899",
    canopyColor: "#18181B",
    bumperColor: "#FF2E93",
    accentGlow: "#FF2E93",
    rimColor: "#F472B6",
    plateNumber: "WB-04-P-7777",
    hasUnderglow: true,
    stats: {
      topSpeed: 76,
      acceleration: 74,
      handling: 94,
      armour: 58,
    },
  },
  {
    id: "shyambazar-shakti",
    name: "SHYAMBAZAR SHAKTI",
    classTag: "HEAVY",
    price: 4000,
    tagline: "Vermilion red, jet black & reinforced front bullbar",
    bodyColor: "#DC2626",
    canopyColor: "#18181B",
    bumperColor: "#F59E0B",
    accentGlow: "#F97316",
    rimColor: "#FBBF24",
    plateNumber: "WB-04-S-9001",
    hasBullbar: true,
    stats: {
      topSpeed: 72,
      acceleration: 70,
      handling: 64,
      armour: 96,
    },
  },
  {
    id: "tollygunge-gold",
    name: "TOLLYGUNGE GOLD",
    classTag: "PRO",
    price: 6000,
    tagline: "Metallic marigold gold, deep teal & twin exhausts",
    bodyColor: "#D97706",
    canopyColor: "#0F766E",
    bumperColor: "#FDE047",
    accentGlow: "#00E5B4",
    rimColor: "#FCD34D",
    plateNumber: "WB-04-T-3000",
    hasTwinExhaust: true,
    stats: {
      topSpeed: 86,
      acceleration: 92,
      handling: 82,
      armour: 74,
    },
  },
  {
    id: "salt-lake-cyber",
    name: "SALT LAKE CYBER",
    classTag: "TURBO",
    price: 9000,
    tagline: "Matte gunmetal, acid lime & glowing cyan wheel rims",
    bodyColor: "#334155",
    canopyColor: "#84CC16",
    bumperColor: "#06B6D4",
    accentGlow: "#00E5B4",
    rimColor: "#22D3EE",
    plateNumber: "WB-04-C-9999",
    hasGlowingRims: true,
    hasUnderglow: true,
    hasTwinExhaust: true,
    stats: {
      topSpeed: 98,
      acceleration: 95,
      handling: 88,
      armour: 78,
    },
  },
];

export function getAutoById(id: AutoId): AutoSpec {
  return KOLKATA_AUTOS.find((a) => a.id === id) ?? KOLKATA_AUTOS[0];
}
