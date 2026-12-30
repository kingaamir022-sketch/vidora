#!/usr/bin/env node
/** v1.0.48 item 6 — signed SBOM generator.
 * Reads package-lock.json, lists every component (name, version,
 * license where the lockfile/node_modules records it, integrity hash
 * from the lockfile), then writes src/data/sbom.json with a SHA-256
 * content hash. The app HMAC-signs that hash with the existing owner
 * key mechanism at view/export time (src/lib/sbom.ts) — the secret
 * never leaves the app bundle design (same as access keys).
 * Run per release: node scripts/gen-sbom.mjs
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const components = [];
for (const [key, info] of Object.entries(lock.packages ?? {})) {
  if (!key || !key.includes('node_modules/')) continue;
  const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
  let license = info.license ?? null;
  if (!license) {
    try {
      const pj = JSON.parse(fs.readFileSync(path.join(ROOT, key, 'package.json'), 'utf8'));
      license = typeof pj.license === 'string' ? pj.license : pj.license?.type ?? null;
    } catch { /* not installed locally */ }
  }
  components.push({
    name,
    version: info.version ?? 'unknown',
    license: license ?? 'Unknown',
    dev: Boolean(info.dev),
    integrity: info.integrity ? info.integrity.slice(0, 40) + '…' : null,
  });
}
components.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
const body = JSON.stringify(components);
const sbom = {
  app: 'Vexora',
  version: pkg.version,
  generatedAt: new Date().toISOString(),
  componentCount: components.length,
  sha256: crypto.createHash('sha256').update(body).digest('hex'),
  components,
};
fs.writeFileSync(path.join(ROOT, 'src/data/sbom.json'), JSON.stringify(sbom, null, 1));
console.log(`SBOM: ${components.length} components, sha256 ${sbom.sha256.slice(0, 16)}…, version ${pkg.version}`);
