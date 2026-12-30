#!/usr/bin/env bash
# Mark the issue so a paired opened+labeled event cannot start a second Claude run.
set -euo pipefail

: "${GITHUB_REPOSITORY:?}"
: "${GH_TOKEN:?}"
: "${ISSUE:?}"

LOCK_LABEL="claude-lock"

if ! gh label list --repo "$GITHUB_REPOSITORY" --limit 200 --json name --jq '.[].name' | grep -Fxq "$LOCK_LABEL"; then
  gh label create "$LOCK_LABEL" --repo "$GITHUB_REPOSITORY" \
    --color "ededed" \
    --description "Claude has already started a run for this issue" \
    || true
fi

gh issue edit "$ISSUE" --repo "$GITHUB_REPOSITORY" --add-label "$LOCK_LABEL"
echo "Claimed issue #${ISSUE} with ${LOCK_LABEL}."
