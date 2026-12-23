#!/usr/bin/env bash
# The publish job's check, run by hand: a "remote" repository with main, a side branch and tags,
# a clone fetched the way actions/checkout fetches with fetch-depth: 0, the tag checked out.
set -u
P=<scratch>
step=$P/probe/step.sh
w=$(mktemp -d "$P/s3-XXXXXX")
g() { git -c user.name=qa -c user.email=qa@example.invalid -c init.defaultBranch=main "$@"; }
g init -q "$w/remote"
cd "$w/remote" || exit 1
g commit -q --allow-empty -m one
g commit -q --allow-empty -m two
main=$(git rev-parse HEAD)
g checkout -q -b side HEAD~1
g commit -q --allow-empty -m 'not on main'
side=$(git rev-parse HEAD)
g checkout -q main
for t in vnext v1 v1.2 v1.2.3-rc1 v01.2.3 v1.2.3; do g tag "$t" "$main"; done
g tag -a -m 'annotated' v2.0.0 "$main"
g tag v1.2.4 "$side"
g tag -a -m 'annotated off main' v2.0.1 "$side"

g init -q "$w/checkout"
cd "$w/checkout" || exit 1
git remote add origin "$w/remote"
git fetch -q --prune --no-recurse-submodules origin '+refs/heads/*:refs/remotes/origin/*' '+refs/tags/*:refs/tags/*'
run() {
  local tag=$1 sha_kind=$2 sha out status
  git checkout -q --detach "refs/tags/$tag"
  if [[ $sha_kind == object ]]; then sha=$(git rev-parse "refs/tags/$tag"); else sha=$(git rev-parse "refs/tags/$tag^{commit}"); fi
  out=$(env -i PATH="$PATH" GITHUB_REF_NAME="$tag" GITHUB_SHA="$sha" bash --noprofile --norc -e "$step" 2>&1)
  status=$?
  printf '%-12s on %-4s (GITHUB_SHA = %s): exit %s %s\n' "$tag" "$([[ $(git rev-parse "refs/tags/$tag^{commit}") == "$main" ]] && echo main || echo side)" "$sha_kind" "$status" "${out:-(no output: the step passes)}"
}
echo "checkout fetched as fetch-depth: 0 does; refs: $(git for-each-ref --format='%(refname:short)' refs/remotes | tr '\n' ' ')"
for t in vnext v1 v1.2 v1.2.3-rc1 v01.2.3 v1.2.4 v1.2.3; do run "$t" commit; done
run v2.0.0 object
run v2.0.1 object

echo
echo "the same check in a checkout fetched as the default fetch-depth: 1 does (only the tag):"
g init -q "$w/shallow"
cd "$w/shallow" || exit 1
git remote add origin "file://$w/remote"
git fetch -q --depth=1 origin '+refs/tags/v1.2.3:refs/tags/v1.2.3'
git checkout -q --detach refs/tags/v1.2.3
out=$(env -i PATH="$PATH" GITHUB_REF_NAME=v1.2.3 GITHUB_SHA="$main" bash --noprofile --norc -e "$step" 2>&1)
echo "v1.2.3 on main, shallow: exit $? ${out}"
rm -rf "$w"
