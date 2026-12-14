// Lantern Cove — entry program (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ beside this file into the
// output directory (/output in the grader, $MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json with the vendored make.fun library, which is the summary
// the judge reads. Run locally with:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text_max_bytes shapes the dossier bytes; the rest refuse
// an entry the scorer would refuse (over 4 screenshots or one over 256 KiB,
// over 993 entries in game/, over 48 MiB of game files, a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Empty a directory's contents without removing the directory itself. */
function clearContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const target = join(out, part);
  clearContents(target);
  if (existsSync(join(here, part))) {
    cpSync(join(here, part), target, { recursive: true });
  }
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(
    `Lantern Cove: game/, ${shots.length} screenshots and dossier.json ` +
    `(${Buffer.byteLength(dossier)} bytes) written to ${out}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Lantern Cove: no dossier.json written: ' + err.message);
  process.exitCode = 1;
}
