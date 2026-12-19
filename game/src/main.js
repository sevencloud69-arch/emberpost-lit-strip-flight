// EMBERPOST entry point: game states (title / flying / paused / help / end),
// the fixed-step flight loop, event toasts and sound hooks.
import { PLANES, ROUTES, STRIPS } from "./config.js";
import { createFlightState, stepFlight } from "./physics.js";
import { createRun, lightNextBeacon, updateRun } from "./missions.js";
import { heightAt } from "./terrain.js";
import { drawScene, VIEW_W, VIEW_H } from "./render.js";
import { drawHud } from "./hud.js";
import { drawTitle, drawHelp, drawEndScreen } from "./screens.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { stageShot, shotNameFromUrl } from "./shots.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();

const game = {
  state: "title",
  view: "chase",
  time: 0,
  frozen: false,
  selection: { plane: 0, route: 0 },
  flight: null,
  run: null,
  message: "",
  messageUntil: 0,
  stallHornAt: 0,
};

function backdropFlight() {
  // Slow dusk circuit behind the title screen.
  const strip = STRIPS[11];
  const flight = createFlightState(PLANES[game.selection.plane], strip.x + 2600, strip.y - 1900,
    heightAt(strip.x, strip.y) + 460, 248, 58);
  flight.roll = 0.3;
  flight.throttle = 0.66;
  return flight;
}

function resetToTitle() {
  game.state = "title";
  game.view = "chase";
  game.flight = backdropFlight();
  game.run = createRun(game.selection.route, PLANES[game.selection.plane]);
  game.run.litStrip = 11;
  game.run.beaconLeft = 80;
  game.message = "";
}

function startRoute(routeIndex, planeIndex) {
  const plane = PLANES[planeIndex];
  const route = ROUTES[routeIndex];
  const start = STRIPS[route.start];
  const rad = (start.heading * Math.PI) / 180;
  const flight = createFlightState(plane,
    start.x - Math.sin(rad) * 210, start.y - Math.cos(rad) * 210,
    heightAt(start.x, start.y) + 2.2, start.heading, 0);
  flight.onGround = true;
  flight.throttle = 0;
  game.flight = flight;
  game.run = createRun(routeIndex, plane);
  lightNextBeacon(game.run, flight.x, flight.y, route.start);
  game.state = "flying";
  game.view = "chase";
  toast(`Loaded ${game.run.aboard} parcels at ${start.name} — SHIFT for throttle, W to lift off`);
  audio.start();
}

function toast(message) {
  game.message = message;
  game.messageUntil = game.time + 4.6;
}

function handleEvents(flightEvents, runEvents) {
  for (const event of flightEvents) {
    if (event === "liftoff") toast("Airborne — chase the lit beacon ★");
    if (event === "fuel-empty") { toast("Tanks dry — glide to any strip"); audio.thud(); }
    if (event.startsWith("touchdown:")) {
      const grade = event.split(":")[1];
      if (grade === "silk") { toast("Silk landing +100"); audio.touchdownSilk(); }
      else if (grade === "firm") toast("Firm arrival — the mail survived");
      else if (grade === "hard") { toast("Hard landing — hull patched at strips"); audio.thud(); }
      else if (grade === "ditch") { toast("Dithed in the shallows — throttle to taxi ashore"); audio.thud(); }
    }
  }
  for (const event of runEvents) {
    if (event.startsWith("delivered:")) {
      const [, count, name] = event.split(":");
      toast(`✉ Delivered ${count} parcels at ${name} — reloaded, new beacon lit`);
      audio.delivered();
    } else if (event.startsWith("dark-landing:")) {
      toast(`${event.split(":")[1]} is dark: refuelled + patched, but no mail accepted`);
    } else if (event.startsWith("beacon-moved:")) {
      toast(`Beacon moved: ${event.split(":")[1].replace(">", " → ")}`);
      audio.beaconMoved();
    } else if (event.startsWith("ring:")) {
      toast("Storm ring threaded +12 s");
      audio.ring();
    } else if (event === "route-complete") {
      audio.fanfare();
    }
  }
}

