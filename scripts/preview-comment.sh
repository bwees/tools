#!/usr/bin/env bash
# Prints the preview links for the tools that a pull request changes.
# Usage: preview-comment.sh <preview url> < changed-files
set -euo pipefail

preview_url=${1:?}

links=$(
	sed -n 's#^src/routes/\([^/]*\)/.*#\1#p' | sort -u | while read -r slug; do
		if [ -f "src/routes/$slug/tool.ts" ]; then
			echo "- [$slug]($preview_url/$slug)"
		fi
	done
)

echo "**Preview**"
echo
echo "${links:-- [All tools]($preview_url)}"
