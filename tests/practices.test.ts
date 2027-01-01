// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { loadTaxonomy, makeTaxonomy } from '../scripts/lib/taxonomy';
import { loadPractices, validatePractices, type Composes, type Practice } from '../scripts/lib/practices';

const t = loadTaxonomy('taxonomy');
const base: Practice = {
  id: 'BP-0100', title: 'T', description: 'D', domain: 'D.SWE.CLI', type: 'guideline',
  roles: ['implementer'], stage: ['build'], status: 'draft', version: '1.0.0', updated: '2026-11-24',
  reviewed: '2026-11-24', review_by: '2027-05-24',
  related: [], superseded_by: null, sources: [], file: 'x.md', slug: 'x', body: '## Rules\n1. **MUST** x',
};
const p = (o: Partial<Practice>): Practice => ({ ...base, ...o });
const TODAY = '2026-11-25';
const codes = (ps: Practice[], tax = t, checkPath = false) => validatePractices(ps, tax, { checkPath, today: TODAY }).map((i) => i.code);

describe('loadPractices', () => {
  test('loads only files with an id and derives slug', () => {
    const ps = loadPractices('tests/fixtures/docs');
    expect(ps.map((x) => x.id)).toEqual(['BP-9001']);
    expect(ps[0].slug).toBe('software-engineering/cli/sample');
    expect(ps[0].updated).toBe('2026-11-24');
    expect(ps[0].reviewed).toBe('2026-11-24');
    expect(ps[0].review_by).toBe('2027-05-24');
  });
});

describe('validatePractices', () => {
  test('valid practice has no issues', () => expect(codes([base])).toEqual([]));
  test('unknown domain', () => expect(codes([p({ domain: 'D.SWE.XYZ' })])).toContain('E_DOMAIN'));
  test('deprecated domain', () => {
    const t2 = loadTaxonomy('taxonomy');
    const cli = t2.byId.get('D.SWE.CLI')!;
    cli.status = 'deprecated'; cli.replaced_by = 'D.SWE.API';
    expect(codes([base], t2)).toContain('E_DOMAIN_DEPREC');
  });
  test('duplicate id', () => expect(codes([base, p({ slug: 'y', file: 'y.md' })])).toContain('E_DUPID'));
  test('bad id format', () => expect(codes([p({ id: 'BP-1' })])).toContain('E_IDFMT'));
  test('unresolved related', () => expect(codes([p({ related: ['BP-0999'] })])).toContain('E_REL'));
  test('deprecated without superseded_by', () => expect(codes([p({ status: 'deprecated' })])).toContain('E_SUPER'));
  test('deprecated with unknown superseded_by', () => expect(codes([p({ status: 'deprecated', superseded_by: 'BP-0999' })])).toContain('E_SUPER'));
  test('bad facet value', () => expect(codes([p({ roles: ['wizard'] })])).toContain('E_FACET'));
  test('bad type facet', () => expect(codes([p({ type: 'essay' })])).toContain('E_FACET'));
  test('missing description', () => expect(codes([p({ description: '' })])).toContain('E_REQ'));
  test('missing Rules heading', () => expect(codes([p({ body: '## Intro\ntext' })])).toContain('E_RULES'));
  test('a rule without a leading keyword', () => expect(codes([p({ body: '## Rules\n\n1. The gateway **MUST** x.\n' })])).toContain('E_RULES'));
  test('Rules section with no normative language', () =>
    expect(codes([p({ body: '## Rules\n1. always do the thing' })])).toContain('E_NORMATIVE'));
  test('bold MUST satisfies the normative rule', () =>
    expect(codes([p({ body: '## Rules\n1. **MUST** do the thing' })])).toEqual([]));
  test('source without a url', () =>
    expect(codes([p({ sources: [{ title: 'x', note: 'n' }] as any })])).toContain('E_SOURCE'));
  test('source with a non-http url', () =>
    expect(codes([p({ sources: [{ title: 'x', url: 'ftp://x', note: 'n' }] })])).toContain('E_SOURCE'));
  test('source without a note', () =>
    expect(codes([p({ sources: [{ title: 'x', url: 'https://x.test' }] as any })])).toContain('E_SOURCE_NOTE'));
  test('source with a blank note', () =>
    expect(codes([p({ sources: [{ title: 'x', url: 'https://x.test', note: '   ' }] })])).toContain('E_SOURCE_NOTE'));
  test('https source with a note passes', () =>
    expect(codes([p({ sources: [{ title: 'x', url: 'https://x.test', note: 'why it matters' }] })])).toEqual([]));
});

