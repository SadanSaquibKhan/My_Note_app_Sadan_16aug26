#!/bin/bash
# snap.sh <out.txt> <suite...>   freeze the present state of the branch and run browser suites on the copy
R=/home/claude/my_note_app_sadan_16aug26; S=/home/claude/work/snap
rm -rf "$S"; mkdir -p "$S"
cd "$R" && tar cf - --exclude=.git --exclude=node_modules . | tar xf - -C "$S"
OUT=$1; shift; : > "$OUT"
cd "$S"
for s in "$@"; do echo "=== $s $(date +%H:%M)" >> "$OUT"; CHROME=/usr/bin/google-chrome timeout 420 node --no-warnings tests/browser-run.mjs $s 2>&1 | grep -E "FAIL|passed|Error|timed|threw" | cut -c1-260 >> "$OUT"; done
echo "=== done $(date +%H:%M)" >> "$OUT"
