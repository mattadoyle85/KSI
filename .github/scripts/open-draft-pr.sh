#!/usr/bin/env bash
# Open a draft pull request for a Claude issue run, or finish cleanly when
# Claude commented without pushing a branch. Only trusted same-repo PRs count
# as already covering the issue.
set -euo pipefail

: "${GITHUB_REPOSITORY:?}"
: "${GITHUB_SERVER_URL:?}"
: "${GITHUB_REF_NAME:?}"
: "${GITHUB_RUN_ID:?}"
: "${GH_TOKEN:?}"
: "${ISSUE:?}"

OWNER="mattadoyle85"

comment() {
  gh issue comment "$ISSUE" --repo "$GITHUB_REPOSITORY" --body "$1"
}

existing=$(gh pr list --repo "$GITHUB_REPOSITORY" --state open --limit 100 \
  --json number,title,body,headRefName,url,isDraft,author,isCrossRepository,headRepositoryOwner)
match=$(jq -r --arg n "$ISSUE" --arg owner "$OWNER" --arg repo_owner "${GITHUB_REPOSITORY%%/*}" '
  def trusted:
    (.isCrossRepository != true) and
    ((.headRepositoryOwner.login // "") == $repo_owner) and
    (
      (.author.login == $owner) or
      (.author.login == "claude") or
      (.author.login == "claude[bot]") or
      (.author.login == "github-actions") or
      (.author.login == "github-actions[bot]")
    );
  map(select(
    trusted and (
      (.headRefName | test("claude/issue-" + $n + "(-|$)")) or
      ((.title + "\n" + (.body // "")) | test("(?i)(refs|closes|fixes) #" + $n + "([^0-9]|$)"))
    )
  )) | .[0] // empty
' <<<"$existing")
if [ -n "$match" ]; then
  url=$(jq -r '.url' <<<"$match")
  draft=$(jq -r '.isDraft' <<<"$match")
  if [ "$draft" != "true" ]; then
    echo "::warning::Pull request ${url} is not a draft. Leaving it unchanged for Matt's review."
  fi
  echo "Draft pull request already open: ${url}"
  exit 0
fi

BRANCH="${BRANCH:-}"
if [ -z "$BRANCH" ]; then
  BRANCH=$(gh api "repos/${GITHUB_REPOSITORY}/branches?per_page=100" --paginate --jq \
    ".[].name | select(test(\"^claude/issue-${ISSUE}(-|$)\"))" | head -n 1 || true)
fi

if [ -z "$BRANCH" ]; then
  echo "Claude did not push a branch."
  comment "Claude finished without pushing a branch, so no pull request was opened. This usually means the issue was answered with a comment only, or the run stopped before any commits. See the workflow log: ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
  exit 0
fi

if ! [[ "$BRANCH" =~ ^claude/issue-${ISSUE}(-[A-Za-z0-9._-]+)?$ ]]; then
  echo "::error::Refusing to open a pull request from unexpected branch ${BRANCH}."
  exit 1
fi

auth_header="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"

if ! git -c "http.${GITHUB_SERVER_URL}/.extraheader=${auth_header}" \
  ls-remote --exit-code --heads origin "refs/heads/${BRANCH}" >/dev/null; then
  echo "Remote branch ${BRANCH} does not exist."
  comment "Claude finished without pushing \`${BRANCH}\`, so no pull request was opened. This usually means the run posted a comment only, or stopped before any commits. See the workflow log: ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
  exit 0
fi

if ! git -c "http.${GITHUB_SERVER_URL}/.extraheader=${auth_header}" fetch origin \
  "+refs/heads/${GITHUB_REF_NAME}:refs/remotes/origin/${GITHUB_REF_NAME}" \
  "+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}"; then
  echo "Could not fetch ${BRANCH}."
  comment "Claude's branch \`${BRANCH}\` could not be fetched, so no pull request was opened. See the workflow log: ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
  exit 0
fi

ahead=$(git rev-list --count "origin/${GITHUB_REF_NAME}..origin/${BRANCH}")
if [ "$ahead" -eq 0 ]; then
  echo "Branch ${BRANCH} has no commits ahead of the default branch."
  comment "Claude finished without new commits on \`${BRANCH}\`. No pull request was opened."
  exit 0
fi

title=$(gh issue view "$ISSUE" --repo "$GITHUB_REPOSITORY" --json title --jq .title)
body=$(printf '%s\n' \
  "Refs #${ISSUE}" \
  "" \
  "Draft for Matt's review. Claude implemented missing work from the issue." \
  "" \
  "- Left as a draft on purpose. Do not merge until Matt has reviewed it." \
  "- Merging a change under \`backend/server\` deploys the live Render backend from \`main\`." \
  "- The website (\`gh-pages\`), admin console, Firestore rules, and app-store builds are published separately. This run does not publish them." \
  "" \
  "Claude run: ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}")
url=$(gh pr create --repo "$GITHUB_REPOSITORY" --draft \
  --base "$GITHUB_REF_NAME" --head "$BRANCH" \
  --title "$title" --body "$body")
echo "Opened draft pull request: ${url}"
comment "Opened draft pull request for review: ${url}"
