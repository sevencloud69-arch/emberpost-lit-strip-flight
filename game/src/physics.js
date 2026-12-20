// Flight model: throttle/turn discipline, stall, wind drift, fuel, damage,
// ground roll and landing judgement. Pure functions — tested headless in Node.
import { WORLD } from "./config.js";
import { heightAt, runwayFrame, RUNWAY_LENGTH, RUNWAY_WIDTH } from "./terrain.js";
import { windVector } from "./weather.js";

export const GEAR_HEIGHT = 2.2;
const GRAVITY = 9.81;

export function createFlightState(plane, x, y, z, headingDeg, speed) {
  return {
    plane, x, y, z,
    heading: (headingDeg * Math.PI) / 180,
    pitch: 0, roll: 0, gamma: 0,
    speed, throttle: 0.62, vspeed: 0,
    fuel: plane.fuelCap, damage: 0,
    onGround: false, stalled: false, engineOut: false,
    flaps: false, brake: false, time: 0, distanceFlown: 0,
  };
}

export function headingDegrees(state) {
  const deg = (state.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function angleDifferenceDeg(a, b) {
  let d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

// How a touchdown reads: silk / firm / hard / crash / ditch, and its damage.
export function judgeLanding({ vspeed, speed, rollDeg, alignDeg, onRunway, overSea, stallSpeed }) {
  if (overSea) {
    return speed < stallSpeed * 1.7 && vspeed > -6
      ? { grade: "ditch", damage: 18 }
      : { grade: "crash", damage: 100 };
  }
  const sink = -vspeed;
  if (sink > 9 || Math.abs(rollDeg) > 34 || speed > stallSpeed * 3.4) {
    return { grade: "crash", damage: 100 };
  }
  let damage = 0;
  if (sink > 5.5) damage += 26; else if (sink > 3.6) damage += 11; else if (sink > 2.4) damage += 4;
  if (Math.abs(rollDeg) > 18) damage += 14; else if (Math.abs(rollDeg) > 10) damage += 5;
  if (!onRunway) damage += 16; // rough field, fences, one very surprised goat
  if (alignDeg > 32) damage += 12;
  const grade = damage === 0 ? "silk" : damage <= 8 ? "firm" : "hard";
  return { grade, damage };
}

export function nearestRunway(x, y, strips) {
  let best = null;
  for (let i = 0; i < strips.length; i++) {
    const strip = strips[i];
    const dx = x - strip.x, dy = y - strip.y;
    const dist = Math.hypot(dx, dy);
    if (!best || dist < best.dist) {
      const frame = runwayFrame(strip, x, y);
      best = { index: i, strip, dist, along: frame.along, across: frame.across };
    }
  }
  return best;
}

export function isOnRunwaySurface(x, y, strips) {
  const near = nearestRunway(x, y, strips);
  return Math.abs(near.along) <= RUNWAY_LENGTH / 2 + 70 && Math.abs(near.across) <= RUNWAY_WIDTH / 2 + 12
    ? near : null;
}

// input: { pitch:-1..1, roll:-1..1, throttleDelta, flaps:boolean, brake:boolean }
// weather: { wind, windFrom, gust } — windFrom is compass degrees it blows FROM.
export function stepFlight(state, input, dt, weather, strips) {
  const events = [];
  const plane = state.plane;
  state.time += dt;
  state.flaps = !!input.flaps;
  state.brake = !!input.brake;
  state.throttle = clamp(state.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  state.engineOut = state.fuel <= 0;
  const power = state.engineOut ? 0 : state.throttle;

  const stallSpeed = plane.stallSpeed * (state.flaps ? 0.82 : 1);
  const wasStalled = state.stalled;
  state.stalled = !state.onGround && state.speed < stallSpeed;
  if (state.stalled && !wasStalled) events.push("stall-start");
  if (!state.stalled && wasStalled) events.push("stall-end");

  // Attitude: pitch and roll chase the stick, slower when slow (mushy controls).
  const authority = clamp(state.speed / (plane.stallSpeed * 2.2), 0.35, 1.15);
  // Softer stall break: the nose sighs down instead of dropping like a stone.
  const targetPitch = state.stalled ? -0.27 : input.pitch * 0.42;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.6 * authority);
  const targetRoll = input.roll * 0.82;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.2 * authority);

  if (state.onGround) {
    stepGroundRoll(state, input, dt, power, stallSpeed, events);
  } else {
    stepAirborne(state, dt, power, stallSpeed, weather, events);
  }

  // Fuel: cruise sips, full throttle gulps. Empty tanks make gliders of us all.
  if (!state.engineOut) {
    const burnRate = plane.burn * 0.16 * (0.22 + Math.pow(power, 1.6) * 1.5) * (state.onGround ? 0.35 : 1);
    state.fuel = Math.max(0, state.fuel - burnRate * dt);
    if (state.fuel === 0) events.push("fuel-empty");
  }

  // Soft world edge: the chart ends, the sea does not.
  state.x = clamp(state.x, -WORLD.halfX - 2500, WORLD.halfX + 2500);
  state.y = clamp(state.y, -WORLD.halfY - 2500, WORLD.halfY + 2500);
  state.z = Math.min(state.z, WORLD.ceiling);

  const ground = Math.max(heightAt(state.x, state.y), WORLD.seaLevel);
  if (!state.onGround && state.z <= ground + GEAR_HEIGHT) {
    touchDown(state, ground, strips, events);
  }
  if (state.onGround) state.z = Math.max(heightAt(state.x, state.y), WORLD.seaLevel) + GEAR_HEIGHT;
  return events;
}

function stepAirborne(state, dt, power, stallSpeed, weather, events) {
  const plane = state.plane;
  // Speed: engine pulls toward a throttle speed, climbing bleeds it off.
  const throttleSpeed = stallSpeed * 0.75 + power * (plane.topSpeed - stallSpeed * 0.75);
  const dragExtra = state.flaps ? 8 : 0;
  state.speed += ((throttleSpeed - dragExtra - state.speed) * 0.30 - Math.sin(state.gamma) * GRAVITY * 0.92) * dt;
  state.speed = clamp(state.speed, 6, plane.topSpeed * 1.28);

  // Flight-path angle follows pitch, but a stalled wing will not hold a climb.
  const liftFactor = clamp(state.speed / stallSpeed, 0, 1.25);
  const targetGamma = state.stalled ? -0.16 : state.pitch * Math.min(1, liftFactor);
  state.gamma += (targetGamma - state.gamma) * Math.min(1, dt * 1.9);
  const sink = state.stalled ? 4.2 : Math.max(0, (1 - liftFactor) * 5);
  state.vspeed = Math.sin(state.gamma) * state.speed - sink;
  state.vspeed = clamp(state.vspeed, -26, plane.climb + 8);
  // Ground effect: the wing floats on its own cushion in the last metres,
  // so a well-flown flare settles silk-soft instead of dropping through.
  const agl = state.z - Math.max(heightAt(state.x, state.y), WORLD.seaLevel);
  if (agl < 14 && state.vspeed < 0) {
    state.vspeed *= 0.76 + 0.24 * Math.max(0, agl / 14);
  }

  // Banked turn: rate from bank angle, capped by the airframe.
  const turnRate = clamp((Math.tan(state.roll) * GRAVITY) / Math.max(18, state.speed), -plane.turnRate, plane.turnRate);
  state.heading += turnRate * dt * (state.stalled ? 0.55 : 1);

  // Air velocity plus wind drift (gusts breathe on a slow sine).
  const wind = windVector(weather, state.time);
  const groundSpeedX = Math.sin(state.heading) * state.speed * Math.cos(state.gamma) + wind.x;
  const groundSpeedY = Math.cos(state.heading) * state.speed * Math.cos(state.gamma) + wind.y;
  state.x += groundSpeedX * dt;
  state.y += groundSpeedY * dt;
  state.z += state.vspeed * dt;
  state.distanceFlown += state.speed * dt;
  if (state.speed > plane.topSpeed * 1.18) events.push("overspeed");
}

function stepGroundRoll(state, input, dt, power, stallSpeed, events) {
  const plane = state.plane;
  const accel = power * 11 - (state.brake ? 14 : 1.6) - state.speed * 0.045;
  state.speed = clamp(state.speed + accel * dt, 0, plane.topSpeed);
  // Rudder steering while rolling; nose lifts only with flying speed.
  state.heading += input.roll * dt * clamp(state.speed / 26, 0, 1) * 0.55;
  state.roll *= Math.max(0, 1 - dt * 4);
  state.pitch = input.pitch * 0.16;
  state.x += Math.sin(state.heading) * state.speed * dt;
  state.y += Math.cos(state.heading) * state.speed * dt;
  state.vspeed = 0;
  state.gamma = 0;
  if (input.pitch > 0.35 && state.speed > stallSpeed * 1.04) {
    state.onGround = false;
    state.gamma = 0.10;
    state.vspeed = 2.2;
    state.z += 1.2;
    events.push("liftoff");
  }
}

function touchDown(state, ground, strips, events) {
  const plane = state.plane;
  const terrainH = heightAt(state.x, state.y);
  const overSea = terrainH < WORLD.seaLevel - 1;
  const runway = isOnRunwaySurface(state.x, state.y, strips);
  const alignDeg = runway
    ? Math.min(angleDifferenceDeg(headingDegrees(state), runway.strip.heading),
               angleDifferenceDeg(headingDegrees(state), runway.strip.heading + 180))
    : 90;
  const verdict = judgeLanding({
    vspeed: state.vspeed, speed: state.speed,
    rollDeg: (state.roll * 180) / Math.PI,
    alignDeg, onRunway: !!runway, overSea, stallSpeed: plane.stallSpeed,
  });
  state.damage = Math.min(plane.hull, state.damage + verdict.damage);
  state.z = ground + GEAR_HEIGHT;
  events.push("touchdown:" + verdict.grade + ":" + (runway ? runway.index : -1));
  if (verdict.grade === "crash" || state.damage >= plane.hull) {
    state.onGround = true;
    state.speed = 0;
    events.push("destroyed");
    return;
  }
  state.onGround = true;
  state.gamma = 0;
  state.vspeed = 0;
  if (overSea) state.speed = Math.min(state.speed, 8); // pontoons drag; row home
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
