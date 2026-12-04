# Releases

The corpus has its own version (BP-0144 rule 2). One version covers the whole corpus; each practice keeps its own version and is cited on its own.

| Version | Date | Record |
| --- | --- | --- |
| 1.0.0 | 2026-12-04 | Tag `corpus-1.0.0` on `main` |

## Release procedure

1. Set `version` and `released` in `corpus.json`, and add the row above.
2. Run `bun run verify`.
3. Merge the change, then tag the merge commit on `main`:
   `git tag -a corpus-x.y.z -m "<summary>"` and `git push origin corpus-x.y.z`.
4. Create a GitHub release from the tag. The tag records the commit the version names.

Bump major when a practice is deprecated or removed or the taxonomy changes in a breaking way, minor for new practices or concepts, and patch for corrections. `bun run check` fails when this table has no row for the version in `corpus.json`.
