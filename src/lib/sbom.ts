// v1.0.48 item 6 — signed SBOM (components/versions/licenses).
// Generated per release by scripts/gen-sbom.mjs from package-lock.json
// into src/data/sbom.json with a SHA-256 content hash; signed here
// with the existing owner HMAC mechanism (same as access keys).
// Lazy-loaded so the 700+ component list never slows app startup.
import { signWithOwnerKey } from './auth';

export interface SbomComponent {
  name: string;
  version: string;
  license: string;
  dev: boolean;
  integrity: string | null;
}

export interface Sbom {
  app: string;
  version: string;
  generatedAt: string;
  componentCount: number;
  sha256: string;
  components: SbomComponent[];
}

let cached: Sbom | null = null;

export async function loadSbom(): Promise<Sbom> {
  if (!cached) {
    const mod = await import('../data/sbom.json');
    cached = (mod.default ?? mod) as Sbom;
  }
  return cached;
}

export async function signedSbom(): Promise<Sbom & { signature: string }> {
  const sbom = await loadSbom();
  const signature = await signWithOwnerKey(`sbom:${sbom.version}:${sbom.sha256}`);
  return { ...sbom, signature };
}

export async function verifySbomSignature(signature: string): Promise<boolean> {
  const sbom = await loadSbom();
  const expected = await signWithOwnerKey(`sbom:${sbom.version}:${sbom.sha256}`);
  return signature === expected;
}
