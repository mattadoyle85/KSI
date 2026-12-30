#!/usr/bin/env bash
# Shared trusted-author check for same-repository pull requests.
# gh --json author reports GitHub App authors as app/<name> with is_bot.
# A human can register a login such as "claude", so bot names are trusted
# only when author.is_bot is true. App and [bot] logins cannot be registered
# by a person; if is_bot is absent they are still accepted.

# stdin: JSON array of pull requests from gh pr list --json
# args: issue number, owner login, repository owner login
# stdout: matching pull request object, or empty
find_trusted_pr() {
  local issue="$1"
  local owner="$2"
  local repo_owner="$3"
  jq -c --arg n "$issue" --arg owner "$owner" --arg repo_owner "$repo_owner" '
    def author_is_bot:
      (.author.is_bot == true);
    def author_bot_flag_present:
      (.author | type == "object") and (.author | has("is_bot"));
    def trusted_app_or_bot_login:
      (.author.login == "app/claude") or
      (.author.login == "app/github-actions") or
      (.author.login == "claude[bot]") or
      (.author.login == "github-actions[bot]");
    def trusted_plain_bot_login:
      (.author.login == "claude") or
      (.author.login == "github-actions");
    def trusted_bot_author:
      (
        trusted_app_or_bot_login and (
          (author_bot_flag_present | not) or author_is_bot
        )
      ) or (
        trusted_plain_bot_login and author_is_bot
      );
    def trusted:
      (.isCrossRepository != true) and
      ((.headRepositoryOwner.login // "") == $repo_owner) and
      (
        (.author.login == $owner) or
        trusted_bot_author
      );
    map(select(
      trusted and (
        (.headRefName | test("claude/issue-" + $n + "(-|$)")) or
        ((.title + "\n" + (.body // "")) | test("(?i)(refs|closes|fixes) #" + $n + "([^0-9]|$)"))
      )
    )) | .[0] // empty
  '
}