describe('blueprints (#399)', () => {
  const member = (o: Partial<Composes[0]['members'][number]> = {}) =>
    ({ id: 'BP-0101', phase: 1, need: 'required', why: 'the controller decides done', ...o });
  const other = p({ id: 'BP-0101', slug: 'y', file: 'y.md' }); // a plain draft practice to compose
  const bp = (o: Partial<Practice> = {}, members: Composes[0]['members'][number][] = [member()]) =>
    p({ type: 'blueprint', composes: [{ slot: 'check', members }], ...o });
  const issues = (ps: Practice[]) => validatePractices(ps, t, { today: TODAY });

  test('a valid blueprint passes', () => expect(issues([bp(), other]).map((i) => i.code)).toEqual([]));
  test('composes on a non-blueprint is an error', () =>
    expect(codes([p({ composes: [{ slot: 'check', members: [member()] }] }), other])).toContain('E_COMPOSES_TYPE'));
  test('a blueprint with no composes is an error', () =>
    expect(codes([bp({ composes: undefined })])).toContain('E_COMPOSES_EMPTY'));
  test('an empty composes list is an error', () =>
    expect(codes([bp({ composes: [] })])).toContain('E_COMPOSES_EMPTY'));
  test('an unknown member id is an error', () =>
    expect(codes([bp({}, [member({ id: 'BP-0999' })])])).toContain('E_COMPOSES_MEMBER'));
  test('a member listed twice, across slots, is an error', () => {
    const twice = p({ type: 'blueprint', composes: [
      { slot: 'check', members: [member()] },
      { slot: 'review', members: [member()] },
    ] });
    expect(codes([twice, other])).toContain('E_COMPOSES_DUP');
  });
  test('a deprecated member is an error', () =>
    expect(codes([bp({}, [member()]), p({ id: 'BP-0101', slug: 'y', file: 'y.md', status: 'deprecated', superseded_by: 'BP-0100' })]))
      .toContain('E_COMPOSES_MEMBER_DEPRECATED'));
  test('a blueprint as a member is an error (no nesting)', () => {
    const inner = bp({ id: 'BP-0101', slug: 'y', file: 'y.md' }, [member({ id: 'BP-0100' })]);
    expect(codes([bp(), inner])).toContain('E_COMPOSES_MEMBER_BLUEPRINT');
  });
  test('a blueprint that lists itself says so', () => {
    const self = p({ type: 'blueprint', composes: [{ slot: 'check', members: [member({ id: 'BP-0100' })] }] });
    const [found] = validatePractices([self], t, { today: TODAY }).filter((i) => i.code === 'E_COMPOSES_MEMBER_BLUEPRINT');
    expect(found?.msg).toContain('itself');
  });
  test('an adopted blueprint with a required draft member is an error', () =>
    expect(codes([bp({ status: 'adopted' }), other])).toContain('E_COMPOSES_ADOPTED_DRAFT'));
  test('an adopted blueprint tolerates an optional draft member', () =>
    expect(codes([bp({ status: 'adopted' }, [member({ need: 'optional' })]), other])).not.toContain('E_COMPOSES_ADOPTED_DRAFT'));
  test('a member updated after the blueprint was reviewed warns', () => {
    const moved = p({ id: 'BP-0101', slug: 'y', file: 'y.md', updated: '2026-11-25', reviewed: '2026-11-25', review_by: '2027-05-25' });
    const found = issues([bp(), moved]);
    expect(found.map((i) => [i.level, i.code])).toContainEqual(['warn', 'W_COMPOSES_STALE']);
    expect(found[0].msg).toContain('BP-0101 updated 2026-11-25');
  });
  test('a member updated on the reviewed date does not warn', () =>
    expect(issues([bp(), other]).map((i) => i.code)).not.toContain('W_COMPOSES_STALE'));
  // Review fixes (#399): shape errors, red before the fix that introduced each code.
  test('composes on a non-blueprint is an error even when the list is empty', () =>
    expect(codes([p({ composes: [] })])).toContain('E_COMPOSES_TYPE'));
  test('a slot with an empty name is an error', () =>
    expect(codes([p({ type: 'blueprint', composes: [{ slot: '', members: [member()] }] }), other])).toContain('E_COMPOSES_SLOT'));
  test('a slot with no members is an error', () =>
    expect(codes([p({ type: 'blueprint', composes: [{ slot: 'check', members: [] }] })])).toContain('E_COMPOSES_SLOT'));
  test('two slots with the same name in one blueprint are an error', () =>
    expect(codes([p({ type: 'blueprint', composes: [
      { slot: 'check', members: [member()] },
      { slot: 'check', members: [member({ id: 'BP-0100' })] },
    ] }), other])).toContain('E_COMPOSES_SLOT_DUP'));
  test('a phase that is not a positive integer is an error', () => {
    for (const phase of [Number.NaN, 0, -1, 1.5]) {
      expect(codes([bp({}, [member({ phase })]), other])).toContain('E_COMPOSES_PHASE');
    }
  });
  test('a need that is not required or optional is an error', () =>
    expect(codes([bp({}, [member({ need: 'requried' })]), other])).toContain('E_COMPOSES_NEED'));
  test('an empty why is an error', () =>
    expect(codes([bp({}, [member({ why: '   ' })]), other])).toContain('E_COMPOSES_WHY'));
  test('a misspelt need does not let an adopted blueprint skip the draft-member rule', () =>
    expect(codes([bp({ status: 'adopted' }, [member({ need: 'requried' })]), other])).toContain('E_COMPOSES_NEED'));
});

