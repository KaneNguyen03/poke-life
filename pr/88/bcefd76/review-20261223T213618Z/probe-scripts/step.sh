if [[ ! $GITHUB_REF_NAME =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "::error::the tag is not v<number>.<number>.<number>, so nothing is published"
  exit 1
fi
if ! git merge-base --is-ancestor "$GITHUB_SHA" origin/main; then
  echo "::error::the tagged commit is not on main, so nothing is published"
  exit 1
fi