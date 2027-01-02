import fs from 'node:fs';
import path from 'node:path';

// Ogni build sposta la precedente dist/ in .dist-archive/: senza pulizia la cartella cresce all'infinito.
export function pruneArchive(archiveRoot, keep = 3) {
  const builds = fs.readdirSync(archiveRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^build-\d{4}-\d{2}-\d{2}T[\d-]+Z$/.test(entry.name))
    .map(entry => entry.name)
    .sort(); // il nome è una data ISO: l'ordine alfabetico è l'ordine di tempo
  for (const name of builds.slice(0, Math.max(0, builds.length - keep))) {
    fs.rmSync(path.join(archiveRoot, name), { recursive: true, force: true });
  }
}
