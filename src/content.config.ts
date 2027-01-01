// author: Stephen Eaton
// Content collection schema: Starlight docs + optional practice metadata.
// Practice-level cross-checks (taxonomy, IDs, relations) live in scripts/check.ts.
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

// Every source carries `note`: one line saying why that source matters to this practice's rules.
// The note is required. A source with no note is a bare link, and the body's old References
// section is what used to carry these notes, so dropping it without `note` loses content.
// Permanent rule IDs (#331): one per rule in order, and every retired ID with what replaced it.
const ruleId = z.string().regex(/^R[1-9]\d*$/);
const retiredRule = z.object({
  id: ruleId,
  retired_in: z.string().regex(/^\d+\.\d+\.\d+$/),
  reason: z.enum(['split', 'merged', 'replaced', 'removed']),
  successors: z.array(z.string().regex(/^(BP-\d{4}\.)?R[1-9]\d*$/)),
  amendments: z.array(z.object({
    in: z.string().regex(/^\d+\.\d+\.\d+$/),
    note: z.string().min(1),
    previous: z.object({
      reason: z.enum(['split', 'merged', 'replaced', 'removed']),
      successors: z.array(z.string().regex(/^(BP-\d{4}\.)?R[1-9]\d*$/)),
    }),
  })).optional(),
});
const source = z.object({ title: z.string(), url: z.string().url(), note: z.string().min(1) });
// A blueprint's members (#399): slots are local names, members cite a practice ID without a
// version (selecting a blueprint locks the blueprint page only; the adopting repository lists
// each member in its own manifest, and its lock pins what that manifest selects — automatic
// member install is the select.blueprints follow-up), and each member carries its build phase,
// whether it is required, and a recorded reason a later review can retire.
const composesMember = z.object({
  id: z.string().regex(/^BP-\d{4}$/),
  phase: z.number().int().positive(),
  need: z.enum(['required', 'optional']),
  why: z.string().min(1),
});
const composesSlot = z.object({ slot: z.string().min(1), members: z.array(composesMember).min(1) });
// Slot names are unique within one blueprint — the same rule `bun run check` enforces (E_COMPOSES_SLOT_DUP).
const composesList = z.array(composesSlot).refine((slots) => new Set(slots.map((s) => s.slot)).size === slots.length, {
  message: 'composes slot names must be unique within a blueprint',
});
// The member versions a blueprint's review covered (#403): review metadata like `reviewed` and
// `review_by`, so it is excluded from content_hash and required only once a blueprint is adopted.
// A key that is not a member of this blueprint, a missing member, a version newer than the
// member's current one, and adoption without the map are `bun run check` rules (they need the
// whole corpus); the schema agrees on the shape: a map of practice ID to x.y.z.
const reviewedMembers = z.record(z.string().regex(/^BP-\d{4}$/), z.string().regex(/^\d+\.\d+\.\d+$/));

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: z.object({
        id: z.string().regex(/^BP-\d{4}$/).optional(),
        domain: z.string().regex(/^D(\.[A-Z]{2,4}){1,3}$/).optional(),
        type: z.enum(['guideline', 'pattern', 'anti-pattern', 'checklist', 'procedure', 'reference', 'blueprint']).optional(),
        roles: z.array(z.enum(['any', 'orchestrator', 'planner', 'implementer', 'reviewer', 'researcher'])).optional(),
        stage: z.array(z.enum(['plan', 'build', 'verify', 'operate'])).optional(),
        status: z.enum(['draft', 'adopted', 'deprecated']).optional(),
        version: z.string().regex(/^\d+\.\d+\.\d+$/).optional(),
        updated: z.coerce.date().optional(),
        reviewed: z.coerce.date().optional(),
        review_by: z.coerce.date().optional(),
        related: z.array(z.string()).optional(),
        superseded_by: z.string().nullable().optional(),
        sources: z.array(source).optional(),
        composes: composesList.optional(),
        reviewed_members: reviewedMembers.optional(),
        rule_ids: z.array(ruleId).optional(),
        retired_rules: z.array(retiredRule).optional(),
      }),
    }),
  }),
};
