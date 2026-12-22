#!/bin/sh
# Parse all example files, with LF and CRLF line endings.
# They must parse without errors.
set -u
cd "$(dirname "$0")/.."

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

find examples -name '*.arch' | sort > "$tmp/files"
while read -r f; do
    crlf="$tmp/crlf/$f"
    mkdir -p "$(dirname "$crlf")"
    sed 's/$/\r/' "$f" > "$crlf"
    echo "$crlf" >> "$tmp/crlf-files"
done < "$tmp/files"

fail=0
for f in $(cat "$tmp/files" "$tmp/crlf-files"); do
    if ! tree-sitter parse -q "$f" > /dev/null 2>&1; then
        echo "FAIL (unexpected error): $f"
        fail=1
    fi
done

[ $fail -eq 0 ] && echo "all $(wc -l < "$tmp/files") examples parse cleanly"
exit $fail
