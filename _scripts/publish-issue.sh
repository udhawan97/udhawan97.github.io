#!/usr/bin/env bash
set -euo pipefail

repo="repos/$GITHUB_REPOSITORY"
subject='Refresh the latest Learnings via Graphics puzzle'
if git diff --quiet HEAD -- index.html; then
  # Retry a build interrupted after the push, without creating another commit.
  [[ "$(git log -1 --format=%s)" == "$subject" ]] || exit 0
fi

[[ "$(gh api "$repo/pages" --jq '[.build_type,.source.branch,.source.path] | join(" ")')" == 'legacy main /' ]] ||
  { echo 'Pages source changed. Review newsletter publishing before proceeding.' >&2; exit 1; }

if ! git diff --quiet HEAD -- index.html; then
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit --only -m "$subject" -- index.html
  git -c credential.helper='!gh auth git-credential' push origin HEAD:refs/heads/main
fi

# GITHUB_TOKEN pushes do not trigger branch-based Pages builds.
sha=$(git rev-parse HEAD)
[[ "$(gh api "$repo/git/ref/heads/main" --jq .object.sha)" == "$sha" ]] ||
  { echo 'main moved. Skipping this build.' >&2; exit 1; }

latest() { gh api "$repo/pages/builds/latest" --jq '.commit + " " + .status'; }
build=$(latest)
[[ "$build" != "$sha built" ]] || exit 0
if [[ "$build" != "$sha building" && "$build" != "$sha queued" ]]; then
  gh api --method POST "$repo/pages/builds" --silent
fi
for _ in {1..30}; do
  sleep 6
  build=$(latest)
  [[ "$build" != "$sha built" ]] || exit 0
  [[ "$build" != "$sha errored" ]] || break
done
echo "Pages did not confirm $sha. Latest build was $build" >&2
exit 1
