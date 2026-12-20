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
    tagline: "Authentic Kolkata forest-green enamel & mustard rexine hood",
    bodyColor: "#0F6B3B",
    canopyColor: "#E0A81E",
    bumperColor: "#262A30",
    accentGlow: "#FFE6A3",
    rimColor: "#BCC4CE",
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
    price: 0,
    tagline: "Metallic royal-navy shell, pearl-ivory hood & twin fog lamps",
    bodyColor: "#1A3E78",
    canopyColor: "#E5DFD2",
    bumperColor: "#C5CBD4",
    accentGlow: "#BFD8FF",
    rimColor: "#CFD6DF",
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
    price: 0,
    tagline: "Metallic wine-rose lacquer, matte charcoal hood & soft underglow",
    bodyColor: "#A6265C",
    canopyColor: "#222429",
    bumperColor: "#2A242E",
    accentGlow: "#FF5C9D",
    rimColor: "#C9A3B4",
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
    price: 0,
    tagline: "Deep oxblood vermilion, dark slate canvas & steel bullbar",
    bodyColor: "#991E1E",
    canopyColor: "#212226",
    bumperColor: "#C49A45",
    accentGlow: "#FFBA6B",
    rimColor: "#C9A968",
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
    price: 0,
    tagline: "Metallic champagne-bronze, heritage bottle-teal & twin exhausts",
    bodyColor: "#B3721E",
    canopyColor: "#14534B",
    bumperColor: "#D8B458",
    accentGlow: "#FFE2A6",
    rimColor: "#D7B96E",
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
    price: 0,
    tagline: "Satin graphite-gunmetal, olive-lime canvas & ice-cyan rims",
    bodyColor: "#2F3742",
    canopyColor: "#5E7B32",
    bumperColor: "#1F2933",
    accentGlow: "#5FE7D2",
    rimColor: "#4FD1D9",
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
