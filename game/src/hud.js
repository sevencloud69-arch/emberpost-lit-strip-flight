// Flight HUD: compass tape, altitude/speed tapes, mission banner with the
// lit-strip countdown, fuel/hull/throttle bars, archipelago minimap with all
// 24 strips, target arrow, wind readout and warnings. Readable at thumbnail.
import { STRIPS, WORLD } from "./config.js";
import { headingDegrees, clamp } from "./physics.js";
import { objectiveText, distanceToLitStrip, bearingToLitStrip } from "./missions.js";
import { VIEW_W, VIEW_H } from "./render.js";
import { trafficAt, towerCallout } from "./traffic.js";

const PANEL = "rgba(10,14,32,0.62)";
const INK = "#fff3d8";
const AMBER = "#ffb84d";

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,110,0.35)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

export function drawHud(ctx, game) {
  const { flight, run, time } = game;
  drawCompassTape(ctx, flight, run);
  drawMissionBanner(ctx, flight, run, time);
  drawSpeedTape(ctx, flight);
  drawAltitudeTape(ctx, flight);
  if (game.view !== "cockpit") { drawBottomBars(ctx, flight, run); drawMinimap(ctx, flight, run, time); }
  drawTargetArrow(ctx, flight, run);
  drawWarnings(ctx, flight, run, time);
  if (game.view !== "cockpit") drawTowerStrip(ctx, flight, run, time);
  if (game.message && time < game.messageUntil) drawToast(ctx, game.message);
}

function drawCompassTape(ctx, flight, run) {
  const heading = headingDegrees(flight);
  const cx = VIEW_W / 2, w = 460;
  panel(ctx, cx - w / 2, 12, w, 46);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - w / 2 + 4, 14, w - 8, 42); ctx.clip();
  ctx.textAlign = "center";
  for (let deg = -60; deg <= 60; deg += 5) {
    const mark = ((Math.round((heading + deg) / 5) * 5) % 360 + 360) % 360;
    const offset = ((mark - heading + 540) % 360) - 180;
    const x = cx + offset * 3.6;
    if (mark % 30 === 0) {
      const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[mark] || String(mark / 10).padStart(2, "0");
      ctx.font = "800 19px system-ui, sans-serif";
      ctx.fillStyle = mark % 90 === 0 ? AMBER : INK;
      ctx.fillText(label, x, 38);
      ctx.fillRect(x - 1, 42, 2, 9);
    } else {
      ctx.fillStyle = "rgba(255,243,216,0.6)";
      ctx.fillRect(x - 1, 44, 2, 7);
    }
  }
  // Lit-strip bearing diamond on the tape.
  const bearing = bearingToLitStrip(run, flight.x, flight.y);
  const rel = ((bearing - heading + 540) % 360) - 180;
  if (Math.abs(rel) < 62) {
    const x = cx + rel * 3.6;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(x, 14); ctx.lineTo(x + 8, 24); ctx.lineTo(x, 34); ctx.lineTo(x - 8, 24);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 9, 58); ctx.lineTo(cx + 9, 58); ctx.lineTo(cx, 70);
  ctx.closePath(); ctx.fill();
  ctx.font = "800 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.fillText("HDG " + String(Math.round(heading)).padStart(3, "0") + "°", cx, 92);
}

function drawMissionBanner(ctx, flight, run, time) {
  const distKm = (distanceToLitStrip(run, flight.x, flight.y) / 1000).toFixed(1);
  panel(ctx, VIEW_W / 2 - 330, 100, 660, 58);
  ctx.textAlign = "center";
  ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText("✉ " + objectiveText(run), VIEW_W / 2, 128);
  const urgent = run.beaconLeft < 20;
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.fillStyle = urgent && Math.sin(time * 8) > 0 ? "#ff7a5c" : INK;
  ctx.fillText(
    `${distKm} km · beacon moves in ${formatClock(run.beaconLeft)} · parcels ${run.delivered}/${run.route.parcels} aboard ${run.aboard}`,
    VIEW_W / 2, 151);
  // Score + route clock, top corners.
  panel(ctx, 16, 12, 196, 74);
  ctx.textAlign = "left";
  ctx.font = "700 14px system-ui, sans-serif"; ctx.fillStyle = "#c9b48a";
  ctx.fillText(run.route.name, 30, 36);
  ctx.font = "800 27px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText(run.score.toLocaleString("en-US"), 30, 66);
  panel(ctx, VIEW_W - 212, 12, 196, 74);
  ctx.textAlign = "right";
  ctx.font = "700 14px system-ui, sans-serif"; ctx.fillStyle = "#c9b48a";
  ctx.fillText("DUSK LEFT · " + run.weather.name, VIEW_W - 30, 36);
  ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillStyle = run.timeLeft < 60 ? "#ff7a5c" : INK;
  ctx.fillText(formatClock(run.timeLeft), VIEW_W - 30, 66);
}

