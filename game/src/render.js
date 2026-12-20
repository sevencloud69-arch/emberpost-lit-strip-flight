// Pseudo-3D dusk renderer: projected terrain grid over a 24-island sea,
// lit/dark airstrips with a beacon column, storm rings, town lights, clouds,
// and a hand-drawn mail plane (chase view) or lit dashboard (cockpit view).
import { STRIPS } from "./config.js";
import { heightAt, terrainColour, townLights, RUNWAY_LENGTH, RUNWAY_WIDTH } from "./terrain.js";
import { clamp } from "./physics.js";
import { trafficAt } from "./traffic.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;
const FOCAL = 840;
const SUN_AZIMUTH = (262 * Math.PI) / 180; // the sun is setting in the west

function makeCamera(flight, view) {
  const h = flight.heading;
  const pitch = flight.gamma * 0.65 - (view === "cockpit" ? 0.015 : 0.085);
  const back = view === "cockpit" ? -1.5 : 36;
  const up = view === "cockpit" ? 2.6 : 12.5;
  const cam = {
    x: flight.x - Math.sin(h) * back,
    y: flight.y - Math.cos(h) * back,
    z: flight.z + up,
  };
  const f = { x: Math.sin(h) * Math.cos(pitch), y: Math.cos(h) * Math.cos(pitch), z: Math.sin(pitch) };
  let r = { x: Math.cos(h), y: -Math.sin(h), z: 0 };
  let u = cross(r, f);
  const rollAngle = -flight.roll * (view === "cockpit" ? 0.92 : 0.55);
  const cosR = Math.cos(rollAngle), sinR = Math.sin(rollAngle);
  const r2 = { x: r.x * cosR + u.x * sinR, y: r.y * cosR + u.y * sinR, z: r.z * cosR + u.z * sinR };
  const u2 = { x: -r.x * sinR + u.x * cosR, y: -r.y * sinR + u.y * cosR, z: -r.z * sinR + u.z * cosR };
  r = r2; u = u2;
  return { cam, f, r, u, heading: h, pitch };
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function project(camera, x, y, z) {
  const dx = x - camera.cam.x, dy = y - camera.cam.y, dz = z - camera.cam.z;
  const cz = dx * camera.f.x + dy * camera.f.y + dz * camera.f.z;
  if (cz < 3) return null;
  const cx = dx * camera.r.x + dy * camera.r.y + dz * camera.r.z;
  const cy = dx * camera.u.x + dy * camera.u.y + dz * camera.u.z;
  return { x: VIEW_W / 2 + (cx / cz) * FOCAL, y: VIEW_H / 2 - (cy / cz) * FOCAL, depth: cz, scale: FOCAL / cz };
}

function mixColour(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

const HORIZON = [238, 154, 102];
const FOG_COLOUR = [214, 138, 110];

export function drawScene(ctx, game) {
  const { flight, run, view, time } = game;
  const camera = makeCamera(flight, view);
  drawSky(ctx, camera, time, run.weather);
  drawTerrainGrid(ctx, camera, flight, run.weather);
  drawTownLights(ctx, camera, flight);
  drawAirstrips(ctx, camera, flight, run, time);
  drawTraffic(ctx, camera, flight, time);
  drawStormRings(ctx, camera, run, time);
  drawClouds(ctx, camera, flight, run.weather, time);
  if (view === "chase") {
    drawPlaneShadow(ctx, camera, flight);
    drawMailPlane(ctx, flight, time);
  } else {
    drawCockpit(ctx, flight, run, time);
  }
  drawVignette(ctx);
  return camera;
}

function drawSky(ctx, camera, time, weather) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.72);
  grad.addColorStop(0, "#16224a");
  grad.addColorStop(0.34, "#3d3a6e");
  grad.addColorStop(0.58, "#8a5278");
  grad.addColorStop(0.8, "#e07a52");
  grad.addColorStop(1, "#f7b96a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars fading in overhead.
  ctx.fillStyle = "rgba(255,246,220,0.8)";
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173.3) % VIEW_W;
    const sy = ((i * 97.7) % 300) * (1 - weather.cloud * 0.6);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.globalAlpha = tw * (1 - sy / 340) * 0.85;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Sun disc + glow where the azimuth puts it.
  let rel = SUN_AZIMUTH - camera.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.15) {
    const sx = VIEW_W / 2 + Math.tan(rel) * FOCAL;
    const sy = VIEW_H / 2 - Math.tan(0.012 - camera.pitch) * FOCAL;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 330);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(0.18, "rgba(255,170,90,0.55)");
    glow.addColorStop(1, "rgba(255,140,80,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.fillStyle = "#ffe9b8";
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,180,100,0.5)";
    ctx.beginPath(); ctx.arc(sx, sy, 48, 0, Math.PI * 2); ctx.fill();
  }
  // Sea base under everything the grid does not cover.
  const sea = ctx.createLinearGradient(0, VIEW_H * 0.5, 0, VIEW_H);
  sea.addColorStop(0, "#7a5a72");
  sea.addColorStop(0.25, "#3d4a75");
  sea.addColorStop(1, "#1d2c52");
  ctx.fillStyle = sea;
  ctx.fillRect(0, VIEW_H * 0.52, VIEW_W, VIEW_H * 0.48);
}

