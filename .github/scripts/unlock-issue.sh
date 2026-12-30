#!/usr/bin/env bash
# Removing the claude label clears the run lock so Matt can opt in again.
set -euo pipefail

: "${GITHUB_REPOSITORY:?}"
: "${GH_TOKEN:?}"
: "${ISSUE:?}"

gh issue edit "$ISSUE" --repo "$GITHUB_REPOSITORY" --remove-label "claude-lock" || true
echo "Cleared claude-lock on issue #${ISSUE}."
