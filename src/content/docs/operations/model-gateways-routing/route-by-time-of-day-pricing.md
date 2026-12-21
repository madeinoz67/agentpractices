---
title: Cut cost with time-of-day (peak/off-peak) routing
description: Where providers price by time of day, keep their current schedule in gateway config, defer work that can wait to off-peak windows, route interactive work by current price only to evaluated models, keep sessions on one provider so caches still pay, compare expected remaining spend before moving a running session, and measure the real saving.
id: BP-0047
domain: D.OPS.GW
type: pattern
roles: [orchestrator, implementer]
stage: [plan, build, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-12-21
related: [BP-0046, BP-0041, BP-0006, BP-0039]
sources:
  - title: "LiteLLM docs — Off-peak pricing"
    url: https://docs.litellm.ai/docs/proxy/off_peak_pricing
    note: Gateway cost tracking with hours_utc windows, so reported spend reflects the time-based price rather than the list price
  - title: "Claude Code Router — Custom router"
    url: https://musistudio.github.io/claude-code-router/docs/server/advanced/custom-router
    note: The per-request router hook that chooses provider and model, where the off-peak window check is implemented
  - title: "InfoWorld — DeepSeek raises some V4 prices as AI demand strains capacity (2026)"
    url: https://www.infoworld.com/article/4209439/deepseek-raises-some-v4-prices-by-more-than-10x-as-ai-demand-strains-capacity.html
    note: Evidence that off-peak terms move without warning, which is why every window carries a source date and expiry
  - title: "OpenRouter API — List models (pricing)"
    url: https://openrouter.ai/docs/api/api-reference/models/get-models
    note: Aggregator pricing API that returns per-model rates, which the refresh job diffs against the configured table
  - title: "LiteLLM — model prices and context window map"
    url: https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json
    note: Community-maintained base price map the refresh job checks against, useful but able to lag the provider's own page
  - title: "Claude Platform docs — Batch processing"
    url: https://platform.claude.com/docs/en/build-with-claude/batch-processing
    note: "The alternative to waiting for a cheap window: a batch discount offered independently of time of day"
  - title: "Claude Platform docs — Prompt caching"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
    note: Cache writes cost more than base input (1.25x for a 5-minute TTL, 2x for 1 hour) and reads cost less (0.1x on most models); caches are isolated per organisation and workspace, so a moved session pays to rebuild (rules 18–19)
---
## Rules

### Know the schedule

1. **MUST** take peak and off-peak windows and prices from the provider's current pricing page, record them in the gateway configuration with the source, the date checked and an expiry date, and refresh them on a schedule (rules 12–17). Providers add, change and withdraw these schemes; a stale schedule routes work to the expensive window.
2. **MUST** define windows in UTC in configuration, including weekday and weekend rules, and convert to local time only for display.
3. **MUST** check how the provider bills a request that crosses a window boundary, and plan long jobs so they start and finish inside the cheap window.

### Decide what can move

4. **MUST** classify work before routing by time:

   | Work | Time routing |
   | --- | --- |
   | Interactive (a person is waiting) | Route by **current** price among evaluated models; never make a person wait for a cheap window |
   | Deferrable (nightly reports, bulk tagging, re-indexing, test generation, backlog triage) | **Queue** for the off-peak window, or send to a batch API |
   | Deadline-bound | Run off-peak if it finishes before the deadline; otherwise run now |

5. **MUST** route only to models that passed your evaluations for that work, and only to providers approved for that data ([BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/) rules 6–7). A cheaper window does not change what data may go where.
6. **SHOULD** compare off-peak pricing with batch processing for deferrable work and use whichever is cheaper for the same quality; batch APIs are often discounted independently of time of day.

### Implement it

7. **SHOULD** implement time routing in the gateway, not in each agent: a scheduled queue for deferrable jobs, and a routing rule for interactive requests.
8. **SHOULD** choose the model at the **start of a session or job** and keep it for the session. Switching provider mid-session discards the prompt cache and can cost more than the time discount saves ([BP-0041](/operations/cost-performance/budget-and-control-agent-cost/) rules 5–6). When a running session must or may move, follow rules 18–24.
9. **MUST** fall back, when the off-peak provider is slow, rate-limited or down, to the permitted route (rule 19) with the lowest expected remaining spend (rule 18), rather than letting deferred work miss its deadline. For a running session this is a mandatory move under rule 20. For work not yet started, no route holds a cached prefix, so every candidate carries its full context cost. The peak-time route is chosen when it is that route, not by default.

### Prove it

10. **SHOULD** teach the gateway's cost tracking the time-based prices (for example LiteLLM's `off_peak_pricing` with `hours_utc` windows), so reported spend matches the bill.
11. **MUST** measure the actual saving against the bill and check quality did not drop (evaluation scores, rework, failed runs) before widening the policy ([BP-0006](/operations/evaluation/evaluate-agent-output/)).

