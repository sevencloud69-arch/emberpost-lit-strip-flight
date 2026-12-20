// Ambient traffic: 5 other mail planes flying dusk circuits around island
// strips, with tower callouts for the HUD. Deterministic in time — the same
// sky for every pilot, no state to desync.
import { STRIPS } from "./config.js";
import { heightAt } from "./terrain.js";

// strip index, circuit radius (m), height above strip (m), speed (m/s),
// phase at t=0 (rad), direction (+1 counter-clockwise), callsign, paint.
const CIRCUITS = [
  { strip: 11, radius: 1050, above: 250, speed: 38, phase: -1.39, dir: 1, callsign: "POST 7", body: "#e8e3d5", wing: "#1f6f78" },
  { strip: 1, radius: 1500, above: 320, speed: 44, phase: 1.7, dir: -1, callsign: "POST 3", body: "#dfe7ea", wing: "#c8552e" },
  { strip: 9, radius: 1800, above: 430, speed: 47, phase: 3.9, dir: 1, callsign: "POST 12", body: "#cfd8c9", wing: "#7d2e68" },
  { strip: 17, radius: 1900, above: 470, speed: 52, phase: 0.6, dir: -1, callsign: "POST 5", body: "#f0e6da", wing: "#274156" },
  { strip: 20, radius: 1400, above: 290, speed: 41, phase: 5.2, dir: 1, callsign: "POST 9", body: "#e6ddc8", wing: "#5b7553" },
];

export const TRAFFIC_COUNT = CIRCUITS.length;

// Positions/headings of every traffic plane at time t (seconds).
export function trafficAt(t) {
  return CIRCUITS.map((c) => {
    const strip = STRIPS[c.strip];
    const ang = c.phase + c.dir * (c.speed / c.radius) * t;
    const x = strip.x + Math.cos(ang) * c.radius;
    const y = strip.y + Math.sin(ang) * c.radius;
    const z = heightAt(strip.x, strip.y) + c.above + Math.sin(t * 0.35 + c.phase * 3) * 14;
    // Heading tangent to the circuit, in compass radians like the player.
    const vx = -Math.sin(ang) * c.dir, vy = Math.cos(ang) * c.dir;
    return { x, y, z, heading: Math.atan2(vx, vy), callsign: c.callsign, body: c.body, wing: c.wing, strip: c.strip };
  });
}

export function nearestTraffic(t, x, y, z) {
  let best = null;
  for (const plane of trafficAt(t)) {
    const dist = Math.hypot(plane.x - x, plane.y - y, plane.z - z);
    if (!best || dist < best.dist) best = { ...plane, dist };
  }
  return best;
}

// Tower callout for the HUD: traffic warning when one is close, otherwise a
// rotating clearance that names the lit strip and the wind, like a real tower.
export function towerCallout(t, flight, run) {
  const near = nearestTraffic(t, flight.x, flight.y, flight.z);
  const litName = STRIPS[run.litStrip].name;
  if (near && near.dist < 950) {
    const clock = clockPosition(flight, near);
    return `TOWER: traffic ${clock} o'clock, ${near.callsign} on the circuit — keep her in sight`;
  }
  const windKt = Math.round(run.weather.wind * 1.944);
  const lines = [
    `TOWER: Emberpost, wind ${windKt} kt, ${litName} is lit — cleared to land`,
    `TOWER: beacon keeper reports ${Math.ceil(run.beaconLeft)} seconds of lamp at ${litName}`,
    `TOWER: ${TRAFFIC_COUNT} mail planes on the dusk circuits — mind the pattern`,
    `TOWER: parcels aboard ${run.aboard}, ${litName} waiting on your mail`,
  ];
  return lines[Math.floor(t / 9) % lines.length];
}

// Clock position of traffic relative to the player's nose (12 = ahead).
function clockPosition(flight, other) {
  const bearing = Math.atan2(other.x - flight.x, other.y - flight.y);
  let rel = bearing - flight.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const hour = Math.round((rel * 180) / Math.PI / 30);
  return hour === 0 ? 12 : ((hour + 12) % 12) || 12;
}
