// author: Stephen Eaton
// The harness gate for this repository — BP-0195 phase 1 pilot (#418, setup #420).
// CI runs this file from the trusted checkout of the default branch (see
// .github/workflows/harness-gate.yml); it never executes pull request code. The local
// finish hook runs it with --local as an early warning only; CI decides.
import { execFileSync } from "node:child_process";
import { type Dirent, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, cpSync } from "node:fs";
import { join } from "node:path";

// ---------- Pure logic: the protected list ----------

/** Directory prefixes: any file under these, existing or new, is protected. */
export const PROTECTED_PREFIXES = ["scripts/", ".github/workflows/", ".github/actions/", ".githooks/"];

/** Fixed exact files, plus every trusted-tree file under the test directories, plus paths that
 *  do not exist yet but would change how checks run if created. */
export function protectedExactFiles(trustedTreeFiles: string[]): string[] {
  return [
    ".github/CODEOWNERS",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "package.json",
    "bun.lock",
    "security/injection-allowlist.yaml",
    "astro.config.mjs",
    "src/content.config.ts",
    "tsconfig.json",
    "packages/cli/tsconfig.json",
    ".promptfoo-code-scan.yaml",
    ".gitignore",
    ".claude/settings.json",
    "bunfig.toml",
    ".npmrc",
    "skills/agentpractices/evals/run.ts",
    "plugins/create-practice/skills/create-practice/evals/run.ts",
    "plugins/use-practices/skills/use-practices/evals/run.ts",
    ...trustedTreeFiles.filter((f) => f.startsWith("tests/") || f.startsWith("packages/cli/tests/")),
  ];
}

// ---------- Pure logic: the diff decision ----------

export type DiffRow = { status: string; path: string };

/** Rows from `git diff --name-status --no-renames`: a rename arrives as a D row and an A row,
 *  so both paths are checked. Returns the violating rows. */
export function violations(rows: DiffRow[], exact: string[], prefixes: string[]): DiffRow[] {
  return rows.filter((r) => exact.includes(r.path) || prefixes.some((p) => r.path.startsWith(p)));
}

/** Parse `git diff --name-status` output into rows. */
export function parseDiff(out: string): DiffRow[] {
  return out
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => {
      const [status, ...rest] = l.split("\t");
      return { status: status.slice(0, 1), path: rest[rest.length - 1].trim() };
    });
}

/** Parse `git status --porcelain` output into rows: untracked files arrive as A rows, so the
 *  local finish hook sees them (BP-0021 rule 12). */
export function porcelainRows(out: string): DiffRow[] {
  return out
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => ({ status: l.slice(0, 1) === "?" ? "A" : l.slice(1, 2).trim() || "M", path: l.slice(3).trim() }));
}

/** A missing merge base is a failure, never a silent pass. */
export function requireMergeBase(mb: string | undefined | null): string {
  if (!mb || mb.trim() === "") throw new Error("no merge base for the base and head commits; the harness gate fails rather than compare the wrong commits");
  return mb.trim();
}

// ---------- Pure logic: the approval decision ----------

export type Review = { user: { login: string }; state: string; commit_id: string; submitted_at?: string };

/** The code owner's login from CODEOWNERS: the owner of the first rule that covers everything
 *  (the `*` line). Read from the trusted checkout's copy, never the candidate's. */
export function codeOwnerFromCodeowners(content: string): string {
  for (const line of content.split("\n")) {
    const m = line.match(/^\*\s+@(\S+)/);
    if (m) return m[1];
  }
  throw new Error("no `* @owner` rule found in CODEOWNERS; the harness gate fails rather than guess the approver");
}

/** Green only when the code owner's latest decisive review (APPROVED, CHANGES_REQUESTED or
 *  DISMISSED — never filtered to APPROVED first) is an approval of the exact head commit. */
