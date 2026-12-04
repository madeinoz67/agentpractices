## Intent

<!-- What this change is for, not how it works. -->

**Door:** `two-way` | `one-way`
<!--
`two-way`: cheap to reverse. Ship it, change it if wrong.
`one-way`: expensive to undo, such as a stored shape, a public contract or
deleted user data. Spend the review here, and say below what cannot be undone.
-->

**What cannot be undone:** <!-- only when Door is `one-way` -->

**Cleanup:** `none` | `needed` | `done`
<!--
`none`: no leftover old path.
`needed`: something is left to delete later. Say what, below.
`done`: the leftovers were removed in this change.
-->

**What to delete:** <!-- only when Cleanup is `needed` -->

## System

<!-- Which building blocks this touches, and whether it composes, extends or adds. -->

- Primitive:
- Grade: `composes` | `extends` | `adds`

## Testing

<!-- The commands you ran and their results, not a claim that it works. -->
