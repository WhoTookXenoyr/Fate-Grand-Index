#!/usr/bin/env bash
# Does a data job's branch have to be made again on top of main? Prints why, or nothing when it still fits.
#
#   tools/data_pr_stale.sh MAIN BRANCH      (two commits; used by .github/workflows/na-data-follow.yml)
#
# It does when git can't merge the two, or when main changed how the data is made since the branch was cut: then the two
# can merge cleanly and the branch's data would still come from the old script.
set -euo pipefail
main="$1"; branch="$2"
base=$(git merge-base "$main" "$branch")
code=0; git merge-tree --write-tree "$main" "$branch" >/dev/null || code=$?
if [ "$code" -eq 1 ]; then echo "it is in conflict with main"; exit 0; fi
if [ "$code" -ne 0 ]; then echo "git couldn't try the merge"; exit 0; fi
git diff --quiet "$base" "$main" -- tools/gen_atlas.py tools/check_data.py 'tools/fetch_*.py' data/atlas || echo "main changed how the data is made"
