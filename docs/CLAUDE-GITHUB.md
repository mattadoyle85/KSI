# Claude on GitHub issues

Matt can dictate a task from his phone. His assistant files it as a GitHub issue on `mattadoyle85/KSI` under Matt's account and adds the `claude` label. Claude then checks what is already built, implements a sensible slice, runs local checks, and opens a **draft** pull request linked to the issue.

The workflow lives in `.github/workflows/claude-issue.yml`. It does nothing until it is on `main` and the issue is opted in.

KSI is a public repository. Claude only acts on issues authored by `mattadoyle85`, and the brief it receives contains only that account's title, body, and comments. Fork pull requests and pull requests from other people are ignored.

Claude must never merge, deploy, run production database migrations, send real messages, or enable live payments. Merging a change under `backend/server` publishes the live Render backend from `main`, so review the draft before merging. The website (`gh-pages`), admin console, Firestore rules, and app-store builds are published by hand as separate steps.

## One-time setup

You need admin access to `mattadoyle85/KSI`.

1. **Merge the workflow pull request** so `.github/workflows/claude-issue.yml` is on `main`. GitHub only starts `issues` workflows from the default branch.

2. **Install the Claude GitHub App** on this repository: [https://github.com/apps/claude](https://github.com/apps/claude). Choose **Only select repositories** and pick KSI. The app lets Claude comment on the issue, push a branch, and open the draft pull request.

3. **Add one Claude credential** as a repository secret. Open **Settings → Secrets and variables → Actions → New repository secret**.

   Use **one** of these:

   | Secret name | When to use it | How to get the value |
   |---|---|---|
   | `CLAUDE_CODE_OAUTH_TOKEN` | Claude Pro, Max, Team, or Enterprise subscription. This is the credential Matt already uses. | On a machine with Claude Code installed, run `claude setup-token` and paste the token it prints. |
   | `ANTHROPIC_API_KEY` | Official Anthropic API key. Billed by API usage. | [Claude Console](https://console.anthropic.com/) → API keys. The value starts with `sk-ant-`. |

   If both secrets are present, the workflow uses `ANTHROPIC_API_KEY`. If neither is present, the run fails with a message naming both secrets.

   Do **not** add Render, Firebase, Stripe, EAS, Postmark, or other production secrets to this repository for Claude. The job only gets dummy local values.

4. **Create the `claude` label** if it is not already there: **Issues → Labels → New label**, name `claude`. Adding that label is the opt-in. The workflow creates `claude-lock` itself the first time it claims an issue.

5. **Confirm GitHub Actions is enabled** for the repository (**Settings → Actions → General**).

6. **Leave default workflow permissions restricted, and allow pull-request creation.** On the same settings page:
   - Keep **Workflow permissions** on **Read repository contents and packages permissions**. The job asks for the write access it needs in the workflow file, so the repository-wide **Read and write** setting is not required.
   - Tick **Allow GitHub Actions to create and approve pull requests**. Without that checkbox, `GITHUB_TOKEN` cannot open the draft pull request even when the job requests `pull-requests: write`.

Do not put the API key or token in the repository, in an issue, or in chat.

Issues must be authored by `mattadoyle85`, and the `claude` label must be added by that account. If the assistant files issues under another GitHub account, the workflow will not start.

## Start a run

**Label (usual path).** On an open issue authored by `mattadoyle85`, add the `claude` label. Creating the issue with that label already attached also starts a run. GitHub then sends both an `opened` event and a `labeled` event; the workflow claims the issue with `claude-lock` so only one Claude run happens. Other labels do nothing.

**Manual run.** After the workflow is on `main`: **Actions → Claude issue → Run workflow**, choose `main`, enter the issue number, and start it. Only the repository owner can do this, and only from `main`. The issue must still be authored by `mattadoyle85`.

A second run for the same issue is skipped while `claude-lock` is present, or while an open trusted pull request already mentions that issue or uses a `claude/issue-<number>` branch. Trusted authors are `mattadoyle85`, the Claude GitHub App (`app/claude` in `gh --json author`), and GitHub Actions (`app/github-actions`). Bot authors must have `author.is_bot` when that field is present. A plain user login such as `claude` is trusted only when GitHub reports it as a bot. Pull requests from forks or from other authors do not count. To try again, close any covering pull request, remove the `claude` label (this also clears `claude-lock`), then add `claude` again, or start a manual run after removing `claude-lock`.

## What a run does

- Time limit: 60 minutes for the job, 45 minutes for Claude, 40 conversation turns.
- One run per issue at a time. A second label or manual start waits; it does not cancel the first.
- Checks use a temporary local Postgres database and dummy Stripe/Firebase values. They never touch production.
- On `main` today the automated checks are typecheck, lint, admin build, and a local schema migrate. There is no committed unit-test suite yet; if a later change adds `npm test`, Claude will run it.
- These cannot run in this job: iOS/Android device or EAS builds, real Firebase sign-in, live Stripe, production smoke tests, GitHub Pages deploys, and app-store submission.
- If Claude only comments and pushes no branch, the run finishes cleanly and leaves a comment on the issue explaining that no pull request was opened.
- Review the draft. Merge only when you want that work on `main`.

## If a run fails

| What you see | What to do |
|---|---|
| Missing Claude credentials | Add `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY`, then re-run. |
| GitHub App or OIDC error | Install [the Claude GitHub App](https://github.com/apps/claude) on this repository. |
| `could not read Username for 'https://github.com'` while creating the issue branch | The workflow on `main` is missing the git credential step that lets Claude fetch the repository. Merge the fix, then remove and re-add the `claude` label. |
| Pull request was not created (`Resource not accessible by integration`) | Enable **Allow GitHub Actions to create and approve pull requests**. |
| Run failed after Claude opened a draft (`a pull request for branch ... already exists`) | The post-run helper did not recognise the existing pull request as trusted. Confirm the workflow on `main` treats `app/claude` as the Claude GitHub App. |
| Workflow never starts after labeling | Confirm the workflow is on `main`, the label is exactly `claude`, the issue was authored by `mattadoyle85`, and the label was added as `mattadoyle85`. |
| Manual run is refused | Run it from `main`, as `mattadoyle85`, with a real open issue number authored by `mattadoyle85`. |
| A later retry is skipped immediately | Remove the `claude` label so `claude-lock` is cleared, then add `claude` again. |
