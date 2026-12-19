// EMBERPOST static catalogue: 6 mail planes, 24 named island airstrips,
// 12 dusk routes carrying 96 parcels, and 8 weathers. Pure data, no DOM.

export const GAME_TITLE = "EMBERPOST";
export const GAME_TAGLINE = "only one of 24 strips is lit — land the mail before the beacon moves";
export const WORLD = { halfX: 12500, halfY: 9500, seaLevel: 0, ceiling: 2600 };

export const PLANES = [
  { id: "moth", name: "EMBER MOTH", role: "trainer courier", topSpeed: 62, stallSpeed: 21, climb: 9, turnRate: 0.85,
    fuelCap: 100, burn: 0.55, hull: 100, cargo: 4, body: "#e8e3d5", wing: "#c8552e", accent: "#274156",
    blurb: "Forgiving wings, honest engine. The post office's first love." },
  { id: "kestrel", name: "KESTREL POST", role: "fast single", topSpeed: 88, stallSpeed: 27, climb: 13, turnRate: 1.0,
    fuelCap: 90, burn: 0.8, hull: 82, cargo: 3, body: "#dfe7ea", wing: "#1f6f78", accent: "#e0a458",
    blurb: "Quick between islands, thirsty when you push her." },
  { id: "albatross", name: "ALBATROSS VAN", role: "heavy hauler", topSpeed: 70, stallSpeed: 25, climb: 8, turnRate: 0.62,
    fuelCap: 160, burn: 0.7, hull: 140, cargo: 8, body: "#cfd8c9", wing: "#5b7553", accent: "#8a3324",
    blurb: "Carries half the archipelago. Turns like a church." },
  { id: "swift", name: "DUSK SWIFT", role: "ring runner", topSpeed: 104, stallSpeed: 33, climb: 17, turnRate: 1.25,
    fuelCap: 75, burn: 1.05, hull: 68, cargo: 2, body: "#2b2f4a", wing: "#e4572e", accent: "#f2c14e",
    blurb: "Built for beacon windows and threading storm rings." },
  { id: "heron", name: "HERON FLOATPLANE", role: "sea lander", topSpeed: 66, stallSpeed: 19, climb: 10, turnRate: 0.78,
    fuelCap: 120, burn: 0.6, hull: 110, cargo: 5, body: "#e6ddc8", wing: "#2e6f8e", accent: "#c8552e",
    blurb: "Pontoons forgive a ditching; slow, steady, unsinkable-ish." },
  { id: "comet", name: "COMET COURIER", role: "experimental", topSpeed: 122, stallSpeed: 38, climb: 22, turnRate: 1.1,
    fuelCap: 85, burn: 1.35, hull: 60, cargo: 2, body: "#f0e6da", wing: "#7d2e68", accent: "#f2c14e",
    blurb: "A rocket with a mail slot. Stall speed like a cliff edge." },
];

// x = metres east, y = metres north. heading = runway direction (degrees).
// peak/radius shape the island each strip sits on (see terrain.js).
export const STRIPS = [
  { name: "KESTREL COVE", x: -10200, y: -6800, heading: 40, peak: 210, radius: 1900, town: 26 },
  { name: "EMBER HARBOUR", x: -7600, y: -5200, heading: 95, peak: 150, radius: 2300, town: 44 },
  { name: "GULLWING BAY", x: -10800, y: -1800, heading: 10, peak: 320, radius: 1700, town: 18 },
  { name: "LANTERN REEF", x: -8200, y: 600, heading: 130, peak: 120, radius: 1500, town: 12 },
  { name: "VESPER ISLE", x: -9800, y: 3800, heading: 65, peak: 460, radius: 2100, town: 22 },
  { name: "CINDER SHOAL", x: -6400, y: 6600, heading: 160, peak: 260, radius: 1600, town: 10 },
  { name: "MOTH LIGHT", x: -4200, y: -7200, heading: 80, peak: 180, radius: 2000, town: 30 },
  { name: "SALT PAN FLATS", x: -4600, y: -2600, heading: 175, peak: 90, radius: 2400, town: 16 },
  { name: "HERON MARSH", x: -3800, y: 1800, heading: 35, peak: 140, radius: 2200, town: 20 },
  { name: "ASHFALL PEAK", x: -2400, y: 5600, heading: 110, peak: 780, radius: 2600, town: 14 },
  { name: "TIDEWATCH", x: -600, y: -5600, heading: 55, peak: 240, radius: 1800, town: 34 },
  { name: "POSTMASTER'S REST", x: -200, y: -600, heading: 90, peak: 200, radius: 2500, town: 58 },
  { name: "WIDOW'S STAIR", x: 400, y: 3400, heading: 145, peak: 620, radius: 2200, town: 12 },
  { name: "NORTH EMBER", x: 900, y: 7400, heading: 20, peak: 520, radius: 2000, town: 16 },
  { name: "COPPER INLET", x: 3200, y: -7000, heading: 100, peak: 170, radius: 1900, town: 28 },
  { name: "STORM LANTERN", x: 3600, y: -2400, heading: 70, peak: 300, radius: 1700, town: 18 },
  { name: "QUIET HARBOUR", x: 3000, y: 1400, heading: 15, peak: 160, radius: 2300, town: 40 },
  { name: "FROSTLINE", x: 4200, y: 5200, heading: 125, peak: 860, radius: 2800, town: 10 },
  { name: "AMBER SHOALS", x: 6800, y: -5200, heading: 45, peak: 130, radius: 2100, town: 24 },
  { name: "GALE WATCH", x: 7200, y: -800, heading: 165, peak: 380, radius: 1800, town: 15 },
  { name: "DUSK MARKET", x: 6600, y: 3000, heading: 85, peak: 220, radius: 2400, town: 52 },
  { name: "LAST LIGHT", x: 7800, y: 6600, heading: 60, peak: 480, radius: 1900, town: 13 },
  { name: "FAR POST", x: 10200, y: -2600, heading: 105, peak: 260, radius: 2000, town: 19 },
  { name: "BEACON'S END", x: 10400, y: 2200, heading: 30, peak: 340, radius: 2100, town: 21 },
];

