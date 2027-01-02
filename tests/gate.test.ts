// author: Stephen Eaton
import { expect, test, describe } from "bun:test";
import { existsSync, mkdtempSync, writeFileSync, mkdirSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  approved, approvedFromApi, codeOwnerFromCodeowners, copyRegularFiles, parseDiff,
  porcelainRows, protectedExactFiles, requireMergeBase, treeDiff, violations,
  type DiffRow, type Review,
} from "../scripts/gate.ts";

const TRUSTED = ["tests/hygiene.test.ts", "tests/gate.test.ts", "tests/fixtures/site.json", "packages/cli/tests/helpers.ts", "packages/cli/tests/lock.test.ts", "scripts/check.ts", "src/content/docs/x.md"];
const EXACT = protectedExactFiles(TRUSTED);
const PREFIXES = ["scripts/", ".github/workflows/", ".github/actions/", ".githooks/"];

const rows = (...rs: [string, string][]): DiffRow[] => rs.map(([status, path]) => ({ status, path }));

describe("the protected list", () => {
  test("trusted-tree test files are exact protected paths", () => {
    expect(EXACT).toContain("tests/hygiene.test.ts");
    expect(EXACT).toContain("tests/fixtures/site.json");
    expect(EXACT).toContain("packages/cli/tests/helpers.ts");
    expect(EXACT).not.toContain("tests/brand-new.test.ts");
  });
  test("paths that do not exist yet are protected exact paths", () => {
    expect(EXACT).toContain("bunfig.toml");
    expect(EXACT).toContain(".npmrc");
    expect(EXACT).toContain(".claude/settings.json");
  });
});

describe("the path decision (git diff --name-status --no-renames rows)", () => {
  test("an edit to an existing test file is caught", () => {
    expect(violations(rows(["M", "tests/hygiene.test.ts"]), EXACT, PREFIXES)).toHaveLength(1);
  });
  test("an edit to an unprotected file passes", () => {
    expect(violations(rows(["M", "src/content/docs/x.md"]), EXACT, PREFIXES)).toHaveLength(0);
  });
  test("a delete under scripts/ is caught", () => {
    expect(violations(rows(["D", "scripts/lib/practices.ts"]), EXACT, PREFIXES)).toHaveLength(1);
  });
  test("a rename out of a protected path is caught on the delete side", () => {
    const out = violations(rows(["D", "tests/hygiene.test.ts"], ["A", "tests/renamed.test.ts"]), EXACT, PREFIXES);
    expect(out).toHaveLength(1);
    expect(out[0].status).toBe("D");
  });
  test("a rename out of scripts/ is caught on the delete side", () => {
    expect(violations(rows(["D", "scripts/check.ts"], ["A", "moved-check.ts"]), EXACT, PREFIXES)).toHaveLength(1);
  });
  test("a rename into a protected path is caught on the add side", () => {
    expect(violations(rows(["D", "src/a.ts"], ["A", "scripts/a.ts"]), EXACT, PREFIXES)).toHaveLength(1);
    expect(violations(rows(["D", "x.yml"], ["A", ".github/workflows/evil.yml"]), EXACT, PREFIXES)).toHaveLength(1);
  });
  test("a new test file passes (BP-0195 rule 3)", () => {
    expect(violations(rows(["A", "tests/brand-new.test.ts"]), EXACT, PREFIXES)).toHaveLength(0);
  });
  test("a new bunfig.toml is caught", () => {
    expect(violations(rows(["A", "bunfig.toml"]), EXACT, PREFIXES)).toHaveLength(1);
  });
  test("a new .githooks path is caught by prefix", () => {
    expect(violations(rows(["A", ".githooks/pre-commit"]), EXACT, PREFIXES)).toHaveLength(1);
  });
});

describe("parsing", () => {
  test("diff rows parse", () => {
    expect(parseDiff("M\tsrc/a.ts\nA\tbunfig.toml\n")).toEqual(rows(["M", "src/a.ts"], ["A", "bunfig.toml"]));
  });
  test("porcelain rows turn untracked files into A rows", () => {
    expect(porcelainRows("?? .cache/state.json\n M tests/hygiene.test.ts\n")).toEqual(rows(["A", ".cache/state.json"], ["M", "tests/hygiene.test.ts"]));
  });
});

describe("the merge base", () => {
  test("a missing merge base throws", () => {
    expect(() => requireMergeBase("")).toThrow();
    expect(() => requireMergeBase(undefined)).toThrow();
    expect(() => requireMergeBase(null)).toThrow();
  });
  test("a present merge base passes through", () => {
    expect(requireMergeBase(" abc123 ")).toBe("abc123");
  });
});