describe('path follows taxonomy', () => {
  test('practice outside its domain folder is an error', () =>
    expect(codes([p({ slug: 'operations/evaluation/x' })], t, true)).toContain('E_PATH'));
  test('practice inside its domain folder passes', () =>
    expect(codes([p({ slug: 'software-engineering/cli-design/x' })], t, true)).toEqual([]));
});

import { findUnidentified } from '../scripts/lib/practices';
describe('review fixes', () => {
  test('markdown under a domain folder without an id is an error; root pages are exempt', () => {
    const issues = findUnidentified('tests/fixtures/noid', t);
    expect(issues.map((i) => i.code)).toEqual(['E_NOID']);
    expect(issues[0].msg).toContain('forgot.md');
  });
  test('filename must be lower-case kebab so catalog urls match Starlight urls', () =>
    expect(codes([p({ slug: 'software-engineering/cli-design/My Practice' })])).toContain('E_SLUG'));
});

import { seeAlso } from '../scripts/lib/practices';
describe('seeAlso', () => {
  const a = p({ id: 'BP-0100', slug: 'x/a', title: 'A', related: ['BP-0102', 'BP-0101'] });
  const b = p({ id: 'BP-0101', slug: 'x/b', title: 'B', related: [] });
  const c = p({ id: 'BP-0102', slug: 'x/c', title: 'C', related: ['BP-0100'] });
  test('lists related practices in the order given, with title and slug', () =>
    expect(seeAlso(a, [a, b, c])).toEqual([{ id: 'BP-0102', title: 'C', slug: 'x/c' }, { id: 'BP-0101', title: 'B', slug: 'x/b' }]));
  test('adds practices that point back (reverse links) after the declared ones, without duplicates', () =>
    expect(seeAlso(b, [a, b, c]).map((x) => x.id)).toEqual(['BP-0100']));
  test('unknown related IDs are skipped', () =>
    expect(seeAlso(p({ id: 'BP-0103', related: ['BP-0999'] }), [a]).map((x) => x.id)).toEqual([]));
  test('never lists itself', () =>
    expect(seeAlso(p({ id: 'BP-0104', related: ['BP-0104'] }), [p({ id: 'BP-0104' })])).toEqual([]));
});

