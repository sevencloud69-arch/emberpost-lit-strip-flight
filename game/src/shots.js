// Deterministic staged states for screenshots (?shot=cover|title|cockpit|
// victory). Each stages the real flight/mission state and lets the real
// renderer draw it — no compositing, no borrowed images.
import { PLANES, STRIPS, WEATHERS } from "./config.js";
import { createFlightState } from "./physics.js";
import { createRun } from "./missions.js";
import { heightAt } from "./terrain.js";

function approachFlight(planeIndex, litStripIndex, distanceBack, altitudeAbove, headingDeg, speed, roll) {
  const strip = STRIPS[litStripIndex];
  const rad = (headingDeg * Math.PI) / 180;
  const x = strip.x - Math.sin(rad) * distanceBack;
  const y = strip.y - Math.cos(rad) * distanceBack;
  const flight = createFlightState(PLANES[planeIndex], x, y, heightAt(strip.x, strip.y) + altitudeAbove, headingDeg, speed);
  flight.roll = roll;
  flight.pitch = 0.05;
  flight.gamma = -0.03;
  flight.throttle = 0.68;
  flight.vspeed = -1.6;
  flight.fuel = PLANES[planeIndex].fuelCap * 0.72;
  flight.damage = PLANES[planeIndex].hull * 0.14;
  return flight;
}

function richRun(routeIndex, planeIndex, litStripIndex) {
  const run = createRun(routeIndex, PLANES[planeIndex]);
  run.weather = WEATHERS[1]; // trade breeze: clear dusk for the camera
  run.litStrip = litStripIndex;
  run.beaconLeft = 63;
  run.delivered = 5;
  run.aboard = 3;
  run.score = 2840;
  run.timeLeft = 402;
  run.landings = 3;
  run.silkLandings = 2;
  run.beaconMoves = 4;
  return run;
}

export function stageShot(game, shotName) {
  game.frozen = true;
  game.time = 14.25;
  if (shotName === "title") {
    game.state = "title";
    game.selection = { plane: 3, route: 8 };
    game.flight = approachFlight(3, 11, 3400, 430, 248, 64, 0.34);
    game.run = richRun(8, 3, 11);
    game.view = "chase";
  } else if (shotName === "cockpit") {
    game.state = "flying";
    game.view = "cockpit";
    game.flight = approachFlight(1, 11, 1250, 165, 262, 54, -0.16);
    game.run = richRun(4, 1, 11);
    game.run.rings = [{ x: game.flight.x - 780, y: game.flight.y + 60, z: game.flight.z + 26, radius: 62, taken: false }];
    game.message = "Beacon steady — Postmaster's Rest is lit";
    game.messageUntil = game.time + 99;
  } else if (shotName === "victory") {
    game.state = "end";
    game.view = "chase";
    game.flight = approachFlight(0, 20, 2900, 390, 252, 46, 0.22);
    game.flight.damage = PLANES[0].hull * 0.12;
    game.run = richRun(8, 0, 20);
    game.run.delivered = game.run.route.parcels;
    game.run.aboard = 0;
    game.run.ringsTaken = 4;
    game.run.landings = 6;
    game.run.silkLandings = 5;
    game.run.darkLandings = 1;
    game.run.beaconMoves = 7;
    game.run.timeLeft = 231;
    game.run.score = 6120;
    game.run.finished = true;
    game.run.won = true;
  } else {
    // Cover: chase view banking toward the lit strip, ring ahead, full HUD.
    // Close enough that runway, approach flashers and PAPI read at thumbnail.
    game.state = "flying";
    game.view = "chase";
    game.flight = approachFlight(0, 11, 1500, 200, 282, 47, 0.26);
    // Offset abeam the final so the lit runway sits beside the plane, not behind it.
    game.flight.x += 40;
    game.flight.y -= 620;
    game.run = richRun(8, 0, 11);
    const f = game.flight;
    game.run.rings = [
      { x: f.x - 740, y: f.y - 60, z: f.z - 4, radius: 62, taken: false },
      { x: f.x - 2100, y: f.y + 900, z: f.z + 120, radius: 62, taken: false },
    ];
    game.message = "Ring ahead +12s — then land the mail at the lit strip";
    game.messageUntil = game.time + 99;
  }
  return game;
}

export function shotNameFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("shot");
}