### Keep schedules and prices current

12. **MUST** give every window and price entry an expiry (for example 30 days after it was checked). When an entry expires, the router **MUST** stop using it until someone re-checks it, and raise an alert: new sessions and jobs are routed as if the expired window or price did not exist, and a running session is repriced without it and re-evaluated under rule 20. A route left with no unexpired price entry cannot be priced and is not permitted (rule 19). Failing to the standard price costs a little more; failing to a stale window can cost a lot more.
13. **MUST** run a scheduled refresh job (for example weekly, and on any provider announcement) that compares the configured windows and prices with current sources and reports every difference:
    - the provider's own pricing page or pricing/models API (authoritative);
    - aggregator APIs, such as OpenRouter's models list, which returns per-model pricing including time-based overrides;
    - community price maps, such as LiteLLM's model price file (useful for base prices, but community-maintained and can lag; confirm against the provider).
14. **MUST** apply changes through a reviewed change (pull request) with the new source and date, not by the job writing straight to production routing.
15. **MUST** reconcile the gateway's computed cost against the provider invoice at least monthly. A gap above a set threshold (for example 5%) means a stale price, a missing time rule, or cache and batch pricing not modelled; fix the table, not the report.
16. **SHOULD** recompute the expected saving after every price or window change. If the off-peak discount no longer beats the cost of delay, or a batch API is now cheaper, change the policy.
17. **MUST** recalculate UTC windows when a provider defines its windows in a local time zone that observes daylight saving, at each clock change.

### Move a running session

18. **MUST** compare routes for a session or job that is already running by **expected remaining spend**, never by token rate. Expected remaining spend on a route is the forecast cost, in currency, of finishing the session on that route, and is the sum of:
    - the remaining input tokens, split into three exclusive parts by the route's measured shares: cache reads at the cache-read price, cache writes at the cache-write price, and the rest at the uncached price, all from unexpired entries (rule 12);
    - the remaining output tokens at the route's current price;
    - on a route that does not hold the session's cached prefix, the cost of rebuilding it once: the session's current context written to the cache at the provider's cache-write price. These tokens are not part of the remaining-input forecast, so nothing is counted twice;
    - any cache storage the provider bills for the forecast remaining time.

    Every route compared **MUST** use the same forecast of remaining tokens and time, recorded with the method that produced it, so only price and cache behaviour differ. A route's measured read share is its cache-read input tokens divided by all its input tokens (cache reads, cache writes and uncached), and its write share is its cache-write input tokens divided by the same total, from the provider's usage figures ([BP-0041](/operations/cost-performance/budget-and-control-agent-cost/) rule 6), over its requests for the same work class (rule 4) in a stated window, for example the last 7 days. A route with no requests in that window is **unmeasured** and is forecast with no cache reads and every remaining input token at the higher of its cache-write and uncached price.

    Spend **MUST** be computed and compared in integer minor units (for example micro-dollars), with each component rounded up so rounding never makes a route look cheaper, and margins **MUST** be set in basis points. Floating-point comparison can move a session on a saving exactly equal to the margin.
19. **MUST** treat a route as **permitted** for a session only while it passes rule 5 for that session's work and data, is available (not down, rate-limited or slow under rule 9), can finish a deadline-bound job before its deadline, and fits the remaining budget ([BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/) rule 14). A route whose eligibility cannot be established is not permitted. The current route is a candidate only while it is permitted. A route that is not permitted is never a candidate, however cheap.
20. **MUST** decide a move as follows:
    - **Mandatory move**, when the current route stops being permitted: move to the permitted route with the lowest expected remaining spend. A rule 9 fallback is a mandatory move. Mandatory moves are never suspended. When no route is permitted, the router **MUST NOT** relax a restriction; it stops the session, reports why, and queues deferrable work (rule 4).
    - **Voluntary move**, when the current route is still permitted (for example a window opens or a price changes): move only if voluntary moves are not suspended (rule 22), the current route is measured, and the alternative is measured and saves strictly more than a set margin of the spend to stay (for example 1,000 basis points, 10%). A saving equal to the margin stays. Otherwise the session stays.