export const WEATHERS = [
  { name: "GLASS CALM", wind: 1.5, windFrom: 270, gust: 0.4, fog: 0.08, cloud: 0.15, note: "Sea like poured copper." },
  { name: "TRADE BREEZE", wind: 6, windFrom: 90, gust: 1.2, fog: 0.12, cloud: 0.3, note: "Steady push off the water." },
  { name: "CROSSWIND VEER", wind: 11, windFrom: 200, gust: 3.5, fog: 0.15, cloud: 0.4, note: "The beacon lamp leans sideways." },
  { name: "EMBER HAZE", wind: 4, windFrom: 320, gust: 1.0, fog: 0.38, cloud: 0.25, note: "Smoke from the far burnings." },
  { name: "SQUALL LINE", wind: 16, windFrom: 240, gust: 6.5, fog: 0.3, cloud: 0.75, note: "Rain cells marching east." },
  { name: "NORTH GALE", wind: 21, windFrom: 0, gust: 8.0, fog: 0.2, cloud: 0.6, note: "Hold her nose into it or drift." },
  { name: "FROST CLEAR", wind: 8, windFrom: 45, gust: 2.0, fog: 0.05, cloud: 0.1, note: "Stars early, air like glass." },
  { name: "BEACON STORM", wind: 26, windFrom: 150, gust: 11.0, fog: 0.45, cloud: 0.9, note: "The lamp swings. So will you." },
];

// 12 routes, parcels sum to 96. rings = storm rings worth bonus seconds.
export const ROUTES = [
  { name: "FIRST POST", parcels: 4, minutes: 6, weather: 0, rings: 2, start: 11, pay: 120 },
  { name: "HARBOUR ROUND", parcels: 5, minutes: 7, weather: 1, rings: 2, start: 1, pay: 150 },
  { name: "GULLWING ERRANDS", parcels: 6, minutes: 8, weather: 1, rings: 3, start: 2, pay: 180 },
  { name: "HAZE OVER HERON", parcels: 6, minutes: 8, weather: 3, rings: 3, start: 8, pay: 210 },
  { name: "CROSSWIND LEDGER", parcels: 7, minutes: 9, weather: 2, rings: 3, start: 10, pay: 250 },
  { name: "ASHFALL CLIMB", parcels: 7, minutes: 9, weather: 6, rings: 4, start: 9, pay: 290 },
  { name: "SQUALL DELIVERIES", parcels: 8, minutes: 10, weather: 4, rings: 4, start: 15, pay: 340 },
  { name: "MARKET AT DUSK", parcels: 8, minutes: 10, weather: 2, rings: 4, start: 20, pay: 380 },
  { name: "NORTH GALE RUN", parcels: 9, minutes: 11, weather: 5, rings: 5, start: 13, pay: 450 },
  { name: "FROSTLINE EXPRESS", parcels: 10, minutes: 11, weather: 6, rings: 5, start: 17, pay: 520 },
  { name: "STORM LANTERN WATCH", parcels: 12, minutes: 12, weather: 7, rings: 6, start: 15, pay: 650 },
  { name: "THE LAST BEACON", parcels: 14, minutes: 13, weather: 7, rings: 8, start: 23, pay: 900 },
];

export const BEACON_WINDOW_SECONDS = 95; // how long one strip stays lit
export const RING_BONUS_SECONDS = 12;
export const TOTAL_PARCELS = ROUTES.reduce((sum, route) => sum + route.parcels, 0);
