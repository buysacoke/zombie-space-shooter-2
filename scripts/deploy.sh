#!/bin/sh
# Publish the committed game to https://buysacoke.com/zombie-space-shooter-2/
# Pushes main, builds it, and puts the build on the gh-pages branch, which GitHub Pages serves.
set -e
cd "$(dirname "$0")/.."
[ "$(git branch --show-current)" = main ] || { echo "Switch to main first."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first, so the live version matches a commit."; exit 1; }
git push origin main
npm run build
touch dist/.nojekyll

index=$(mktemp -u)
trap 'rm -f "$index"' EXIT
GIT_INDEX_FILE="$index" git --work-tree=dist add -A
tree=$(GIT_INDEX_FILE="$index" git write-tree)
parent=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
[ -z "$parent" ] || git fetch -q origin gh-pages
version=$(node -p "require('./package.json').version.replace(/\.0$/, '')")
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publish v$version ($(git rev-parse --short HEAD))")
git push origin "$commit:refs/heads/gh-pages"
echo "Published v$version. GitHub takes a minute or so to update the site."