function drawTerrainGrid(ctx, camera, flight, weather) {
  const rows = [];
  const rowCount = 66;
  for (let i = 0; i < rowCount; i++) {
    const t = i / (rowCount - 1);
    rows.push(55 * Math.pow(15500 / 55, t)); // exponential rows to the horizon
  }
  const cols = 108; // finer mesh: foreground ground, not checkerboard
  const fwdX = Math.sin(camera.heading), fwdY = Math.cos(camera.heading);
  const rightX = Math.cos(camera.heading), rightY = -Math.sin(camera.heading);
  const grid = [];
  for (let i = 0; i < rowCount; i++) {
    const d = rows[i];
    const halfWidth = d * 1.25 + 120;
    const rowPoints = [];
    for (let j = 0; j < cols; j++) {
      const lat = -halfWidth + (2 * halfWidth * j) / (cols - 1);
      const wx = camera.cam.x + fwdX * d + rightX * lat;
      const wy = camera.cam.y + fwdY * d + rightY * lat;
      const h = heightAt(wx, wy);
      rowPoints.push({ wx, wy, h, p: project(camera, wx, wy, Math.max(h, 0)) });
    }
    grid.push(rowPoints);
  }
  // Painter: far rows first.
  for (let i = rowCount - 2; i >= 0; i--) {
    const fogT = clamp(Math.sqrt(rows[i] / 15500) * (0.52 + weather.fog * 1.25), 0, 0.93);
    for (let j = 0; j < cols - 1; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const avgH = (a.h + b.h + c.h + d.h) / 4;
      let colour;
      if (avgH < 0.5) {
        // Dusk sea as a continuous wash: depth gradient, copper sun-glitter
        // that fades in smoothly, and a pale foam lace at the waterline.
        const depthT = clamp(-avgH / 30, 0, 1);
        colour = mixColour([86, 110, 128], [38, 56, 98], depthT);
        const glitter = Math.sin(a.wx * 0.011 + a.wy * 0.017) * Math.sin(a.wx * 0.004 - a.wy * 0.009);
        colour = mixColour(colour, [222, 144, 94], clamp((glitter - 0.45) * 0.36, 0, 0.20));
        if (avgH > -2.2) colour = mixColour(colour, [238, 214, 178], clamp((avgH + 2.2) / 2.7, 0, 1) * 0.55);
      } else {
        const spacing = Math.max(30, rows[i + 1] - rows[i]);
        const slope = Math.abs(d.h - a.h) / spacing + Math.abs(b.h - a.h) / spacing;
        colour = terrainColour(avgH, slope, a.wx, a.wy);
        // Warm dusk light on west-facing ground, cool shade elsewhere.
        const westLight = clamp((a.h - b.h) / 60, -0.25, 0.4);
        colour = mixColour(colour, [255, 176, 110], Math.max(0, westLight));
        colour = mixColour(colour, [38, 44, 84], Math.max(0, -westLight) * 0.8);
      }
      // Barely-there dusk breathing per quad — texture, never checkerboard.
      const jitter = 0.988 + 0.024 * (0.5 + 0.5 * Math.sin(a.wx * 0.013 + a.wy * 0.021));
      colour = [colour[0] * jitter, colour[1] * jitter, colour[2] * jitter];
      colour = mixColour(colour, fogT > 0.6 ? HORIZON : FOG_COLOUR, fogT);
      ctx.fillStyle = css(colour);
      ctx.strokeStyle = css(colour); // seal quad seams: no grid lines
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

function drawTownLights(ctx, camera, flight) {
  for (let i = 0; i < STRIPS.length; i++) {
    const strip = STRIPS[i];
    if (Math.hypot(strip.x - flight.x, strip.y - flight.y) > 9500) continue;
    for (const light of townLights(i)) {
      const p = project(camera, light.x, light.y, light.h + 3);
      if (!p || p.x < -10 || p.x > VIEW_W + 10 || p.y < 0 || p.y > VIEW_H) continue;
      const size = clamp(p.scale * 2.4, 1, 4.5);
      ctx.fillStyle = light.warm > 0.4 ? "rgba(255,196,110,0.95)" : "rgba(255,230,180,0.9)";
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
  }
}

function stripCorners(strip) {
  const rad = (strip.heading * Math.PI) / 180;
  const ux = Math.sin(rad), uy = Math.cos(rad);
  const vx = Math.cos(rad), vy = -Math.sin(rad);
  const hl = RUNWAY_LENGTH / 2, hw = RUNWAY_WIDTH / 2;
  return [
    [strip.x - ux * hl - vx * hw, strip.y - uy * hl - vy * hw],
    [strip.x - ux * hl + vx * hw, strip.y - uy * hl + vy * hw],
    [strip.x + ux * hl + vx * hw, strip.y + uy * hl + vy * hw],
    [strip.x + ux * hl - vx * hw, strip.y + uy * hl - vy * hw],
  ];
}

function drawAirstrips(ctx, camera, flight, run, time) {
  // Far strips first so the lit beacon draws over them.
  const order = STRIPS.map((strip, index) => ({ strip, index, dist: Math.hypot(strip.x - flight.x, strip.y - flight.y) }))
    .filter((s) => s.dist < 14000)
    .sort((a, b) => b.dist - a.dist);
  for (const { strip, index, dist } of order) {
    const lit = index === run.litStrip && !run.finished;
    const corners = stripCorners(strip).map(([x, y]) => project(camera, x, y, heightAt(strip.x, strip.y) + 1.2));
    if (corners.some((p) => !p)) continue;
    ctx.fillStyle = lit ? "#4a4238" : "#3a3f4a";
    ctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
    // Centreline dashes + threshold bars.
    const rad = (strip.heading * Math.PI) / 180;
    const ux = Math.sin(rad), uy = Math.cos(rad);
    const elev = heightAt(strip.x, strip.y) + 1.6;
    ctx.strokeStyle = lit ? "rgba(255,226,160,0.95)" : "rgba(220,228,240,0.55)";
    ctx.lineWidth = clamp(900 / Math.max(300, dist), 1, 4);
    ctx.setLineDash([10, 12]);
    const a = project(camera, strip.x - ux * RUNWAY_LENGTH * 0.46, strip.y - uy * RUNWAY_LENGTH * 0.46, elev);
    const b = project(camera, strip.x + ux * RUNWAY_LENGTH * 0.46, strip.y + uy * RUNWAY_LENGTH * 0.46, elev);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.setLineDash([]);
    // Edge lights: amber and blazing when lit, sleepy blue when dark.
    const pulse = 0.75 + 0.25 * Math.sin(time * 5);
    for (let s = -1; s <= 1; s += 0.2) {
      for (const side of [-1, 1]) {
        const lx = strip.x + ux * s * RUNWAY_LENGTH * 0.5 + Math.cos(rad) * side * (RUNWAY_WIDTH / 2 + 4);
        const ly = strip.y + uy * s * RUNWAY_LENGTH * 0.5 - Math.sin(rad) * side * (RUNWAY_WIDTH / 2 + 4);
        const p = project(camera, lx, ly, elev + 1);
        if (!p) continue;
        const size = clamp(p.scale * (lit ? 3.4 : 2.2), 1.2, 7);
        ctx.fillStyle = lit ? `rgba(255,190,80,${pulse})` : "rgba(120,160,230,0.75)";
        ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill();
        if (lit) {
          ctx.fillStyle = "rgba(255,170,60,0.20)";
          ctx.beginPath(); ctx.arc(p.x, p.y, size * 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (lit) {
      drawApproachLights(ctx, camera, strip, flight, time);
      drawBeaconColumn(ctx, camera, strip, time);
    }
    if (dist < (lit ? 9000 : 5200)) {
      const label = project(camera, strip.x, strip.y, elev + (lit ? 150 : 60));
      if (label && (lit || (label.x > 250 && label.x < 1030))) {
        ctx.font = `700 ${lit ? 21 : 15}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(10,14,30,0.55)";
        const w = ctx.measureText(strip.name).width + 18;
        ctx.fillRect(label.x - w / 2, label.y - 22, w, 28);
        ctx.fillStyle = lit ? "#ffd98a" : "rgba(215,226,245,0.85)";
        ctx.fillText(lit ? "★ " + strip.name + " ★" : strip.name, label.x, label.y);
      }
    }
  }
}

function drawBeaconColumn(ctx, camera, strip, time) {
  const base = heightAt(strip.x, strip.y);
  const bottom = project(camera, strip.x, strip.y, base);
  const top = project(camera, strip.x, strip.y, base + 1150);
  if (!bottom || !top) return;
  const wBottom = clamp(bottom.scale * 40, 7, 130);
  const wTop = clamp(top.scale * 84, 9, 180);
  const flicker = 0.34 + 0.08 * Math.sin(time * 6.3);
  const grad = ctx.createLinearGradient(0, top.y, 0, bottom.y);
  grad.addColorStop(0, "rgba(255,190,90,0)");
  grad.addColorStop(0.75, `rgba(255,180,80,${flicker})`);
  grad.addColorStop(1, `rgba(255,210,120,${flicker + 0.22})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bottom.x - wBottom, bottom.y);
  ctx.lineTo(top.x - wTop, top.y);
  ctx.lineTo(top.x + wTop, top.y);
  ctx.lineTo(bottom.x + wBottom, bottom.y);
  ctx.closePath(); ctx.fill();
  // Expanding pulse rings on the ground around the lit strip.
  for (let i = 0; i < 2; i++) {
    const phase = (time * 0.45 + i * 0.5) % 1;
    const radius = 120 + phase * 620;
    ctx.strokeStyle = `rgba(255,200,100,${0.55 * (1 - phase)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let s = 0; s <= 28; s++) {
      const ang = (s / 28) * Math.PI * 2;
      const p = project(camera, strip.x + Math.cos(ang) * radius, strip.y + Math.sin(ang) * radius, base + 4);
      if (!p) continue;
      if (s === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

// Sequenced approach flashers running out from both thresholds of the lit
// strip, plus a 4-lamp PAPI beside the near threshold: white lamps = high,
// red = low, two-and-two = on the glidepath. The fair final, made visible.
function drawApproachLights(ctx, camera, strip, flight, time) {
  const rad = (strip.heading * Math.PI) / 180;
  const ux = Math.sin(rad), uy = Math.cos(rad);
  const vx = Math.cos(rad), vy = -Math.sin(rad);
  const elev = heightAt(strip.x, strip.y);
  for (const end of [-1, 1]) {
    for (let i = 1; i <= 9; i++) {
      const along = end * (RUNWAY_LENGTH / 2 + i * 105);
      const lx = strip.x + ux * along, ly = strip.y + uy * along;
      const p = project(camera, lx, ly, Math.max(heightAt(lx, ly), 0) + 3);
      if (!p) continue;
      // The flash runs toward the threshold, guiding the eye home.
      const chase = (time * 2.4 - i * 0.16) % 1;
      const bright = chase < 0.22 ? 1 : 0.38;
      const size = clamp(p.scale * 3.6, 1.4, 8) * (0.7 + bright * 0.6);
      ctx.fillStyle = `rgba(255,240,200,${0.35 + bright * 0.6})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,200,110,${bright * 0.30})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, size * 3, 0, Math.PI * 2); ctx.fill();
      if (i % 3 === 0) { // crossbar every third station
        for (const side of [-1, 1]) {
          const q = project(camera, lx + vx * side * 26, ly + vy * side * 26, Math.max(heightAt(lx, ly), 0) + 3);
          if (!q) continue;
          ctx.fillStyle = "rgba(255,226,170,0.85)";
          ctx.beginPath(); ctx.arc(q.x, q.y, size * 0.7, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  // PAPI: judge the player's glide angle to the near threshold.
  const dx = flight.x - strip.x, dy = flight.y - strip.y;
  const alongF = dx * ux + dy * uy, acrossF = dx * vx + dy * vy;
  const endSign = alongF >= 0 ? 1 : -1;
  const distToThreshold = Math.max(60, Math.abs(alongF) - RUNWAY_LENGTH / 2);
  const glideDeg = (Math.atan2(flight.z - elev, distToThreshold) * 180) / Math.PI;
  const whites = glideDeg > 4.2 ? 4 : glideDeg > 3.4 ? 3 : glideDeg > 2.6 ? 2 : glideDeg > 1.9 ? 1 : 0;
  const sideSign = acrossF >= 0 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const lx = strip.x + ux * endSign * (RUNWAY_LENGTH / 2 - 40) + vx * sideSign * (RUNWAY_WIDTH / 2 + 22 + i * 16);
    const ly = strip.y + uy * endSign * (RUNWAY_LENGTH / 2 - 40) + vy * sideSign * (RUNWAY_WIDTH / 2 + 22 + i * 16);
    const p = project(camera, lx, ly, elev + 4);
    if (!p) continue;
    const size = clamp(p.scale * 4.2, 1.6, 9);
    ctx.fillStyle = i < whites ? "rgba(255,248,225,0.98)" : "rgba(255,64,48,0.98)";
    ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < whites ? "rgba(255,240,200,0.25)" : "rgba(255,80,60,0.25)";
    ctx.beginPath(); ctx.arc(p.x, p.y, size * 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

// The other mail planes on their dusk circuits: small painted silhouettes
// with blinking nav lights and a callsign when close enough to matter.
function drawTraffic(ctx, camera, flight, time) {
  const planes = trafficAt(time)
    .map((p) => ({ ...p, dist: Math.hypot(p.x - flight.x, p.y - flight.y) }))
    .filter((p) => p.dist < 9000)
    .sort((a, b) => b.dist - a.dist);
  for (const plane of planes) {
    const p = project(camera, plane.x, plane.y, plane.z);
    if (!p || p.x < -60 || p.x > VIEW_W + 60 || p.y < -40 || p.y > VIEW_H + 40) continue;
    const s = clamp(p.scale * 17, 2.5, 54); // half wingspan in px
    let rel = plane.heading - flight.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const foreshorten = Math.abs(Math.cos(rel)); // head-on = narrow, abeam = full span
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(rel) * 0.35);
    ctx.fillStyle = plane.wing;
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.10); ctx.lineTo(-s * 0.18, -s * 0.16);
    ctx.lineTo(s * 0.18, -s * 0.16); ctx.lineTo(s, s * 0.10);
    ctx.lineTo(s * 0.9, s * 0.26); ctx.lineTo(-s * 0.9, s * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = plane.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, s * 0.16 * (0.4 + foreshorten)), s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = plane.wing;
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, s * 0.52); ctx.lineTo(s * 0.42, s * 0.52);
    ctx.lineTo(s * 0.3, s * 0.66); ctx.lineTo(-s * 0.3, s * 0.66);
    ctx.closePath(); ctx.fill();
    const blink = Math.sin(time * 4.4 + plane.x * 0.01) > 0.2 ? 1 : 0.3;
    navLight(ctx, -s, s * 0.16, "#ff4444", blink);
    navLight(ctx, s, s * 0.16, "#3dff7a", blink);
    ctx.restore();
    if (plane.dist < 2600 && s > 7) {
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10,14,30,0.55)";
      const w = ctx.measureText(plane.callsign).width + 14;
      ctx.fillRect(p.x - w / 2, p.y - s - 24, w, 20);
      ctx.fillStyle = "#cfe4ff";
      ctx.fillText(plane.callsign, p.x, p.y - s - 9);
    }
  }
}

function drawStormRings(ctx, camera, run, time) {
  for (const ring of run.rings) {
    if (ring.taken) continue;
    const p = project(camera, ring.x, ring.y, ring.z);
    if (!p || p.depth > 9000) continue;
    const radiusPx = clamp(ring.radius * p.scale, 4, 330);
    const spin = time * 1.6;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = "rgba(255,170,60,0.28)";
    ctx.lineWidth = clamp(radiusPx * 0.30, 2, 26);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffc65e";
    ctx.lineWidth = clamp(radiusPx * 0.13, 1.5, 13);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#fff3d0";
    ctx.lineWidth = clamp(radiusPx * 0.045, 1, 5);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx * 0.93, spin, spin + 4.2); ctx.stroke();
    // Chevron markers around the rim.
    ctx.fillStyle = "#ffe2a0";
    for (let i = 0; i < 8; i++) {
      const ang = spin * 0.5 + (i / 8) * Math.PI * 2;
      const cx = Math.cos(ang) * radiusPx, cy = Math.sin(ang) * radiusPx;
      ctx.beginPath(); ctx.arc(cx, cy, clamp(radiusPx * 0.07, 1.5, 8), 0, Math.PI * 2); ctx.fill();
    }
    if (radiusPx > 26) {
      ctx.font = "800 19px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff0c8";
      ctx.fillText("+12s", 0, -radiusPx - 12);
    }
    ctx.restore();
  }
}

function drawClouds(ctx, camera, flight, weather, time) {
  const count = Math.round(10 + weather.cloud * 26);
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const seed = i * 7919;
    const cx = ((seed * 37) % 26000) - 13000 + Math.sin(time * 0.01 + i) * 300;
    const cy = ((seed * 91) % 20000) - 10000;
    const cz = 620 + ((seed * 13) % 700);
    const dist = Math.hypot(cx - flight.x, cy - flight.y);
    if (dist > 15000) continue;
    const p = project(camera, cx, cy, cz);
    if (!p) continue;
    puffs.push({ p, seed, dist });
  }
  puffs.sort((a, b) => b.dist - a.dist);
  for (const { p, seed } of puffs) {
    const w = clamp(p.scale * 520, 30, 620);
    const hgt = w * 0.24;
    const warm = 0.5 + ((seed % 10) / 20);
    ctx.fillStyle = `rgba(${150 + warm * 80 | 0},${105 + warm * 45 | 0},${130 | 0},0.33)`;
    for (let k = 0; k < 5; k++) {
      const ox = (k - 2) * w * 0.22;
      const oy = Math.sin(seed + k * 2.1) * hgt * 0.35;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, w * (0.30 - Math.abs(k - 2) * 0.05), hgt * (0.75 - Math.abs(k - 2) * 0.12), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,190,130,0.20)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + hgt * 0.34, w * 0.42, hgt * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlaneShadow(ctx, camera, flight) {
  const groundH = Math.max(heightAt(flight.x, flight.y), 0);
  const agl = flight.z - groundH;
  if (agl > 700) return;
  const p = project(camera, flight.x + 14, flight.y - 8, groundH + 1);
  if (!p) return;
  const size = clamp(p.scale * 15, 6, 130) * (1 + agl / 900);
  ctx.fillStyle = `rgba(8,10,26,${clamp(0.42 - agl / 1600, 0.05, 0.42)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, size * 1.5, size * 0.42, -flight.roll * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// The mail plane from behind-above: built, painted, lit, and clearly flown.
function drawMailPlane(ctx, flight, time) {
  const plane = flight.plane;
  const cx = VIEW_W / 2;
  const cy = VIEW_H * 0.635 + flight.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.78);
  const S = 1.0;
  // Exhaust puffs trailing from the cowl.
  for (let i = 0; i < 6; i++) {
    const t = ((time * 2.2 + i / 6) % 1);
    ctx.fillStyle = `rgba(230,225,235,${0.20 * (1 - t)})`;
    ctx.beginPath();
    ctx.ellipse(26 + t * 30, 34 + t * 66, 7 + t * 17, 5 + t * 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Main wing (behind fuselage), with ailerons and tip stripes.
  const wingGrad = ctx.createLinearGradient(-215, 0, 215, 0);
  wingGrad.addColorStop(0, shade(plane.wing, -34));
  wingGrad.addColorStop(0.5, plane.wing);
  wingGrad.addColorStop(1, shade(plane.wing, -34));
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-218 * S, 6); ctx.lineTo(-52, -16); ctx.lineTo(52, -16); ctx.lineTo(218, 6);
  ctx.lineTo(206, 30); ctx.lineTo(52, 16); ctx.lineTo(-52, 16); ctx.lineTo(-206, 30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,16,30,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-206, 24); ctx.lineTo(-70, 10); ctx.moveTo(206, 24); ctx.lineTo(70, 10); ctx.stroke();
  ctx.fillStyle = plane.accent;
  ctx.fillRect(-218, 2, 26, 24); ctx.fillRect(192, 2, 26, 24);
  if (flight.flaps) {
    ctx.fillStyle = shade(plane.wing, -52);
    ctx.fillRect(-120, 20, 62, 15); ctx.fillRect(58, 20, 62, 15);
  }
  // Tailplane + fin.
  ctx.fillStyle = plane.wing;
  ctx.beginPath();
  ctx.moveTo(-86, 96); ctx.lineTo(-16, 84); ctx.lineTo(16, 84); ctx.lineTo(86, 96);
  ctx.lineTo(78, 112); ctx.lineTo(-78, 112); ctx.closePath(); ctx.fill();
  ctx.fillStyle = plane.accent;
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(0, 18); ctx.lineTo(9, 58); ctx.lineTo(13, 104); ctx.lineTo(-13, 104);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff6e0";
  ctx.font = "800 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("✉", 0, 92);
  // Fuselage: tapered body with dusk shading and a mail stripe.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, shade(plane.body, -58));
  bodyGrad.addColorStop(0.38, plane.body);
  bodyGrad.addColorStop(0.62, shade(plane.body, 22));
  bodyGrad.addColorStop(1, shade(plane.body, -48));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(34, -112, 46, -70, 44, -18);
  ctx.bezierCurveTo(42, 38, 26, 84, 13, 112);
  ctx.lineTo(-13, 112);
  ctx.bezierCurveTo(-26, 84, -42, 38, -44, -18);
  ctx.bezierCurveTo(-46, -70, -34, -112, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = plane.accent;
  ctx.beginPath();
  ctx.moveTo(-44, 22); ctx.lineTo(44, 22); ctx.lineTo(40, 44); ctx.lineTo(-40, 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,246,224,0.95)";
  ctx.font = "800 10px system-ui, sans-serif";
  ctx.fillText("EMBERPOST", 0, 36);
  // Canopy glass with sky reflection.
  const glass = ctx.createLinearGradient(0, -92, 0, -30);
  glass.addColorStop(0, "#bfe0f2"); glass.addColorStop(0.5, "#3d6a92"); glass.addColorStop(1, "#1d3350");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(24, -92, 30, -62, 27, -34);
  ctx.lineTo(-27, -34);
  ctx.bezierCurveTo(-30, -62, -24, -92, 0, -96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,200,140,0.55)";
  ctx.beginPath(); ctx.ellipse(-9, -72, 9, 22, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(16,20,36,0.6)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -34); ctx.stroke();
  // Engine cowl + spinning propeller disc.
  ctx.fillStyle = shade(plane.accent, -18);
  ctx.beginPath(); ctx.ellipse(0, -112, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
  const propBlur = flight.engineOut ? 0.05 : 0.16 + flight.throttle * 0.14;
  ctx.fillStyle = `rgba(30,28,40,${propBlur})`;
  ctx.beginPath(); ctx.ellipse(0, -124, 96, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(240,235,225,${propBlur + 0.25})`; ctx.lineWidth = 3;
  const bladeAngle = time * (flight.engineOut ? 3 : 46);
  for (let i = 0; i < 2; i++) {
    const a = bladeAngle + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -92, -124 + Math.sin(a) * 13);
    ctx.lineTo(Math.cos(a) * 92, -124 + Math.sin(a) * -13);
    ctx.stroke();
  }
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(0, -124, 8, 0, Math.PI * 2); ctx.fill();
  // Landing gear legs and wheels (fixed gear, mail-plane honest).
  ctx.strokeStyle = "#22263a"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-52, 66); ctx.moveTo(30, 30); ctx.lineTo(52, 66); ctx.stroke();
  ctx.fillStyle = "#151826";
  for (const gx of [-56, 56]) {
    ctx.beginPath(); ctx.ellipse(gx, 74, 11, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c8ccd8";
    ctx.beginPath(); ctx.arc(gx, 74, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#151826";
  }
  // Navigation lights: red left, green right, white strobe on the tail.
  const blink = Math.sin(time * 4.4) > 0.25;
  navLight(ctx, -216, 14, "#ff4444", blink ? 1 : 0.35);
  navLight(ctx, 216, 14, "#3dff7a", blink ? 1 : 0.35);
  navLight(ctx, 0, 112, "#ffffff", Math.sin(time * 7.1) > 0.82 ? 1 : 0.12);
  // Damage smoke when the hull is hurting.
  if (flight.damage > flight.plane.hull * 0.45) {
    for (let i = 0; i < 7; i++) {
      const t = ((time * 1.5 + i / 7) % 1);
      ctx.fillStyle = `rgba(40,38,48,${0.34 * (1 - t)})`;
      ctx.beginPath();
      ctx.ellipse(8 + t * 46, -96 + t * 120, 10 + t * 26, 8 + t * 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function navLight(ctx, x, y, colour, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = alpha * 0.28;
  ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amount, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amount, 0, 255);
  const b = clamp((n & 0xff) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Cockpit: windshield frame, cowl, and a lit six-gauge panel.
function drawCockpit(ctx, flight, run, time) {
  const plane = flight.plane;
  // Cowl nose over the bottom centre.
  const cowl = ctx.createLinearGradient(0, 520, 0, 720);
  cowl.addColorStop(0, shade(plane.accent, 14));
  cowl.addColorStop(1, shade(plane.accent, -46));
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(470, 720); ctx.quadraticCurveTo(520, 548, 640, 540);
  ctx.quadraticCurveTo(760, 548, 810, 720); ctx.closePath(); ctx.fill();
  const propBlur = flight.engineOut ? 0.04 : 0.13 + flight.throttle * 0.1;
  ctx.fillStyle = `rgba(28,26,38,${propBlur})`;
  ctx.beginPath(); ctx.ellipse(640, 536, 230, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Windshield pillars.
  ctx.fillStyle = "#141a2e";
  ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(0, 300); ctx.lineTo(150, 470); ctx.lineTo(300, 720); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1280, 720); ctx.lineTo(1280, 300); ctx.lineTo(1130, 470); ctx.lineTo(980, 720); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 34);
  ctx.fillRect(628, 34, 24, 120);
  // Instrument panel.
  const panel = ctx.createLinearGradient(0, 556, 0, 720);
  panel.addColorStop(0, "#232a44"); panel.addColorStop(1, "#11162a");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(240, 720); ctx.lineTo(300, 566); ctx.lineTo(980, 566); ctx.lineTo(1040, 720);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,110,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(300, 566); ctx.lineTo(980, 566); ctx.stroke();
  const speedKt = flight.speed * 1.944;
  const altFt = flight.z * 3.281;
  drawGauge(ctx, 392, 648, 52, "SPEED kt", speedKt / (plane.topSpeed * 2.6), Math.round(speedKt));
  drawGauge(ctx, 516, 648, 52, "ALT ft", (altFt % 10000) / 10000, Math.round(altFt));
  drawAttitudeGauge(ctx, 640, 640, 58, flight);
  drawGauge(ctx, 764, 648, 52, "CLIMB", 0.5 + flight.vspeed / 40, (flight.vspeed >= 0 ? "+" : "") + flight.vspeed.toFixed(0));
  drawGauge(ctx, 888, 648, 52, "FUEL", flight.fuel / plane.fuelCap, Math.round(flight.fuel));
  // Throttle quadrant + beacon lamp on the panel.
  ctx.fillStyle = "#0c1020"; ctx.fillRect(958, 596, 26, 104);
  ctx.fillStyle = "#e4572e";
  ctx.fillRect(952, 596 + (1 - flight.throttle) * 96, 38, 12);
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98a"; ctx.fillText("THR", 971, 590);
  const lampOn = Math.sin(time * 5) > -0.2;
  ctx.fillStyle = lampOn ? "#ffb84d" : "#6a4a22";
  ctx.beginPath(); ctx.arc(312, 598, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd98a"; ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText("BEACON LIT", 312, 628);
  ctx.font = "800 10px system-ui, sans-serif";
  ctx.fillText(STRIPS[run.litStrip].name, 312, 644);
}

function drawGauge(ctx, x, y, radius, label, fraction, valueText) {
  ctx.fillStyle = "#0a0e1e";
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.75)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = "rgba(240,230,210,0.8)"; ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * radius * 0.78, y + Math.sin(a) * radius * 0.78);
    ctx.lineTo(x + Math.cos(a) * radius * 0.92, y + Math.sin(a) * radius * 0.92);
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * radius * 0.8, y + Math.sin(needle) * radius * 0.8); ctx.stroke();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = "800 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#fff3d8"; ctx.fillText(String(valueText), x, y + radius * 0.52);
  ctx.font = "700 11px system-ui, sans-serif"; ctx.fillStyle = "#c9b48a";
  ctx.fillText(label, x, y + radius * 0.78);
}

function drawAttitudeGauge(ctx, x, y, radius, flight) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-flight.roll);
  const pitchPx = flight.pitch * 90;
  ctx.fillStyle = "#3d6a92"; ctx.fillRect(-radius, -radius + pitchPx, radius * 2, radius);
  ctx.fillStyle = "#7a5230"; ctx.fillRect(-radius, pitchPx, radius * 2, radius);
  ctx.fillStyle = "#ffd98a"; ctx.fillRect(-radius, pitchPx - 2, radius * 2, 4);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,214,150,0.85)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#fff3d8"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 34, y); ctx.lineTo(x - 10, y); ctx.lineTo(x, y + 8); ctx.lineTo(x + 10, y); ctx.lineTo(x + 34, y);
  ctx.stroke();
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  grad.addColorStop(0, "rgba(10,8,24,0)");
  grad.addColorStop(1, "rgba(10,8,24,0.38)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
