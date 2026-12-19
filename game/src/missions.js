// Route logic: the rotating beacon, parcels, storm rings, timer, score, stars.
// The twist: only ONE of the 24 strips is lit at a time, and only the lit
// strip accepts mail. When its window closes the beacon jumps elsewhere and
// the parcel is rerouted — circle, divert, or land dark to refuel and repair.
import { ROUTES, STRIPS, WEATHERS, BEACON_WINDOW_SECONDS, RING_BONUS_SECONDS } from "./config.js";

function seededRandom(seed) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    return ((s >>> 9) & 0xffffff) / 0xffffff;
  };
}

export function createRun(routeIndex, plane) {
  const route = ROUTES[routeIndex];
  const rand = seededRandom(977 + routeIndex * 131);
  const rings = [];
  for (let i = 0; i < route.rings; i++) {
    const strip = STRIPS[Math.floor(rand() * STRIPS.length)];
    rings.push({
      x: strip.x + (rand() - 0.5) * 3600,
      y: strip.y + (rand() - 0.5) * 3600,
      z: 240 + rand() * 420,
      radius: 62,
      taken: false,
    });
  }
  return {
    routeIndex, route, plane,
    weather: WEATHERS[route.weather],
    delivered: 0,
    aboard: Math.min(plane.cargo, route.parcels),
    litStrip: -1,
    beaconLeft: 0,
    beaconMoves: 0,
    timeLeft: route.minutes * 60,
    score: 0,
    rings, ringsTaken: 0,
    landings: 0, silkLandings: 0, darkLandings: 0,
    finished: false, won: false, lostReason: "",
    message: "", messageUntil: 0,
    rand,
  };
}

// Pick the next lit strip: a real leg away (2–7 km), never the one under you.
export function lightNextBeacon(run, fromX, fromY, avoidIndex) {
  const candidates = STRIPS
    .map((strip, index) => ({ index, dist: Math.hypot(strip.x - fromX, strip.y - fromY) }))
    .filter((c) => c.index !== avoidIndex && c.dist > 2000 && c.dist < 7200);
  const pool = candidates.length ? candidates : STRIPS.map((s, index) => ({ index, dist: 0 })).filter((c) => c.index !== avoidIndex);
  const pick = pool[Math.floor(run.rand() * pool.length)];
  run.litStrip = pick.index;
  run.beaconLeft = BEACON_WINDOW_SECONDS;
  run.beaconMoves++;
  return pick.index;
}

export function distanceToLitStrip(run, x, y) {
  const strip = STRIPS[run.litStrip];
  return Math.hypot(strip.x - x, strip.y - y);
}

export function bearingToLitStrip(run, x, y) {
  const strip = STRIPS[run.litStrip];
  const deg = (Math.atan2(strip.x - x, strip.y - y) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

// Advance timers/rings; flight events are fed in from physics.stepFlight.
export function updateRun(run, flight, dt, flightEvents) {
  const events = [];
  if (run.finished) return events;
  run.timeLeft -= dt;
  run.beaconLeft -= dt;
  if (run.beaconLeft <= 0 && run.delivered < run.route.parcels) {
    const was = STRIPS[run.litStrip].name;
    lightNextBeacon(run, flight.x, flight.y, run.litStrip);
    events.push("beacon-moved:" + was + ">" + STRIPS[run.litStrip].name);
  }
  for (const ring of run.rings) {
    if (ring.taken || flight.onGround) continue;
    const d = Math.hypot(ring.x - flight.x, ring.y - flight.y, ring.z - flight.z);
    if (d < ring.radius) {
      ring.taken = true;
      run.ringsTaken++;
      run.timeLeft += RING_BONUS_SECONDS;
      run.score += 150;
      events.push("ring:" + RING_BONUS_SECONDS);
    }
  }
  for (const event of flightEvents) {
    if (event.startsWith("touchdown:")) {
      const [, grade, indexText] = event.split(":");
      const stripIndex = Number(indexText);
      run.landings++;
      if (grade === "silk") { run.silkLandings++; run.score += 100; }
      if (stripIndex >= 0 && grade !== "crash") {
        handleStripLanding(run, flight, stripIndex, events);
      }
    }
    if (event === "destroyed") finishRun(run, false, "The airframe gave up before the mail did.");
  }
  if (run.delivered >= run.route.parcels && !run.finished) {
    run.score += Math.round(run.timeLeft) * 4 + run.route.pay;
    finishRun(run, true, "");
    events.push("route-complete");
  }
  if (run.timeLeft <= 0 && !run.finished) {
    finishRun(run, false, "Full dark. The beacon keeper has gone home.");
    events.push("time-out");
  }
  return events;
}

function handleStripLanding(run, flight, stripIndex, events) {
  // Any strip refuels and patches; only the lit one takes the mail.
  flight.fuel = flight.plane.fuelCap;
  flight.damage = Math.max(0, flight.damage - 30);
  if (stripIndex === run.litStrip && run.aboard > 0) {
    const handed = run.aboard;
    run.delivered += handed;
    run.score += handed * 250;
    run.aboard = Math.min(flight.plane.cargo, run.route.parcels - run.delivered);
    events.push("delivered:" + handed + ":" + STRIPS[stripIndex].name);
    if (run.delivered < run.route.parcels) {
      lightNextBeacon(run, flight.x, flight.y, stripIndex);
    }
  } else {
    run.darkLandings++;
    if (run.aboard === 0) run.aboard = Math.min(flight.plane.cargo, run.route.parcels - run.delivered);
    events.push("dark-landing:" + STRIPS[stripIndex].name);
  }
}

function finishRun(run, won, reason) {
  run.finished = true;
  run.won = won;
  run.lostReason = reason;
}

// 1–3 stars: finishing earns one; time in hand and a clean hull earn the rest.
export function starRating(run, flight) {
  if (!run.won) return 0;
  let stars = 1;
  if (run.timeLeft > run.route.minutes * 60 * 0.22) stars++;
  if (flight.damage < flight.plane.hull * 0.3 && run.silkLandings >= Math.max(1, run.landings - 1)) stars++;
  return stars;
}

export function objectiveText(run) {
  if (run.finished) return run.won ? "ROUTE COMPLETE" : "ROUTE LOST";
  const strip = STRIPS[run.litStrip];
  return `DELIVER ${run.aboard} PARCEL${run.aboard === 1 ? "" : "S"} TO LIT STRIP: ${strip.name}`;
}