function tape(ctx, x, title, value, unit, step, format) {
  const y0 = 210, h = 288, cy = y0 + h / 2;
  panel(ctx, x, y0, 104, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y0 + 30, 98, h - 40); ctx.clip();
  ctx.textAlign = "center";
  const base = Math.round(value / step) * step;
  for (let k = -6; k <= 6; k++) {
    const mark = base + k * step;
    if (mark < 0) continue;
    const y = cy - (mark - value) * (46 / step);
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,243,216,0.75)";
    ctx.fillText(format(mark), x + 52, y + 6);
    ctx.fillRect(x + 8, y - 1, 14, 2);
    ctx.fillRect(x + 82, y - 1, 14, 2);
  }
  ctx.restore();
  ctx.font = "800 14px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#c9b48a";
  ctx.fillText(title, x + 52, y0 + 22);
  // Current value lozenge.
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 8, cy - 21, 88, 42, 8); ctx.fill();
  ctx.fillStyle = "#241a08";
  ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText(format(value), x + 52, cy + 2);
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.fillText(unit, x + 52, cy + 17);
}

function drawSpeedTape(ctx, flight) {
  tape(ctx, 16, "SPEED", flight.speed * 1.944, "knots", 20, (v) => String(Math.round(v)));
  const stallKt = Math.round(flight.plane.stallSpeed * 1.944);
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = flight.stalled ? "#ff7a5c" : "#c9b48a";
  ctx.fillText("stall " + stallKt + " kt", 68, 520);
}

function drawAltitudeTape(ctx, flight) {
  tape(ctx, VIEW_W - 120, "ALTITUDE", flight.z * 3.281, "feet", 500, (v) => Math.round(v).toLocaleString("en-US"));
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = flight.vspeed < -6 ? "#ff7a5c" : "#c9b48a";
  const vs = Math.round(flight.vspeed * 196.85);
  ctx.fillText((vs >= 0 ? "▲ " : "▼ ") + Math.abs(vs) + " ft/min", VIEW_W - 68, 520);
}

function bar(ctx, x, y, w, label, fraction, colour, text) {
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillStyle = "#c9b48a";
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 15, 7); ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y, w * clamp(fraction, 0, 1), 15, 7); ctx.fill();
  }
  ctx.font = "800 14px system-ui, sans-serif"; ctx.textAlign = "right";
  ctx.fillStyle = INK;
  ctx.fillText(text, x + w, y - 5);
}

function drawBottomBars(ctx, flight, run) {
  panel(ctx, 16, VIEW_H - 128, 300, 112);
  const fuelFrac = flight.fuel / flight.plane.fuelCap;
  bar(ctx, 32, VIEW_H - 92, 268, "FUEL", fuelFrac, fuelFrac < 0.22 ? "#ff7a5c" : "#f2c14e", Math.round(flight.fuel) + " gal");
  const hullFrac = 1 - flight.damage / flight.plane.hull;
  bar(ctx, 32, VIEW_H - 58, 268, "HULL", hullFrac, hullFrac < 0.35 ? "#ff7a5c" : "#7fc97f", Math.round(hullFrac * 100) + "%");
  bar(ctx, 32, VIEW_H - 24, 268, "THROTTLE", flight.throttle, "#e4572e", Math.round(flight.throttle * 100) + "%" + (flight.flaps ? " · FLAPS" : ""));
  // Wind readout beside the bars.
  ctx.font = "700 14px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillStyle = INK;
  const w = run.weather;
  ctx.fillText(`WIND ${Math.round(w.wind * 1.944)} kt from ${String(w.windFrom).padStart(3, "0")}°`, 332, VIEW_H - 92);
  ctx.fillStyle = "#c9b48a";
  ctx.fillText(w.note, 332, VIEW_H - 70);
  ctx.fillText(flight.plane.name + " · " + flight.plane.role, 332, VIEW_H - 48);
}