import { blueprintMembers } from '../scripts/lib/practices';
describe('blueprintMembers (#405)', () => {
  const memberA = p({ id: 'BP-9101', slug: 'x/a', title: 'A', status: 'adopted' });
  const memberB = p({ id: 'BP-9102', slug: 'x/b', title: 'B', status: 'draft' });
  const composes: Composes[] = [
    { slot: 'check', members: [{ id: 'BP-9101', phase: 1, need: 'required', why: 'the controller decides done' }] },
    { slot: 'review', members: [{ id: 'BP-9102', phase: 4, need: 'optional', why: 'shows whether the reviewer can be trusted' }] },
  ];
  const bp = p({ id: 'BP-9100', type: 'blueprint', composes });

  test('one entry per slot in frontmatter order, each member resolved to its own page, title and status', () =>
    expect(blueprintMembers(bp, [bp, memberA, memberB])).toEqual([
      { slot: 'check', members: [{ phase: 1, id: 'BP-9101', title: 'A', slug: 'x/a', need: 'required', status: 'adopted', why: 'the controller decides done' }] },
      { slot: 'review', members: [{ phase: 4, id: 'BP-9102', title: 'B', slug: 'x/b', need: 'optional', status: 'draft', why: 'shows whether the reviewer can be trusted' }] },
    ]));
  test('members within a slot keep their frontmatter order', () => {
    const two = p({ id: 'BP-9100', type: 'blueprint', composes: [{ slot: 'check', members: [
      { id: 'BP-9102', phase: 2, need: 'optional', why: 'second' },
      { id: 'BP-9101', phase: 1, need: 'required', why: 'first' },
    ] }] });
    expect(blueprintMembers(two, [memberA, memberB])[0].members.map((m) => m.id)).toEqual(['BP-9102', 'BP-9101']);
  });
  test('an unknown member ID is skipped, and a slot left empty is dropped', () =>
    expect(blueprintMembers(p({ id: 'BP-9100', type: 'blueprint', composes: [
      { slot: 'check', members: [{ id: 'BP-9999', phase: 1, need: 'required', why: 'gone' }] },
      { slot: 'review', members: [{ id: 'BP-9101', phase: 2, need: 'optional', why: 'here' }] },
    ] }), [memberA])).toEqual([{ slot: 'review', members: [{ phase: 2, id: 'BP-9101', title: 'A', slug: 'x/a', need: 'optional', status: 'adopted', why: 'here' }] }]));
  test('a practice with no composes has no members', () => expect(blueprintMembers(p({ id: 'BP-9001' }), [memberA])).toEqual([]));
});

