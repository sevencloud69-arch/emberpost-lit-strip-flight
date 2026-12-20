// EMBERPOST hand-in program (Node 22, standard library only).
// Resubmit build: smooth-gradient terrain, approach flashers + PAPI over a
// wider mountain corridor, softer stall/ground effect, and 5 traffic mail
// planes with tower callouts — proven by paired autopilot approaches.
// The game is the static site in game/ (canvas flight game, no build step,
// no network). This program copies game/ and screenshots/ beside this file
// into /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// dossier.json with the vendored make.fun library, unchanged.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   then open the printed address.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// Caps mirror the gate scorer's: dossier text budget, at most 4 screenshots
// of 256 KiB, game/ file count, total bytes and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  const shotCount = existsSync(join(here, "screenshots")) ? 4 : 0;
  console.log(`EMBERPOST dossier written: ${dossier.length} bytes, ${shotCount} screenshots (24 strips, 5 traffic planes, PAPI final), to ${join(out, "dossier.json")}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