function drawMinimap(ctx, flight, run, time) {
  const w = 252, h = 172, x = VIEW_W - w - 16, y = VIEW_H - h - 16;
  panel(ctx, x, y, w, h);
  ctx.font = "800 13px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillStyle = "#c9b48a";
  ctx.fillText("ARCHIPELAGO · 24 STRIPS", x + 12, y + 20);
  const mapX = (wx) => x + 14 + ((wx + WORLD.halfX) / (WORLD.halfX * 2)) * (w - 28);
  const mapY = (wy) => y + h - 14 - ((wy + WORLD.halfY) / (WORLD.halfY * 2)) * (h - 48);
  // Island blobs under the strip dots.
  for (const strip of STRIPS) {
    ctx.fillStyle = "rgba(96,138,92,0.42)";
    ctx.beginPath();
    ctx.ellipse(mapX(strip.x), mapY(strip.y), strip.radius / 175, strip.radius / 245, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const ring of run.rings) {
    if (ring.taken) continue;
    ctx.strokeStyle = "#ffc65e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.y), 5, 0, Math.PI * 2); ctx.stroke();
  }
  STRIPS.forEach((strip, index) => {
    const sx = mapX(strip.x), sy = mapY(strip.y);
    if (index === run.litStrip) {
      const pulse = 7 + Math.sin(time * 6) * 2.5;
      ctx.fillStyle = "rgba(255,190,80,0.35)";
      ctx.beginPath(); ctx.arc(sx, sy, pulse + 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.font = "800 17px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("★", sx, sy + 6);
    } else {
      ctx.fillStyle = "rgba(190,210,240,0.9)";
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    }
  });
  // Dashed course line to the lit strip.
  const lit = STRIPS[run.litStrip];
  ctx.strokeStyle = "rgba(255,209,102,0.75)"; ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(mapX(flight.x), mapY(flight.y)); ctx.lineTo(mapX(lit.x), mapY(lit.y)); ctx.stroke();
  ctx.setLineDash([]);
  // Traffic on the dusk circuits, as small blue chevrons.
  for (const plane of trafficAt(time)) {
    ctx.save();
    ctx.translate(mapX(plane.x), mapY(plane.y));
    ctx.rotate(plane.heading);
    ctx.fillStyle = "rgba(140,190,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Plane arrow.
  ctx.save();
  ctx.translate(mapX(flight.x), mapY(flight.y));
  ctx.rotate(flight.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTargetArrow(ctx, flight, run) {
  const heading = headingDegrees(flight);
  const bearing = bearingToLitStrip(run, flight.x, flight.y);
  const rel = ((bearing - heading + 540) % 360) - 180;
  if (Math.abs(rel) < 14) return; // beacon column is in view already
  const angle = (rel * Math.PI) / 180;
  const cx = VIEW_W / 2 + Math.sin(angle) * 300;
  const cy = 250 - Math.cos(angle) * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(255,190,80,0.92)";
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(17, 12); ctx.lineTo(0, 4); ctx.lineTo(-17, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = "800 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText(STRIPS[run.litStrip].name, cx, cy + 38);
}

function drawWarnings(ctx, flight, run, time) {
  const warnings = [];
  if (flight.stalled) warnings.push("⚠ STALL — nose down, add power");
  if (flight.engineOut) warnings.push("⚠ ENGINE OUT — glide to a strip");
  else if (flight.fuel < flight.plane.fuelCap * 0.18) warnings.push("⚠ LOW FUEL — land anywhere to refuel");
  if (flight.damage > flight.plane.hull * 0.65) warnings.push("⚠ HULL CRITICAL — land gently");
  if (run.beaconLeft < 15 && !run.finished) warnings.push("⚠ BEACON MOVING SOON");
  ctx.textAlign = "center";
  warnings.forEach((text, i) => {
    if (Math.sin(time * 7 + i) < -0.55) return;
    const y = 196 + i * 36;
    ctx.font = "800 21px system-ui, sans-serif";
    const w = ctx.measureText(text).width + 34;
    ctx.fillStyle = "rgba(120,26,16,0.78)";
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, y - 25, w, 34, 9); ctx.fill();
    ctx.fillStyle = "#ffe3d8";
    ctx.fillText(text, VIEW_W / 2, y);
  });
}

// Tower radio strip: clearances, lamp countdowns and traffic warnings from
// the beacon keeper, in a slim panel above the toast line.
function drawTowerStrip(ctx, flight, run, time) {
  const text = "📻 " + towerCallout(time, flight, run);
  ctx.font = "700 16px system-ui, sans-serif";
  const w = Math.min(760, ctx.measureText(text).width + 36);
  const x = VIEW_W / 2 - w / 2, y = 486;
  ctx.fillStyle = "rgba(10,18,36,0.72)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 34, 9); ctx.fill();
  ctx.strokeStyle = "rgba(140,190,255,0.45)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, 34, 9); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#cfe4ff";
  ctx.fillText(text, VIEW_W / 2, y + 22, w - 24);
}

function drawToast(ctx, message) {
  ctx.font = "800 25px system-ui, sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(message).width + 44;
  ctx.fillStyle = "rgba(16,40,28,0.82)";
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, 532, w, 44, 12); ctx.fill();
  ctx.strokeStyle = "rgba(150,255,190,0.5)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, 532, w, 44, 12); ctx.stroke();
  ctx.fillStyle = "#d8ffe6";
  ctx.fillText(message, VIEW_W / 2, 562);
}