describe('review dates', () => {
  test('missing reviewed', () => expect(codes([p({ reviewed: '' })])).toContain('E_REQ'));
  test('missing review_by', () => expect(codes([p({ review_by: '' })])).toContain('E_REQ'));
  test('review_by must be after reviewed', () => expect(codes([p({ review_by: '2026-11-24' })])).toContain('E_REVIEW'));
  test('reviewed cannot be in the future', () =>
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-12-01', review_by: '2027-03-01' })])).toContain('E_REVIEW'));
  test('review interval at most 12 months', () => expect(codes([p({ review_by: '2027-12-01' })])).toContain('E_REVIEW'));
  test('changing a page counts as reviewing it', () =>
    expect(codes([p({ updated: '2026-11-25', reviewed: '2026-11-24' })])).toContain('E_REVIEW'));
  test('overdue review is a warning, not an error', () => {
    const issues = validatePractices([p({ reviewed: '2026-01-10', updated: '2026-01-10', review_by: '2026-07-10' })], t, { today: TODAY });
    expect(issues.map((i) => [i.level, i.code])).toEqual([['warn', 'W_REVIEW_DUE']]);
  });
});

// #404: `updated` was never format-checked, and both date rules compared it as a raw string, so a
// non-padded day (`2026-11-5`) passed outright, or made a correct page report the wrong thing.
describe('updated is a real ISO date (#404)', () => {
  test('a non-padded updated is an error', () => expect(codes([p({ updated: '2026-11-5' })])).toContain('E_UPDATED'));
  test('the error names the value and the expected format', () => {
    const [found] = validatePractices([p({ updated: '2026-11-5' })], t, { today: TODAY }).filter((i) => i.code === 'E_UPDATED');
    expect(found?.level).toBe('error');
    expect(found?.msg).toContain('2026-11-5');
    expect(found?.msg).toContain('YYYY-MM-DD');
  });
  test('every non-padded or non-day spelling of updated is an error', () => {
    for (const updated of ['2026-1-5', '2026-11-5', '2026-1-05', '26-11-24', 'yesterday', '2026-11-24T00:00:00Z', ' 2026-11-24 ']) {
      expect(codes([p({ updated })])).toContain('E_UPDATED');
    }
  });
  // The regex alone would pass 2026-13-45, and Date.parse alone rolls 2026-02-31 into March.
  test('a day that does not exist is an error', () => {
    for (const updated of ['2026-13-45', '2026-02-31', '2026-00-10', '2026-11-32']) {
      expect(codes([p({ updated })])).toContain('E_UPDATED');
    }
  });
  test('a blank updated is only the required-field error', () => {
    expect(codes([p({ updated: '' })])).toEqual(['E_REQ']);
    expect(codes([p({ updated: '   ' })])).toEqual(['E_REQ']);
  });
  test('a well-formed updated raises nothing', () =>
    expect(codes([p({ updated: '2026-11-04' })])).toEqual([]));
});

describe('date rules compare dates, not strings (#404)', () => {
  test('an updated earlier than reviewed is not an error when both are padded', () =>
    expect(codes([p({ updated: '2026-11-04', reviewed: '2026-11-24', review_by: '2027-05-24' })])).toEqual([]));
  test('an updated equal to reviewed is not an error', () =>
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-05-24' })])).toEqual([]));
  test('an updated later than reviewed is still an error', () =>
    expect(codes([p({ updated: '2026-11-25', reviewed: '2026-11-24', review_by: '2027-05-24' })])).toContain('E_REVIEW'));
  // Red before the fix: '2026-11-24' < '2026-11-5' is true as a string, so a page updated on
  // 5 November was told it had been updated after it was reviewed on 24 November.
  test('a non-padded updated earlier than reviewed raises no review error', () =>
    expect(codes([p({ updated: '2026-11-5', reviewed: '2026-11-24' })])).not.toContain('E_REVIEW'));
  test('a non-padded updated on the reviewed day raises no review error', () =>
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-05-24' })])).not.toContain('E_REVIEW'));
  test('review_by must be after reviewed as dates, at the boundary too', () => {
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2026-11-24' })])).toContain('E_REVIEW');
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2026-11-25' })])).not.toContain('E_REVIEW');
  });
  test('a reviewed day in the future is still an error', () =>
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-26', review_by: '2027-05-26' })])).toContain('E_REVIEW'));
  test('review_by more than 12 months after reviewed is still an error', () => {
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-11-26' })])).toContain('E_REVIEW');
    expect(codes([p({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-11-25' })])).not.toContain('E_REVIEW'); // exactly 366 days
  });

  const stale = (member: Partial<Practice>, blueprint: Partial<Practice> = {}) => {
    const bp = p({ type: 'blueprint', composes: [{ slot: 'check', members: [{ id: 'BP-0101', phase: 1, need: 'required', why: 'w' }] }], ...blueprint });
    return codes([bp, p({ id: 'BP-0101', slug: 'y', file: 'y.md', ...member })]);
  };
  test('a member updated after the blueprint was reviewed still warns', () =>
    expect(stale({ updated: '2026-11-25', reviewed: '2026-11-25', review_by: '2027-05-25' })).toContain('W_COMPOSES_STALE'));
  test('a member updated on the reviewed day does not warn', () =>
    expect(stale({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-05-24' })).not.toContain('W_COMPOSES_STALE'));
  // Red before the fix: '2026-11-5' > '2026-11-24' is true as a string, so a member changed on
  // 5 November made its blueprint, reviewed on 24 November, look stale.
  test('a member with a non-padded updated earlier than the review raises no stale warning', () => {
    const found = stale({ updated: '2026-11-5', reviewed: '2026-11-5', review_by: '2027-05-05' });
    expect(found).not.toContain('W_COMPOSES_STALE');
    expect(found).toContain('E_UPDATED'); // the member's own malformed date is what gets reported
  });
  test('a blueprint with a malformed reviewed raises no stale warning', () =>
    expect(stale({ updated: '2026-11-24', reviewed: '2026-11-24', review_by: '2027-05-24' }, { updated: '2026-11-5', reviewed: '2026-11-5' }))
      .not.toContain('W_COMPOSES_STALE'));
});

import { sectionIssues, coverageIssues } from '../scripts/lib/practices';
describe('coverage', () => {
  const tax = makeTaxonomy('0.0.1', [
    { id: 'D.AA', label: 'A', definition: 'A a.', status: 'active' },
    { id: 'D.AA.BB', broader: 'D.AA', label: 'B', definition: 'A b.', status: 'active' },
    { id: 'D.AA.CC', broader: 'D.AA', label: 'C', definition: 'A c.', status: 'active' },
  ], t.facets);
  const at = (domain: string) => p({ domain });
  const covered = [at('D.AA.BB'), at('D.AA.CC')];
  const codes = (ps = covered, ex: { id: string; reason: string; owner: string }[] = []) =>
    coverageIssues(ps, tax, ex).map((i) => i.code);

  test('a leaf with no active practice is a gap', () => expect(codes([at('D.AA.BB')])).toEqual(['E_COVERAGE']));
  test('an exception records the gap', () =>
    expect(codes([at('D.AA.BB')], [{ id: 'D.AA.CC', reason: 'covered by a vendor guide', owner: 'stephen' }])).toEqual([]));
  test('an exception that is no longer needed is a failure', () =>
    expect(codes(covered, [{ id: 'D.AA.BB', reason: 'x', owner: 's' }])).toEqual(['E_COVERAGE_STALE']));
  test('an exception for an unknown or non-leaf domain is a failure', () =>
    expect(codes(covered, [{ id: 'D.AA', reason: 'x', owner: 's' }])).toEqual(['E_COVERAGE_EXCEPTION']));
  test('an invalid exception does not suppress the gap', () =>
    expect(codes([at('D.AA.BB')], [{ id: 'D.AA.CC', reason: '', owner: '' }])).toEqual(['E_COVERAGE', 'E_COVERAGE_EXCEPTION']));
  test('a deprecated practice does not cover its domain', () =>
    expect(coverageIssues([p({ domain: 'D.AA.BB', status: 'deprecated', superseded_by: 'BP-0100' }), at('D.AA.CC')], tax).map((i) => i.code))
      .toContain('E_COVERAGE'));
});
describe('page template', () => {
  const section = (h: string) => `## ${h}\n\n1. **MUST** x`;
  const full = ['Rules', 'When to apply', 'Procedure', 'Examples', 'Anti-patterns', 'Checklist'].map(section).join('\n\n');
  const warns = (body: string, type = 'guideline') => sectionIssues(p({ body, type })).map((i) => i.code);
  test('a page with every section in order has no warning', () => expect(warns(full)).toEqual([]));
  test('an extra section does not break the order', () =>
    expect(warns(full.replace(section('Examples'), `${section('How it works')}\n\n${section('Examples')}`))).toEqual([]));
  test('a section out of order is reported', () =>
    expect(warns(['Rules', 'Examples', 'When to apply', 'Anti-patterns', 'Checklist'].map(section).join('\n\n'))).toContain('W_SECTION_ORDER'));
  test('a missing section is reported', () => expect(warns('## Rules\n\n1. **MUST** x\n\n## Checklist')).toContain('W_SECTION_MISSING'));
  test('Procedure is required only on a procedure', () => {
    const noProcedure = full.replace(/\n\n## Procedure\n\n1\. \*\*MUST\*\* x/, '');
    expect(warns(noProcedure)).toEqual([]);
    expect(warns(noProcedure, 'procedure')).toContain('W_SECTION_MISSING');
  });
  test('the warning names the practice and the file', () => {
    const [issue] = sectionIssues(p({ body: '## Rules\n\n1. **MUST** x' }));
    expect(issue.msg).toContain('BP-0100');
    expect(issue.msg).toContain('x.md');
  });
});

import { sourceLinks } from '../scripts/lib/practices';
describe('sourceLinks', () => {
  test('returns title, url, host and note for each http(s) source, in order', () =>
    expect(sourceLinks([
      { title: 'NIST AI RMF', url: 'https://www.nist.gov/itl/ai-risk-management-framework', note: 'the risk categories the rules map to' },
      { title: 'Paper', url: 'http://arxiv.org/abs/1', note: 'the measured effect' },
    ])).toEqual([
      { title: 'NIST AI RMF', url: 'https://www.nist.gov/itl/ai-risk-management-framework', host: 'nist.gov', note: 'the risk categories the rules map to' },
      { title: 'Paper', url: 'http://arxiv.org/abs/1', host: 'arxiv.org', note: 'the measured effect' },
    ]));
  test('drops anything that is not an http(s) URL', () =>
    expect(sourceLinks([{ title: 'bad', url: 'javascript:alert(1)', note: 'n' }, { title: 'rel', url: '/x', note: 'n' }, { title: 'ok', url: 'https://example.org', note: 'n' }]).map((s) => s.title)).toEqual(['ok']));
  test('trims the note', () =>
    expect(sourceLinks([{ title: 'ok', url: 'https://example.org', note: '  spaced  ' }])[0].note).toBe('spaced'));
  test('handles missing sources', () => expect(sourceLinks(undefined)).toEqual([]));
});

// #403: reviewed_members. Every error path runs through loadPractices on a temporary corpus —
// the loader's YAML shapes, not objects built in the test — and no test pins a count of live pages.
describe('reviewed_members (#403)', () => {
  const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
  const { tmpdir } = require('node:os');
  const { join } = require('node:path');
  const { contentHash } = require('../scripts/lib/version-guard');
  const tax403 = makeTaxonomy('0.0.1', [
    { id: 'D.AA', label: 'A', definition: 'A a.', status: 'active' },
    { id: 'D.AA.BB', broader: 'D.AA', label: 'B', definition: 'A b.', status: 'active' },
  ], t.facets);
  const rm = (v: string): Record<string, string> => ({ reviewed_members: `\n  ${v}` });
  const page = (fm: string) => `---\n${fm.trim()}\n---\n## Rules\n\n1. **MUST** x.\n`;
  // Frontmatter builders take overrides by key, so a test never emits duplicate YAML keys.
  const memberFm = (id: string, over: Record<string, string> = {}) =>
    Object.entries(Object.assign({
      title: `Member ${id}`, description: 'A member.', id, domain: 'D.AA.BB', type: 'guideline',
      roles: '[implementer]', stage: '[build]', status: 'draft', version: '1.0.0',
      rule_ids: '[R1]', updated: '2026-11-01', reviewed: '2026-11-01', review_by: '2027-05-01',
    }, over)).map(([k, v]) => `${k}: ${v}`).join('\n');
  const blueprintFm = (over: Record<string, string> = {}, members = '      - { id: BP-9101, phase: 1, need: required, why: "w" }') =>
    Object.entries(Object.assign({
      title: 'Fixture blueprint', description: 'A blueprint.', id: 'BP-9000', domain: 'D.AA.BB',
      type: 'blueprint', roles: '[orchestrator]', stage: '[build]', status: 'draft',
      version: '1.0.0', rule_ids: '[R1]', updated: '2026-11-02', reviewed: '2026-11-02',
      review_by: '2027-05-02', composes: `\n  - slot: check\n    members:\n${members}`,
    }, over)).map(([k, v]) => `${k}: ${v}`).join('\n');
  const run = (files: Record<string, string>) => {
    const d = mkdtempSync(join(tmpdir(), 'rm403-'));
    try {
      for (const [name, content] of Object.entries(files)) writeFileSync(join(d, name), content);
      const ps = loadPractices(d);
      const issues = validatePractices(ps, tax403, { today: '2026-11-25' });
      return { ps, codes: issues.map((i) => i.code), warns: issues.filter((i) => i.level === 'warn').map((i) => `${i.code}: ${i.msg}`) };
    } finally { rmSync(d, { recursive: true, force: true }); }
  };

  test('a complete map at current versions raises nothing', () => {
    const r = run({ 'bp.md': page(blueprintFm(rm('BP-9101: 1.0.0'))), 'm.md': page(memberFm('BP-9101')) });
    expect(r.codes).toEqual([]);
    expect(r.warns).toEqual([]);
  });
  test('the field on a non-blueprint is an error', () => {
    const r = run({ 'g.md': page(memberFm('BP-9101', rm('BP-9101: 1.0.0'))) });
    expect(r.codes).toContain('E_REVIEWED_MEMBERS_TYPE');
  });
  test('a value that is not a map is an error', () => {
    const r = run({ 'bp.md': page(blueprintFm({ reviewed_members: ' [BP-9101]' })), 'm.md': page(memberFm('BP-9101')) });
    expect(r.codes).toContain('E_REVIEWED_MEMBERS_MAP');
  });
  test('a key that is not a member of this blueprint is an error', () => {
    const files = {
      'bp.md': page(blueprintFm(rm('BP-9101: 1.0.0\n  BP-9424: 1.0.0\n  BP-9102: 1.0.0'))),
      'm.md': page(memberFm('BP-9101')),
      'm2.md': page(memberFm('BP-9102')), // a practice, but not in composes
    };
    const r = run(files);
    expect(r.codes.filter((c) => c === 'E_REVIEWED_MEMBERS_MEMBER').length).toBe(2);
  });
  test('a member missing from the map is an error', () => {
    const two = '      - { id: BP-9101, phase: 1, need: optional, why: "w" }\n      - { id: BP-9102, phase: 1, need: optional, why: "w" }';
    const r = run({
      'bp.md': page(blueprintFm(rm('BP-9101: 1.0.0'), two)),
      'm.md': page(memberFm('BP-9101')), 'm2.md': page(memberFm('BP-9102')),
    });
    expect(r.codes).toContain('E_REVIEWED_MEMBERS_MISSING');
  });
  test('a version not written x.y.z is an error', () => {
    const r = run({ 'bp.md': page(blueprintFm(rm('BP-9101: 1.2'))), 'm.md': page(memberFm('BP-9101')) });
    expect(r.codes).toContain('E_REVIEWED_MEMBERS_VERSION');
  });
  test('a recorded version newer than the member current one is an error', () => {
    const r = run({ 'bp.md': page(blueprintFm(rm('BP-9101: 1.0.1'))), 'm.md': page(memberFm('BP-9101')) });
    expect(r.codes).toContain('E_REVIEWED_MEMBERS_FUTURE');
  });
  test('an adopted blueprint without the map is an error; a draft may leave it out', () => {
    const one = '      - { id: BP-9101, phase: 1, need: optional, why: "w" }';
    const adopted = { 'bp.md': page(blueprintFm({ status: 'adopted' }, one)), 'm.md': page(memberFm('BP-9101', { status: 'adopted' })) };
    expect(run(adopted).codes).toContain('E_REVIEWED_MEMBERS_REQUIRED');
    const draft = { 'bp.md': page(blueprintFm({}, one)), 'm.md': page(memberFm('BP-9101')) };
    expect(run(draft).codes).toEqual([]);
  });
  test('with the map, only a higher major warns, naming the member and both versions', () => {
    const r = run({
      'bp.md': page(blueprintFm(rm('BP-9101: 1.3.0'))),
      'm.md': page(memberFm('BP-9101', { version: '2.0.0', updated: '2026-12-01' })), // updated after reviewed: the date warning must stay silent
    });
    expect(r.warns.length).toBe(1);
    expect(r.warns[0]).toContain('W_REVIEWED_MEMBERS_MAJOR');
    for (const part of ['BP-9101', '1.3.0', '2.0.0']) expect(r.warns[0]).toContain(part);
  });
  test('with the map, a patch bump warns nothing', () => {
    const r = run({
      'bp.md': page(blueprintFm(rm('BP-9101: 1.0.0'))),
      'm.md': page(memberFm('BP-9101', { version: '1.1.0', updated: '2026-12-01' })),
    });
    expect(r.warns).toEqual([]);
  });
  test('without the map, the date warning from #399 still fires', () => {
    const r = run({ 'bp.md': page(blueprintFm()), 'm.md': page(memberFm('BP-9101', { updated: '2026-12-01' })) });
    expect(r.warns.map((w) => w.split(':')[0])).toEqual(['W_COMPOSES_STALE']);
  });
  test('reviewed_members is out of content_hash: adding it changes no hash', () => {
    const withMap = run({ 'bp.md': page(blueprintFm(rm('BP-9101: 1.0.0'))), 'm.md': page(memberFm('BP-9101')) });
    const withoutMap = run({ 'bp.md': page(blueprintFm()), 'm.md': page(memberFm('BP-9101')) });
    const a = withMap.ps.find((x) => x.id === 'BP-9000')!;
    const b = withoutMap.ps.find((x) => x.id === 'BP-9000')!;
    expect(contentHash(a)).toBe(contentHash(b));
  });
});
