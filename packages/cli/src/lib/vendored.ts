// author: Stephen Eaton
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { IntegrityError, IoError } from './errors';
import { practiceFromMarkdown } from './frontmatter';
import { contentHash, sha256Hex } from './hash';
import type { Lock, LockedPractice } from './lock';
import { parseRules } from './rules';

const ID = /^BP-\d{4}$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const VENDORED = /^BP-\d{4}@\d+\.\d+\.\d+\.md$/;
const TEMP = /^\.BP-\d{4}@\d+\.\d+\.\d+\..*\.tmp$/;

/** The vendored directory must be a real directory inside the repo, never a symlink. */
function vendoredDir(root: string): string {
  const dir = join(root, '.agentpractices');
  if (existsSync(dir)) {
    const stat = lstatSync(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new IntegrityError('refusing .agentpractices: it is not a real directory');
    }
  }
  return dir;
}

/** Exactly `.agentpractices/BP-NNNN@<version>.md`; both parts are validated before a path is built. */
export function vendoredPath(id: string, version: string): string {
  if (!ID.test(id)) throw new IntegrityError(`refusing practice id ${JSON.stringify(id)}`);
  if (!VERSION.test(version)) throw new IntegrityError(`refusing version ${JSON.stringify(version)} for ${id}`);
  return `.agentpractices/${id}@${version}.md`;
}

export function listVendored(root: string): string[] {
  const dir = vendoredDir(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => VENDORED.test(name)).sort();
}

/** What the practice says: identity, content hash and rules. Byte-only changes (a date) are not included. */
export function verifyVendoredSemantics(id: string, p: LockedPractice, raw: string): void {
  const practice = practiceFromMarkdown(raw);
  if (practice.id !== id || practice.version !== p.version) {
    throw new IntegrityError(`${id}: bytes say ${practice.id}@${practice.version}, expected ${id}@${p.version}`);
  }
  const hash = contentHash(practice);
  if (hash !== p.content_hash) throw new IntegrityError(`${id}: content hash ${hash} does not match the lock's ${p.content_hash}`);
  const rules = parseRules(raw);
  if (JSON.stringify(rules) !== JSON.stringify(p.rules)) {
    throw new IntegrityError(`${id}: rules parsed from the bytes do not match the lock`);
  }
}

/** Every hash and rule list the lock records for a practice must match the bytes exactly. */
export function verifyVendoredBytes(id: string, p: LockedPractice, raw: string): void {
  verifyVendoredSemantics(id, p, raw);
  const sha = sha256Hex(raw);
  if (sha !== p.file_sha256) throw new IntegrityError(`${id}: file hash ${sha} does not match the lock's ${p.file_sha256}`);
}

/** Read a pinned copy and check every hash the lock records for it. */
export async function readVendored(root: string, lock: Lock, id: string): Promise<string> {
  const p: LockedPractice | undefined = lock.practices[id];
  if (!p) throw new IntegrityError(`lock has no practice ${id}`);
  vendoredDir(root);
  const expected = vendoredPath(id, p.version);
  if (p.vendored !== expected) throw new IntegrityError(`${id}: lock says vendored ${p.vendored}, expected ${expected}`);
  const path = join(root, expected);
  // Open once and read from the descriptor: a check-then-read on the path is a TOCTOU race,
  // and O_NOFOLLOW refuses a symlink at open time.
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch {
    throw new IntegrityError(`${id}: vendored file ${expected} is missing or is not a regular file`);
  }
  try {
    if (!fstatSync(fd).isFile()) throw new IntegrityError(`${id}: ${expected} is not a regular file`);
    const raw = readFileSync(fd, 'utf8');
    verifyVendoredBytes(id, p, raw);
    return raw;
  } finally {
    closeSync(fd);
  }
}

/** Temp file then rename, so a reader never sees a partial vendored copy. */
export async function writeVendored(root: string, id: string, version: string, raw: string): Promise<void> {
  const rel = vendoredPath(id, version);
  const dir = join(root, '.agentpractices');
  try {
    mkdirSync(dir, { recursive: true });
  } catch (e) {
    throw new IoError(`cannot create .agentpractices: ${(e as Error).message}`);
  }
  vendoredDir(root);
  const path = join(root, rel);
  if (existsSync(path) && lstatSync(path).isSymbolicLink()) throw new IntegrityError(`${id}: refusing to write through ${rel}`);
  const tmp = join(dir, `.${id}@${version}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`);
  try {
    writeFileSync(tmp, raw);
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw new IoError(`cannot write ${rel}: ${(e as Error).message}`);
  }
}

/** Delete pinned copies the new lock does not reference; unknown files are left alone. */
export async function pruneVendored(root: string, lock: Lock): Promise<string[]> {
  const dir = vendoredDir(root);
  if (!existsSync(dir)) return [];
  const keep = new Set(Object.values(lock.practices).map((p) => p.vendored.split('/').pop()!));
  const deleted: string[] = [];
  for (const name of readdirSync(dir)) {
    const stale = TEMP.test(name) || (VENDORED.test(name) && !keep.has(name));
    if (!stale) continue;
    rmSync(join(dir, name), { force: true });
    deleted.push(`.agentpractices/${name}`);
  }
  return deleted;
}
