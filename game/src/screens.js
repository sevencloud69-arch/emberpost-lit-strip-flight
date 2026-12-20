// Title / briefing / help / victory / defeat screens, drawn over the live
// dusk scene so the archipelago is always behind the paperwork.
import { PLANES, ROUTES, WEATHERS, STRIPS, TOTAL_PARCELS, GAME_TAGLINE } from "./config.js";
import { starRating } from "./missions.js";
import { formatClock } from "./hud.js";
import { VIEW_W, VIEW_H } from "./render.js";

const INK = "#fff3d8";
const AMBER = "#ffb84d";

function dimBackdrop(ctx, alpha) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, `rgba(10,12,34,${alpha})`);
  grad.addColorStop(1, `rgba(24,12,30,${alpha + 0.14})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function card(ctx, x, y, w, h, selected) {
  ctx.fillStyle = selected ? "rgba(64,44,20,0.88)" : "rgba(12,16,38,0.78)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = selected ? AMBER : "rgba(255,196,110,0.28)";
  ctx.lineWidth = selected ? 2.5 : 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
}

export function drawTitle(ctx, selection, time) {
  dimBackdrop(ctx, 0.42);
  ctx.textAlign = "center";
  ctx.font = "900 92px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "rgba(20,10,20,0.55)";
  ctx.fillText("EMBERPOST", VIEW_W / 2 + 4, 108);
  const titleGrad = ctx.createLinearGradient(0, 30, 0, 112);
  titleGrad.addColorStop(0, "#ffe9b8");
  titleGrad.addColorStop(1, "#f08a4b");
  ctx.fillStyle = titleGrad;
  ctx.fillText("EMBERPOST", VIEW_W / 2, 104);
  ctx.font = "italic 700 24px Georgia, serif";
  ctx.fillStyle = INK;
  ctx.fillText("✉ " + GAME_TAGLINE + " ✉", VIEW_W / 2, 142);
  const chips = [`${STRIPS.length} island strips`, `${ROUTES.length} dusk routes`, `${TOTAL_PARCELS} parcels`,
    `${WEATHERS.length} weathers`, `${PLANES.length} mail planes`, "5 traffic planes", "1 lit beacon"];
  ctx.font = "800 17px system-ui, sans-serif";
  const chipWidths = chips.map((c) => ctx.measureText(c).width + 30);
  let chipX = VIEW_W / 2 - chipWidths.reduce((a, b) => a + b + 10, -10) / 2;
  chips.forEach((chip, i) => {
    ctx.fillStyle = "rgba(12,16,38,0.8)";
    ctx.beginPath(); ctx.roundRect(chipX, 158, chipWidths[i], 34, 17); ctx.fill();
    ctx.strokeStyle = "rgba(255,196,110,0.55)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(chipX, 158, chipWidths[i], 34, 17); ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.fillText(chip, chipX + chipWidths[i] / 2, 181);
    chipX += chipWidths[i] + 10;
  });

  drawPlanePicker(ctx, selection.plane);
  drawRoutePicker(ctx, selection.route);

  ctx.textAlign = "center";
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillStyle = `rgba(255,214,130,${pulse})`;
  ctx.fillText("ENTER — take off into the dusk", VIEW_W / 2, 678);
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,243,216,0.85)";
  ctx.fillText("←/→ choose plane · ↑/↓ choose route · W/S pitch · A/D bank · SHIFT/CTRL throttle · F flaps · C cockpit · H help · mouse steers too",
    VIEW_W / 2, 696);
}

function drawPlanePicker(ctx, selected) {
  const x = 36, y = 212, w = 566;
  ctx.textAlign = "left";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText("CHOOSE YOUR MAIL PLANE", x + 4, y - 8);
  PLANES.forEach((plane, i) => {
    const cy = y + i * 66;
    card(ctx, x, cy, w, 58, i === selected);
    // Paint chip in the plane's own colours.
    ctx.fillStyle = plane.wing;
    ctx.beginPath(); ctx.roundRect(x + 12, cy + 12, 58, 34, 8); ctx.fill();
    ctx.fillStyle = plane.body;
    ctx.beginPath(); ctx.ellipse(x + 41, cy + 29, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = plane.accent;
    ctx.fillRect(x + 36, cy + 14, 10, 30);
    ctx.font = "800 19px system-ui, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(plane.name, x + 84, cy + 25);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "#c9b48a";
    ctx.fillText(plane.role + " · cargo " + plane.cargo + " · stall " + Math.round(plane.stallSpeed * 1.944) + " kt", x + 84, cy + 45);
    statBar(ctx, x + 356, cy + 14, "SPD", plane.topSpeed / 130);
    statBar(ctx, x + 356, cy + 32, "TURN", plane.turnRate / 1.35);
    statBar(ctx, x + 462, cy + 14, "FUEL", plane.fuelCap / 170);
    statBar(ctx, x + 462, cy + 32, "HULL", plane.hull / 150);
  });
  const plane = PLANES[selected];
  ctx.font = "italic 600 15px Georgia, serif";
  ctx.fillStyle = "rgba(255,243,216,0.9)";
  ctx.fillText("“" + plane.blurb + "”", x + 4, y + 6 * 66 + 22);
}

function statBar(ctx, x, y, label, fraction) {
  ctx.font = "700 10px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillStyle = "#c9b48a";
  ctx.fillText(label, x, y + 9);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(x + 34, y, 58, 9);
  ctx.fillStyle = AMBER;
  ctx.fillRect(x + 34, y, 58 * Math.min(1, fraction), 9);
}

function drawRoutePicker(ctx, selected) {
  const x = 642, y = 212, w = 602;
  ctx.textAlign = "left";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText("TONIGHT'S ROUTES — deliver before full dark", x + 4, y - 8);
  ROUTES.forEach((route, i) => {
    const col = i < 6 ? 0 : 1;
    const row = i % 6;
    const cx = x + col * 306, cy = y + row * 66;
    card(ctx, cx, cy, 296, 58, i === selected);
    ctx.font = "800 16px system-ui, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(`${i + 1}. ${route.name}`, cx + 12, cy + 23);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "#c9b48a";
    ctx.fillText(`✉ ${route.parcels} · ${route.minutes} min · ${route.rings} rings`, cx + 12, cy + 43);
    ctx.textAlign = "right";
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillStyle = "#ffd166";
    ctx.fillText("$" + route.pay, cx + 284, cy + 23);
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillStyle = "#9fb4d8";
    ctx.fillText(WEATHERS[route.weather].name, cx + 284, cy + 43);
    ctx.textAlign = "left";
  });
  const route = ROUTES[selected];
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,243,216,0.92)";
  ctx.fillText(`Briefing: lift from ${STRIPS[route.start].name}. The beacon lights one strip at a time for 95 s —`,
    x + 4, y + 6 * 66 + 16);
  ctx.fillText("land there to deliver; land anywhere dark to refuel and patch the hull.", x + 4, y + 6 * 66 + 36);
}

export function drawHelp(ctx) {
  dimBackdrop(ctx, 0.66);
  card(ctx, 290, 84, 700, 552, true);
  ctx.textAlign = "center";
  ctx.font = "900 40px Georgia, serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText("PILOT'S HANDBOOK", VIEW_W / 2, 146);
  const rows = [
    ["W / S or ↑ / ↓", "pitch — climb and descend (mouse Y steers too)"],
    ["A / D or ← / →", "bank into turns; rudder while rolling on the ground"],
    ["SHIFT / CTRL", "throttle up / down — discipline beats speed"],
    ["F", "flaps: slower stall, draggier cruise, shorter landings"],
    ["B", "wheel brakes on the strip"],
    ["C", "chase view ⇄ cockpit view"],
    ["P / ESC", "pause"],
    ["H", "this handbook"],
    ["ENTER", "take off / next route"],
    ["R", "restart route"],
  ];
  ctx.font = "600 18px system-ui, sans-serif";
  rows.forEach(([key, what], i) => {
    const y = 196 + i * 34;
    ctx.textAlign = "right";
    ctx.fillStyle = AMBER;
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.fillText(key, 560, y);
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(what, 584, y);
  });
  ctx.textAlign = "center";
  ctx.font = "italic 600 17px Georgia, serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText("Only the lit strip takes mail. Storm rings buy +12 s. Silk landings pay bonus.", VIEW_W / 2, 566);
  ctx.fillText("Watch the stall, mind the crosswind, and never trust a dark runway.", VIEW_W / 2, 594);
}

export function drawEndScreen(ctx, game) {
  const { run, flight } = game;
  dimBackdrop(ctx, 0.5);
  ctx.textAlign = "center";
  if (run.won) {
    const stars = starRating(run, flight);
    ctx.font = "900 76px Georgia, serif";
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText("THE MAIL GOT THROUGH", VIEW_W / 2, 150);
    ctx.font = "900 84px system-ui, sans-serif";
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < stars ? "#ffd166" : "rgba(255,255,255,0.22)";
      ctx.fillText("★", VIEW_W / 2 + (i - 1) * 110, 248);
    }
  } else {
    ctx.font = "900 76px Georgia, serif";
    ctx.fillStyle = "#ff9a7a";
    ctx.fillText("FULL DARK", VIEW_W / 2, 150);
    ctx.font = "italic 700 24px Georgia, serif";
    ctx.fillStyle = INK;
    ctx.fillText(run.lostReason, VIEW_W / 2, 198);
  }
  const stats = [
    ["ROUTE", run.route.name],
    ["PARCELS DELIVERED", `${run.delivered} / ${run.route.parcels}`],
    ["STORM RINGS", `${run.ringsTaken} / ${run.route.rings}`],
    ["LANDINGS", `${run.landings} (${run.silkLandings} silk, ${run.darkLandings} dark)`],
    ["BEACON MOVES", String(run.beaconMoves)],
    ["HULL LEFT", Math.round((1 - flight.damage / flight.plane.hull) * 100) + "%"],
    ["DUSK LEFT", formatClock(run.timeLeft)],
    ["SCORE", run.score.toLocaleString("en-US")],
  ];
  const x = VIEW_W / 2 - 300, y = 292;
  card(ctx, x, y, 600, stats.length * 42 + 26, true);
  stats.forEach(([label, value], i) => {
    const rowY = y + 44 + i * 42;
    ctx.textAlign = "left";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillStyle = "#c9b48a";
    ctx.fillText(label, x + 34, rowY);
    ctx.textAlign = "right";
    ctx.font = "800 21px system-ui, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(value, x + 566, rowY);
  });
  ctx.textAlign = "center";
  ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillStyle = "#ffd98a";
  ctx.fillText(run.won && run.routeIndex < ROUTES.length - 1
    ? "ENTER — next route · R — fly it again · T — title"
    : "ENTER / R — fly again · T — title", VIEW_W / 2, y + stats.length * 42 + 72);
}