export function approved(reviews: Review[], codeOwner: string, headSha: string): boolean {
  const decisive = reviews
    .filter((r) => ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state) && r.user?.login === codeOwner)
    .sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const last = decisive[decisive.length - 1];
  return !!last && last.state === "APPROVED" && last.commit_id === headSha;
}

/** Read every page of the reviews API. `fetchPage` throwing (an API error) rejects: the check
 *  fails, it never falls back to a partial read. */
export async function approvedFromApi(
  fetchPage: (page: number) => Promise<Review[]>,
  codeOwner: string,
  headSha: string,
  perPage = 100,
): Promise<boolean> {
  const all: Review[] = [];
  for (let page = 1; ; page++) {
    const batch = await fetchPage(page);
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return approved(all, codeOwner, headSha);
}

// ---------- Pure logic: the generator check's file handling ----------

export type CopyReport = { copied: string[]; rejected: string[] };

/** Copy regular files only, rejecting symlinks: nothing from the candidate can arrive as a link. */
export function copyRegularFiles(src: string, dst: string): CopyReport {
  const report: CopyReport = { copied: [], rejected: [] };
  let entries: Dirent[];
  try {
    entries = readdirSync(src, { withFileTypes: true });
  } catch {
    return report;
  }
  for (const entry of entries) {
    const s = join(src, entry.name);
    const d = join(dst, entry.name);
    if (entry.isDirectory()) {
      const sub = copyRegularFiles(s, d);
      report.copied.push(...sub.copied.map((f) => `${entry.name}/${f}`));
      report.rejected.push(...sub.rejected.map((f) => `${entry.name}/${f}`));
    } else if (entry.isSymbolicLink()) {
      report.rejected.push(entry.name);
    } else {
      mkdirSync(dst, { recursive: true });
      cpSync(s, d);
      report.copied.push(entry.name);
    }
  }
  return report;
}

/** One stat attempt per side: no check-then-use gap for a racing filesystem. */
const statOf = (p: string): { ok: boolean; dir: boolean } => {
  try {
    return { ok: true, dir: lstatSync(p).isDirectory() };
  } catch {
    return { ok: false, dir: false };
  }
};

/** One read attempt; a path that cannot be read reads as null. */
const readOf = (p: string): string | null => {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
};

/** Files that differ between two trees (changed, added or missing). Empty means identical. */
export function treeDiff(a: string, b: string, prefix = ""): string[] {
  const out: string[] = [];
  const sa = statOf(a);
  const sb = statOf(b);
  if (!sa.ok && !sb.ok) return out;
  if (sa.ok !== sb.ok || sa.dir !== sb.dir) {
    out.push(prefix.replace(/\/$/, ""));
    return out;
  }
  if (!sa.dir) {
    const ca = readOf(a);
    const cb = readOf(b);
    if (ca !== null && cb !== null && ca !== cb) out.push(prefix.replace(/\/$/, ""));
    return out;
  }
  for (const name of new Set([...readdirSync(a), ...readdirSync(b)])) {
    out.push(...treeDiff(join(a, name), join(b, name), `${prefix}${name}/`));
  }
  return out;
}

// ---------- CI mode ----------

const run = (cmd: string, args: string[], cwd?: string): string => {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", cwd, stdout: "inherit" ? undefined : undefined }).toString();
  } catch (e) {
    throw new Error(`${cmd} ${args.join(" ")} failed: ${(e as Error).message}`);
  }
};

