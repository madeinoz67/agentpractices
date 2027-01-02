#!/bin/sh
# author: Stephen Eaton
# The local finish hook for the BP-0195 phase-1 pilot (#418, setup #420). Early warning only:
# an agent with a shell can move a local ref or edit this script, so CI decides (BP-0021 rules
# 12 and 13). Wired as the Stop hook in the project settings file; the owner commits that file.
#
# Usage (what the settings file runs, and what to run by hand to see the hook work):
#   GATE_START_COMMIT="$(git merge-base origin/main HEAD)" sh scripts/finish-gate.sh; echo "exit=$?"
# GATE_START_COMMIT is the commit the branch started from; merge-base is the local proxy for it.
set -e
cd "$(git rev-parse --show-toplevel)"
GATE_START_COMMIT="${GATE_START_COMMIT:-$(git merge-base origin/main HEAD)}" exec bun scripts/gate.ts --local