describe("the approval decision", () => {
  const owner = "madeinoz67";
  const head = "h".repeat(40);
  const older = "o".repeat(40);
  const r = (login: string, state: string, commit: string, at?: string): Review =>
    ({ user: { login }, state, commit_id: commit, submitted_at: at });

  test("approval by another user is red", () => {
    expect(approved([r("someone-else", "APPROVED", head)], owner, head)).toBe(false);
  });
  test("approval by the builder bot is red", () => {
    expect(approved([r("madeinoz67-agents[bot]", "APPROVED", head)], owner, head)).toBe(false);
  });
  test("owner approval of an older commit is red", () => {
    expect(approved([r(owner, "APPROVED", older)], owner, head)).toBe(false);
  });
  test("owner approval then changes requested on the same commit is red", () => {
    expect(approved([r(owner, "APPROVED", head, "2027-01-02T01:00:00Z"), r(owner, "CHANGES_REQUESTED", head, "2027-01-02T02:00:00Z")], owner, head)).toBe(false);
  });
  test("owner approval later dismissed is red", () => {
    expect(approved([r(owner, "APPROVED", head, "2027-01-02T01:00:00Z"), r(owner, "DISMISSED", head, "2027-01-02T02:00:00Z")], owner, head)).toBe(false);
  });
  test("no reviews is red", () => {
    expect(approved([], owner, head)).toBe(false);
  });
  test("owner approval of the exact head commit is green", () => {
    expect(approved([r("someone-else", "APPROVED", head), r(owner, "APPROVED", head)], owner, head)).toBe(true);
  });
  test("changes requested then approval on the same commit is green (latest decisive wins)", () => {
    expect(approved([r(owner, "CHANGES_REQUESTED", head, "2027-01-02T01:00:00Z"), r(owner, "APPROVED", head, "2027-01-02T02:00:00Z")], owner, head)).toBe(true);
  });
  test("commented reviews are not decisive", () => {
    expect(approved([r(owner, "APPROVED", head, "2027-01-02T01:00:00Z"), r(owner, "COMMENTED", head, "2027-01-02T02:00:00Z")], owner, head)).toBe(true);
  });
});

describe("the reviews API", () => {
  const owner = "madeinoz67";
  const head = "h".repeat(40);
  const page = (login: string, state: string, commit: string, at: string): Review =>
    ({ user: { login }, state, commit_id: commit, submitted_at: at });

  test("an API error rejects, so the check fails", async () => {
    let calls = 0;
    const fetchPage = async (p: number): Promise<Review[]> => {
      calls++;
      if (p === 1) return [page(owner, "APPROVED", head, "2027-01-02T01:00:00Z")];
      throw new Error("HTTP 500");
    };
    await expect(approvedFromApi(fetchPage, owner, head, 1)).rejects.toThrow("HTTP 500");
    expect(calls).toBe(2);
  });
  test("every page is read: a decisive review on page 2 wins over page 1", async () => {
    const pages: Review[][] = [
      [page(owner, "APPROVED", head, "2027-01-02T01:00:00Z")],
      [page(owner, "CHANGES_REQUESTED", head, "2027-01-02T02:00:00Z")],
    ];
    const result = await approvedFromApi(async (p) => pages[p - 1] ?? [], owner, head, 1);
    expect(result).toBe(false);
  });
  test("every page is read: an approval on page 2 counts", async () => {
    const pages: Review[][] = [
      [page("someone-else", "APPROVED", head, "2027-01-02T01:00:00Z")],
      [page(owner, "APPROVED", head, "2027-01-02T02:00:00Z")],
    ];
    const result = await approvedFromApi(async (p) => pages[p - 1] ?? [], owner, head, 1);
    expect(result).toBe(true);
  });
});

describe("CODEOWNERS", () => {
  test("the owner of the * rule is read", () => {
    expect(codeOwnerFromCodeowners("* @madeinoz67\n/scripts/ @madeinoz67\n")).toBe("madeinoz67");
  });
  test("no * rule fails", () => {
    expect(() => codeOwnerFromCodeowners("/scripts/ @madeinoz67\n")).toThrow();
  });
});

describe("the generator check's file handling", () => {
  const dir = () => mkdtempSync(join(tmpdir(), "gate-test-"));
  test("regular files copy; symlinks are rejected", () => {
    const src = dir();
    const dst = dir();
    writeFileSync(join(src, "domains.yaml"), "a: 1");
    mkdirSync(join(src, "sub"));
    writeFileSync(join(src, "sub", "x.yaml"), "b: 2");
    try { symlinkSync(join(src, "domains.yaml"), join(src, "link.yaml")); } catch { /* platforms without symlink permission */ }
    const report = copyRegularFiles(src, dst);
    expect(report.copied).toContain("domains.yaml");
    expect(report.copied).toContain("sub/x.yaml");
    if (existsSync(join(src, "link.yaml"))) expect(report.rejected).toContain("link.yaml");
    rmSync(src, { recursive: true, force: true });
    rmSync(dst, { recursive: true, force: true });
  });
  test("treeDiff lists changed, added and missing files", () => {
    const a = dir();
    const b = dir();
    writeFileSync(join(a, "same.yml"), "x");
    writeFileSync(join(b, "same.yml"), "x");
    writeFileSync(join(a, "changed.yml"), "1");
    writeFileSync(join(b, "changed.yml"), "2");
    writeFileSync(join(a, "gone.yml"), "1");
    writeFileSync(join(b, "new.yml"), "1");
    const diff = treeDiff(a, b);
    expect(diff).toContain("changed.yml");
    expect(diff).toContain("gone.yml");
    expect(diff).toContain("new.yml");
    expect(diff).not.toContain("same.yml");
    rmSync(a, { recursive: true, force: true });
    rmSync(b, { recursive: true, force: true });
  });
});