21. **MUST** record every decision the router makes under rule 20, including a decision to stay: run ID, decision time (UTC), trigger, each candidate's deployment (provider, region and pinned model version), its expected remaining spend and the inputs behind it, the price-table version, and the route chosen. **MUST** record realised spend for the chosen route from the decision time to the end of the session, or to the next decision if one supersedes it, from gateway cost tracking reconciled to the invoice (rule 15).
22. **MUST** report estimate error at each monthly reconciliation (rule 15). The population is the month's decisions not superseded by a later decision; superseded decisions are counted separately. For each decision, report the absolute error (realised − estimated spend for the chosen route, in minor units) and, where the estimate is above zero, the relative error (realised − estimated) ÷ estimated. A decision estimated at zero (for example inside a free allowance) is reported in its own count: its relative error is 0 when realised spend is also zero, and it counts as exceeding the margin when any spend is realised. A decision with no realised spend by that reconciliation is reported as unreconciled, never as accurate and never dropped. **MUST** suspend voluntary moves while the median absolute relative error over the whole population, zero-estimate decisions included, exceeds the rule 20 margin, or while any decision from an earlier month is still unreconciled. Mandatory moves continue.
23. **MUST** keep prompt reuse and response replay apart:
    - **Prompt reuse** is the provider's prompt cache: the model still runs, and only the price of a repeated prefix falls. It is held by one provider and isolated per organisation or workspace, so it never moves with the session; a moved session pays the rebuild in rule 18.
    - **Response replay** returns a stored, completed response or tool result instead of running the model. Replay **MUST** match the stored entry on the tenant, the repository and its exact revision, the relevant tool state (tool definitions and versions, and a digest of every file and resource the response depended on), the full request, and the deployment that produced it (provider, region and pinned model version, never the model name or alias alone), and that deployment **MUST** still be permitted for the request (rule 19). A missing or unknown field is a miss. Replays are not counted as cache hits in rule 18.
24. **MUST** test the move decision with at least these cases: both routes permitted, where an alternative $0.03 cheaper at token rates needs $0.05 of context rebuild, so the session stays; savings just below, exactly at and just above the margin, where only the last moves; cache writes on remaining input priced as well as the rebuild; the current route not permitted, so the session moves to the cheapest permitted route even though it is cold; a mandatory move while voluntary moves are suspended; no route permitted, so the session stops; and an unmeasured alternative, so a voluntary move does not happen.

## When to apply

Teams or developers using providers that price by time of day, with a meaningful share of work that can wait. Example: in 2026 DeepSeek priced off-peak at half the peak rate, and analysts noted most hours of the day fall in the cheap window; such schedules are set by the provider and can change at short notice.

## Examples

Claude Code Router custom router that picks a cheaper route inside an off-peak window. It uses the documented `function(config, context)` signature and always returns a valid `provider,model` string; older releases used a different signature, so check the docs for the version you run.

```js
// author: Stephen Eaton
// CCR custom router: choose route by UTC time-of-day pricing window.
// Windows are examples: copy the provider's CURRENT schedule and record when you checked it.
// Example only: a nightly window that crosses midnight UTC. Real schemes can be weekday-only.
const OFF_PEAK_UTC = [{ from: '16:30', to: '00:30' }];
const SCHEDULE = { source: '<provider pricing page>', checked: '2026-11-24', expires: '2026-12-24' };
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

function isOffPeak(now = new Date()) {
  if (now >= new Date(SCHEDULE.expires)) return false; // stale schedule: use the standard route
  const m = now.getUTCHours() * 60 + now.getUTCMinutes();
  return OFF_PEAK_UTC.some(({ from, to }) => {
    const f = toMin(from), t = toMin(to);
    return f <= t ? m >= f && m < t : m >= f || m < t; // handles windows that cross midnight
  });
}

module.exports = function (config, context) {
  // Leave background/long-context scenarios to the Router config; only move the default route.
  if (context.scenario && context.scenario !== 'default') return config.Router[context.scenario] ?? config.Router.default;
  return isOffPeak() ? 'cheap-provider,evaluated-model' : config.Router.default;
};
module.exports.isOffPeak = isOffPeak;
```