function handlePresses() {
  for (const key of input.consumePresses()) {
    if (key === "m") toast(audio.toggleMute() ? "Sound off" : "Sound on");
    if (game.state === "title") {
      if (key === "arrowleft" || key === "a") game.selection.plane = (game.selection.plane + PLANES.length - 1) % PLANES.length;
      if (key === "arrowright" || key === "d") game.selection.plane = (game.selection.plane + 1) % PLANES.length;
      if (key === "arrowup" || key === "w") game.selection.route = (game.selection.route + ROUTES.length - 1) % ROUTES.length;
      if (key === "arrowdown" || key === "s") game.selection.route = (game.selection.route + 1) % ROUTES.length;
      if (key === "h") game.state = "help";
      if (key === "enter" || key === "mouse-click") startRoute(game.selection.route, game.selection.plane);
      game.flight = backdropFlight();
    } else if (game.state === "flying") {
      if (key === "c") game.view = game.view === "chase" ? "cockpit" : "chase";
      if (key === "p" || key === "escape") game.state = "paused";
      if (key === "h") game.state = "help";
      if (key === "r") startRoute(game.run.routeIndex, PLANES.indexOf(game.flight.plane));
      if (key === "t") resetToTitle();
    } else if (game.state === "paused") {
      if (key === "p" || key === "escape" || key === "enter") game.state = "flying";
      if (key === "t") resetToTitle();
    } else if (game.state === "help") {
      game.state = game.run && game.run.delivered + game.run.landings > 0 ? "flying" : "title";
      if (game.state === "title") resetToTitle();
    } else if (game.state === "end") {
      if (key === "enter" && game.run.won && game.run.routeIndex < ROUTES.length - 1) {
        game.selection.route = game.run.routeIndex + 1;
        startRoute(game.selection.route, PLANES.indexOf(game.flight.plane));
      } else if (key === "enter" || key === "r") {
        startRoute(game.run.routeIndex, PLANES.indexOf(game.flight.plane));
      } else if (key === "t") resetToTitle();
    }
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!game.frozen) {
    game.time += dt;
    handlePresses();
    if (game.state === "title") {
      game.flight.heading -= dt * 0.055;
      game.flight.x += Math.sin(game.flight.heading) * game.flight.speed * dt;
      game.flight.y += Math.cos(game.flight.heading) * game.flight.speed * dt;
      game.flight.roll = 0.3 + Math.sin(game.time * 0.5) * 0.06;
    } else if (game.state === "flying") {
      const controls = input.flightControls();
      const subSteps = 2;
      for (let i = 0; i < subSteps; i++) {
        const flightEvents = stepFlight(game.flight, controls, dt / subSteps, game.run.weather, STRIPS);
        const runEvents = updateRun(game.run, game.flight, dt / subSteps, flightEvents);
        handleEvents(flightEvents, runEvents);
      }
      if (game.flight.stalled && game.time > game.stallHornAt) {
        audio.stallHorn();
        game.stallHornAt = game.time + 0.9;
      }
      if (game.run.finished) game.state = "end";
    }
    audio.update(game.flight, game.state === "flying");
  }
  drawScene(ctx, game);
  if (game.state === "flying" || game.state === "paused") drawHud(ctx, game);
  if (game.state === "title") drawTitle(ctx, game.selection, game.time);
  if (game.state === "help") drawHelp(ctx);
  if (game.state === "end") drawEndScreen(ctx, game);
  if (game.state === "paused") {
    ctx.fillStyle = "rgba(10,12,34,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = "center";
    ctx.font = "900 54px Georgia, serif";
    ctx.fillStyle = "#ffd98a";
    ctx.fillText("HOLDING PATTERN", VIEW_W / 2, 350);
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillStyle = "#fff3d8";
    ctx.fillText("P — resume · T — title", VIEW_W / 2, 392);
  }
}

resetToTitle();
const shot = shotNameFromUrl();
if (shot) stageShot(game, shot);
requestAnimationFrame(frame);
