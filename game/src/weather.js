// Wind and gust model for the 8 dusk weathers in config.js.
// windFrom is compass degrees the wind blows FROM; the returned vector is
// ground drift in metres/second (x east, y north).
export function gustAt(weather, time) {
  return weather.gust * Math.sin(time * 0.7) + weather.gust * 0.6 * Math.sin(time * 1.93 + 1.7);
}

export function windVector(weather, time) {
  const towardRad = ((weather.windFrom + 180) * Math.PI) / 180;
  const speed = Math.max(0, weather.wind + gustAt(weather, time));
  return { x: Math.sin(towardRad) * speed, y: Math.cos(towardRad) * speed, speed };
}

// Crosswind component across a runway heading, for landing briefings.
export function crosswindKnots(weather, runwayHeadingDeg) {
  const rel = ((weather.windFrom - runwayHeadingDeg) * Math.PI) / 180;
  return Math.abs(Math.sin(rel)) * weather.wind * 1.944;
}

export function weatherSeverity(weather) {
  if (weather.wind >= 20) return "severe";
  if (weather.wind >= 12) return "rough";
  if (weather.wind >= 6) return "breezy";
  return "calm";
}