LiteLLM cost tracking for a time-priced deployment (illustrative prices):

```yaml
model_list:
  - model_name: cheap-coder
    litellm_params: { model: provider/model-name, api_key: os.environ/PROVIDER_API_KEY }
    model_info:
      off_peak_pricing:
        hours_utc: "16:30-00:30"
        input_cost_per_token: 1.35e-7
        output_cost_per_token: 5.5e-7
```

LiteLLM also supports weekday-qualified windows (`windows`, `weekdays`, `weekday_timezone`) for schemes where weekends are billed off-peak.

Scheduled refresh check (Bun). Flags expired entries and compares configured base prices with LiteLLM's community price map; run it weekly in CI and open an issue or PR on any finding:

```ts
// author: Stephen Eaton
// price-check.ts — usage: bun price-check.ts pricing.json [tolerance]
type Entry = { model: string; litellmKey?: string; inputPerToken: number; outputPerToken: number;
               source: string; checked: string; expires: string };
const MAP_URL = 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';

export function check(entries: Entry[], map: Record<string, any>, now = new Date(), tol = 0.01) {
  const findings: string[] = [];
  for (const e of entries) {
    if (now >= new Date(e.expires)) findings.push(`${e.model}: expired ${e.expires} (checked ${e.checked}) — re-check ${e.source}`);
    const ref = map[e.litellmKey ?? e.model];
    if (!ref) { findings.push(`${e.model}: not in reference map — check provider directly`); continue; }
    for (const [mine, theirs, label] of [[e.inputPerToken, ref.input_cost_per_token, 'input'],
                                         [e.outputPerToken, ref.output_cost_per_token, 'output']] as const) {
      if (typeof theirs === 'number' && Math.abs(mine - theirs) > theirs * tol)
        findings.push(`${e.model}: ${label} ${mine} vs reference ${theirs} — confirm with provider`);
    }
  }
  return findings;
}

if (import.meta.main) {
  const [file, tol] = Bun.argv.slice(2);
  const map = await (await fetch(MAP_URL)).json();
  const findings = check(await Bun.file(file).json(), map, new Date(), tol ? Number(tol) : undefined);
  findings.forEach((f) => console.log(f));
  process.exit(findings.length ? 1 : 0);
}
```

Move decision for a running session (rules 18–20, with the rule 22 suspension as a policy input). Money is integer micro-dollars for the remaining part of the session only:

```ts
// author: Stephen Eaton
// route-move.ts — choose whether a running session stays or moves (BP-0047 rules 18–22).
// Money is integer micro-dollars (micro-USD) for the REMAINING part of the session. Prices are micro-USD per
// million tokens, multipliers and shares are basis points (10000 = 100%). Every component is rounded
// UP to the next micro-USD, so rounding never makes a route look cheaper. The token forecast is shared.
export type Route = {
  id: string;                 // provider/region/pinned model version, never a model name alone
  permitted: boolean;         // rule 19: approved, available, unexpired price, meets deadline, fits budget
  holdsPrefix: boolean;       // true only for the route the session is warm on
  inputPerMTok: bigint;       // micro-USD per million input tokens, from an unexpired entry (rule 12)
  outputPerMTok: bigint;
  cacheReadBp: bigint;        // e.g. 1000n = 0.1x
  cacheWriteBp: bigint;       // e.g. 12500n = 1.25x
  readShareBp?: bigint;       // measured cache-read share of input; undefined = unmeasured
  writeShareBp?: bigint;      // measured cache-write share of input; undefined = unmeasured
  storagePerHour?: bigint;    // micro-USD per hour of cache storage, where billed
};
export type Forecast = { contextTokens: bigint; inputTokens: bigint; outputTokens: bigint; minutes: bigint };

const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;
const M = 1_000_000n, BP = 10_000n;

export function remainingSpend(r: Route, f: Forecast): { spend: bigint; measured: boolean } {
  const measured = r.readShareBp !== undefined && r.writeShareBp !== undefined;
  // Unmeasured: no reads, every input token at the higher of the cache-write and uncached price.
  const read = measured ? r.readShareBp! : 0n;
  const write = measured ? r.writeShareBp! : 0n;
  const uncachedMult = measured ? BP : (r.cacheWriteBp > BP ? r.cacheWriteBp : BP);
  const rebuild = r.holdsPrefix ? 0n : ceilDiv(f.contextTokens * r.inputPerMTok * r.cacheWriteBp, M * BP);
  const reads = ceilDiv(f.inputTokens * r.inputPerMTok * read * r.cacheReadBp, M * BP * BP);
  const writes = ceilDiv(f.inputTokens * r.inputPerMTok * write * r.cacheWriteBp, M * BP * BP);
  const uncached = ceilDiv(f.inputTokens * r.inputPerMTok * (BP - read - write) * uncachedMult, M * BP * BP);
  const output = ceilDiv(f.outputTokens * r.outputPerMTok, M);
  const storage = ceilDiv((r.storagePerHour ?? 0n) * f.minutes, 60n);
  return { spend: rebuild + reads + writes + uncached + output + storage, measured };
}

export type Policy = { marginBp: bigint; voluntaryMovesEnabled: boolean }; // rule 22 can switch voluntary moves off
export type Decision = { kind: 'stay' | 'move' | 'refuse'; to?: string; reason: string };

export function decide(current: Route, alternatives: Route[], f: Forecast, p: Policy): Decision {
  const priced = alternatives.filter((r) => r.permitted) // a route that is not permitted is never a candidate
    .map((r) => ({ r, ...remainingSpend(r, f) }))
    .sort((a, b) => (a.spend < b.spend ? -1 : a.spend > b.spend ? 1 : 0));
  if (!current.permitted) { // mandatory move, including rule 9 fallbacks; never suspended
    if (!priced.length) return { kind: 'refuse', reason: 'no permitted route: stop, report, queue deferrable work' };
    return { kind: 'move', to: priced[0].r.id, reason: 'mandatory: cheapest permitted route' };
  }
  if (!p.voluntaryMovesEnabled) return { kind: 'stay', reason: 'voluntary moves suspended (rule 22)' };
  const stay = remainingSpend(current, f);
  if (!stay.measured) return { kind: 'stay', reason: 'voluntary move needs a measured current route' };
  const best = priced.find((x) => x.measured); // voluntary moves go only to measured routes
  if (!best) return { kind: 'stay', reason: 'no permitted, measured alternative' };
  // Move only when the saving is strictly greater than the margin: (stay - best) / stay > marginBp / 10000.
  if ((stay.spend - best.spend) * BP > stay.spend * p.marginBp) return { kind: 'move', to: best.r.id, reason: 'voluntary: saving exceeds margin' };
  return { kind: 'stay', reason: 'saving does not exceed margin after rebuild' };
}
```

Tests for rule 24, run with `bun test`. The second case is the one where a $0.03 token-rate saving is reversed by a $0.05 rebuild:

```ts
// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { decide, remainingSpend, type Route, type Forecast, type Policy } from './route-move';

// $0.20 (200_000 micro-USD) to finish warm on A. B is $0.03 cheaper at token rates but must rebuild
// $0.05 of context. Shares are 0 to keep the arithmetic visible; prices are illustrative.
const f: Forecast = { contextTokens: 40_000n, inputTokens: 100_000n, outputTokens: 10_000n, minutes: 0n };
const A: Route = { id: 'provA/eu/model-a@2026-10-01', permitted: true, holdsPrefix: true,
  inputPerMTok: 1_000_000n, outputPerMTok: 10_000_000n, cacheReadBp: 1000n, cacheWriteBp: 12500n,
  readShareBp: 0n, writeShareBp: 0n };
const B: Route = { ...A, id: 'provB/eu/model-b@2026-09-15', holdsPrefix: false, outputPerMTok: 7_000_000n };
const on: Policy = { marginBp: 1000n, voluntaryMovesEnabled: true }; // 10% margin
const warm = (r: Route, out: bigint): Route => ({ ...r, holdsPrefix: true, outputPerMTok: out });

test('fixture: B is $0.03 cheaper at token rates and $0.05 to rebuild', () => {
  expect(remainingSpend(A, f).spend).toBe(200_000n);
  expect(remainingSpend(warm(B, 7_000_000n), f).spend).toBe(170_000n);
  expect(remainingSpend(B, f).spend).toBe(220_000n);
});
test('voluntary: the $0.05 rebuild reverses the $0.03 saving, so the session stays', () => {
  expect(decide(A, [B], f, on).kind).toBe('stay');
});
test('margin boundary: a saving below or equal to 10% stays, above 10% moves', () => {
  expect(decide(A, [warm(B, 8_000_100n)], f, on).kind).toBe('stay'); // 180_001: 9.9995%
  expect(decide(A, [warm(B, 8_000_000n)], f, on).kind).toBe('stay'); // 180_000: exactly 10%
  expect(decide(A, [warm(B, 7_999_900n)], f, on).kind).toBe('move'); // 179_999: 10.0005%
});
test('cache writes on remaining input are priced, not only the rebuild', () => {
  const w = { ...A, writeShareBp: 2000n }; // 20% of input written at 1.25x: +5_000 micro-USD
  expect(remainingSpend(w, f).spend).toBe(205_000n);
});
test('mandatory: current route not permitted, move to the cheapest permitted route even though cold', () => {
  const C = { ...B, id: 'provC/eu/model-c@2026-08-01', outputPerMTok: 1_000_000n, permitted: false };
  expect(decide({ ...A, permitted: false }, [B, C], f, on)).toMatchObject({ kind: 'move', to: B.id });
});
test('mandatory moves still happen while voluntary moves are suspended', () => {
  const off = { ...on, voluntaryMovesEnabled: false };
  expect(decide({ ...A, permitted: false }, [B], f, off)).toMatchObject({ kind: 'move', to: B.id });
  expect(decide(A, [warm(B, 1_000_000n)], f, off).kind).toBe('stay');
});
test('mandatory with no permitted route refuses instead of relaxing', () => {
  expect(decide({ ...A, permitted: false }, [{ ...B, permitted: false }], f, on).kind).toBe('refuse');
});
test('voluntary move with an unmeasured cache rate stays', () => {
  const cheapB = { ...B, outputPerMTok: 1_000_000n, readShareBp: undefined, writeShareBp: undefined };
  expect(decide(A, [cheapB], f, on).kind).toBe('stay');
});
```

Deferrable job scheduling: a nightly queue (cron in the off-peak window, converted from UTC) runs bulk records tagging, repository triage and embedding refreshes; anything still queued an hour before the window closes is sent to the batch API instead.

## Anti-patterns

- Hard-coding a provider's discount window once and never checking it again.
- Holding an interactive session until a cheap window opens.
- Swapping models mid-session for a few cents and losing a large cached prefix.
- Ranking a move by token rate when the new route must rebuild the context first.
- Comparing money in floating point, so a saving equal to the margin triggers a move.
- Falling back, when the current route fails, to a cheap route that is not approved for the data.
- Replaying a stored response because the prompt matches, when the repository revision or tool state has changed, or when it was produced by a deployment that is no longer permitted.
- Routing confidential data to an unapproved provider because it is cheap at night.
- Claiming savings from list prices without checking the bill.
- Windows and prices with no expiry, still routing months after the provider changed them.
- A refresh job that rewrites production routing with no review.

## Checklist

- [ ] Current schedule recorded in UTC with source and date; re-checked
- [ ] Work classified: interactive, deferrable, deadline-bound
- [ ] Only evaluated models and approved providers in the time routes
- [ ] Model chosen per session/job; fallback to peak route on failure
- [ ] Gateway cost tracking knows time-based prices; saving checked against the bill
- [ ] Every window and price has source, checked date and expiry; expired entries fall back
- [ ] Scheduled refresh job diffs against provider and reference prices; changes via PR
- [ ] Monthly reconciliation against the invoice; DST changes handled
- [ ] Running sessions move by expected remaining spend among permitted routes only; voluntary moves need measured inputs and a margin
- [ ] Every move decision recorded with its estimate; realised spend and estimate error reported monthly
- [ ] Response replay keyed on tenant, revision, tool state, request and pinned deployment
- [ ] Tests cover the rebuild reversal, a mandatory move, no permitted route and an unmeasured route

