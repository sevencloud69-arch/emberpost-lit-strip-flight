// Procedural dusk archipelago: 24 islands, one flattened airstrip each.
// heightAt() is the single source of truth for physics and rendering.
import { STRIPS, WORLD } from "./config.js";

export const RUNWAY_LENGTH = 560;
export const RUNWAY_WIDTH = 38;

function hashNoise(ix, iy) {
  let n = (ix * 374761393 + iy * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hashNoise(ix, iy), b = hashNoise(ix + 1, iy);
  const c = hashNoise(ix, iy + 1), d = hashNoise(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function stripElevation(strip) {
  return 10 + Math.min(95, strip.peak * 0.17);
}

// Each island's summit sits offset from its strip, so the runway rests on a
// shoulder with high ground beside it rather than in a bowl.
function summitOffset(strip, index) {
  const angle = index * 2.39996 + 0.7; // golden-angle spread, deterministic
  const dist = strip.radius * 0.46;
  return { x: strip.x + Math.cos(angle) * dist, y: strip.y + Math.sin(angle) * dist };
}

function islandHeight(x, y) {
  let h = -34; // seabed
  for (let i = 0; i < STRIPS.length; i++) {
    const strip = STRIPS[i];
    const summit = summitOffset(strip, i);
    const dx = x - summit.x, dy = y - summit.y;
    const d2 = dx * dx + dy * dy;
    const r = strip.radius;
    if (d2 > r * r * 2.2) continue;
    const fall = Math.exp(-d2 / (r * r * 0.30));
    h += strip.peak * fall;
    // Gentle apron around the strip itself so the coast reads as one island.
    const ax = x - strip.x, ay = y - strip.y;
    h += strip.peak * 0.11 * Math.exp(-(ax * ax + ay * ay) / (r * r * 0.55));
  }
  if (h > -10) {
    const detail = smoothNoise(x / 620, y / 620) * 0.65 + smoothNoise(x / 190, y / 190) * 0.35;
    h += (detail - 0.5) * Math.min(120, Math.max(0, h) * 0.55 + 14);
  }
  return h;
}

// Distance from a point to a strip's runway centreline segment, in metres.
export function runwayFrame(strip, x, y) {
  const rad = (strip.heading * Math.PI) / 180;
  const ux = Math.sin(rad), uy = Math.cos(rad); // along runway
  const dx = x - strip.x, dy = y - strip.y;
  const along = dx * ux + dy * uy;
  const across = -dx * uy + dy * ux;
  return { along, across };
}

export function heightAt(x, y) {
  let h = islandHeight(x, y);
  // Flatten a shelf for each nearby airstrip so runways sit on level ground,
  // and carve a clear approach corridor along the runway axis both ways.
  for (const strip of STRIPS) {
    const dx = x - strip.x, dy = y - strip.y;
    if (dx * dx + dy * dy > 2300 * 2300) continue;
    const { along, across } = runwayFrame(strip, x, y);
    const ellipse = (along / 620) ** 2 + (across / 330) ** 2;
    if (ellipse < 1) {
      const t = Math.min(1, Math.max(0, (1 - ellipse) * 2.2));
      const blend = t * t * (3 - 2 * t);
      h = h + (stripElevation(strip) - h) * blend;
    }
    if (Math.abs(along) < 1800 && Math.abs(across) < 320) {
      const corridor = stripElevation(strip) + Math.max(0, Math.abs(along) - 620) * 0.05;
      if (h > corridor) {
        const acrossT = 1 - Math.abs(across) / 320;
        const alongT = 1 - Math.max(0, Math.abs(along) - 1200) / 600;
        const blend = Math.min(1, acrossT * 1.6) * Math.max(0, Math.min(1, alongT));
        h = h + (corridor - h) * blend;
      }
    }
  }
  return h;
}

export function isOverSea(x, y) {
  return heightAt(x, y) < WORLD.seaLevel;
}

// Deterministic town-light offsets around a strip (lit windows at dusk).
const townCache = new Map();
export function townLights(stripIndex) {
  if (townCache.has(stripIndex)) return townCache.get(stripIndex);
  const strip = STRIPS[stripIndex];
  const lights = [];
  let seed = 1234567 + stripIndex * 987654;
  const rand = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) | 0;
    return ((seed >>> 8) & 0xffff) / 65535;
  };
  for (let i = 0; i < strip.town; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 260 + rand() * 780;
    const x = strip.x + Math.cos(angle) * dist;
    const y = strip.y + Math.sin(angle) * dist;
    const h = heightAt(x, y);
    if (h > 4) lights.push({ x, y, h, warm: rand() });
  }
  townCache.set(stripIndex, lights);
  return lights;
}

// Dusk palette by height band; slope darkens cliffs.
export function terrainColour(h, slope, x, y) {
  if (h < 1.5) return [172, 140, 96]; // wet sand
  if (h < 26) return [74, 108, 66]; // shore grass
  if (h < 150) {
    const patch = smoothNoise(x / 300, y / 300);
    return patch > 0.55 ? [46, 82, 54] : [62, 100, 60]; // forest / meadow
  }
  if (h < 340) return slope > 0.55 ? [98, 86, 82] : [78, 94, 64]; // rock / high pasture
  if (h < 540) return [116, 106, 104]; // bare rock
  return [232, 236, 242]; // snow
}