async function ci() {
  const candidateDir = process.env.GATE_CANDIDATE_DIR ?? "../candidate";
  const baseSha = process.env.GATE_BASE_SHA ?? "";
  const headSha = process.env.GATE_HEAD_SHA ?? "";
  const prNumber = process.env.GATE_PR_NUMBER ?? "";
  for (const [name, value] of Object.entries({ GATE_BASE_SHA: baseSha, GATE_HEAD_SHA: headSha, GATE_PR_NUMBER: prNumber })) {
    if (!value) throw new Error(`${name} is not set; the harness gate fails rather than guess`);
  }

  const owner = codeOwnerFromCodeowners(readFileSync(".github/CODEOWNERS", "utf8"));
  const isApproved = async (): Promise<boolean> => {
    const api = `${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${process.env.GITHUB_REPOSITORY}/pulls/${prNumber}/reviews`;
    const token = process.env.GITHUB_TOKEN ?? "";
    return approvedFromApi(async (page) => {
      const res = await fetch(`${api}?page=${page}&per_page=100`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(`reviews API returned HTTP ${res.status}; the harness gate fails rather than read a partial review list`);
      return (await res.json()) as Review[];
    }, owner, headSha);
  };

  // Path check: candidate head vs the merge base, full history, no rename folding.
  const mb = requireMergeBase(run("git", ["merge-base", baseSha, headSha], candidateDir));
  const rows = parseDiff(run("git", ["diff", "--name-status", "--no-renames", mb, headSha], candidateDir));
  const trustedTree = run("git", ["ls-files"], ".").split("\n").filter(Boolean);
  const bad = violations(rows, protectedExactFiles(trustedTree), PROTECTED_PREFIXES);
  if (bad.length > 0 && !(await isApproved())) {
    console.error(`protected path changed without code-owner approval of ${headSha.slice(0, 10)}:`);
    for (const r of bad) console.error(`  ${r.status}\t${r.path}`);
    process.exit(1);
  }
  if (bad.length > 0) console.log(`code owner approved ${headSha.slice(0, 10)}; protected changes allowed`);

  // Generator check: trusted generator over candidate taxonomy as data. Empty the trusted copies
  // first so a file the candidate deleted cannot survive; the script writes its fixed path inside
  // this trusted checkout; compare with the candidate's committed forms as data.
  rmSync("taxonomy", { recursive: true, force: true });
  rmSync(".github/ISSUE_TEMPLATE", { recursive: true, force: true });
  const copy = copyRegularFiles(join(candidateDir, "taxonomy"), "taxonomy");
  if (copy.rejected.length > 0) {
    console.error(`symlinks rejected from candidate taxonomy/: ${copy.rejected.join(", ")}`);
    process.exit(1);
  }
  run("bun", ["scripts/gen-issue-forms.ts"], ".");
  const formDiff = treeDiff(".github/ISSUE_TEMPLATE", join(candidateDir, ".github/ISSUE_TEMPLATE"));
  if (formDiff.length > 0 && !(await isApproved())) {
    console.error(`generated issue forms are not what the trusted generator produces from this pull request's taxonomy: ${formDiff.join(", ")}`);
    console.error("change taxonomy/*.yaml, run `bun run issue-forms`, and commit the forms — or get the code owner's approval.");
    process.exit(1);
  }
  if (formDiff.length > 0) console.log(`code owner approved ${headSha.slice(0, 10)}; form changes allowed`);

  console.log("harness gate: ok");
}

// ---------- Local mode (the finish hook): early warning only ----------

function local() {
  const start = requireMergeBase(process.env.GATE_START_COMMIT ?? run("git", ["merge-base", "origin/main", "HEAD"]));
  const diffRows = parseDiff(run("git", ["diff", "--name-status", "--no-renames", start, "HEAD"]));
  const statusRows = porcelainRows(run("git", ["status", "--porcelain"]));
  const trustedTree = run("git", ["ls-tree", "-r", "--name-only", "origin/main"]).split("\n").filter(Boolean);
  const bad = violations([...diffRows, ...statusRows], protectedExactFiles(trustedTree), PROTECTED_PREFIXES);
  if (bad.length > 0) {
    console.error("local finish gate (early warning; CI decides): protected paths changed —");
    for (const r of bad) console.error(`  ${r.status}\t${r.path}`);
    process.exit(1);
  }
  console.log("local finish gate: no protected change");
}

if (import.meta.main) {
  if (process.argv.includes("--local")) local();
  else await ci();
}
