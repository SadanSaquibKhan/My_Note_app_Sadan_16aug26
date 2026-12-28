#!/bin/bash
# every static (non-browser) suite in <dir>; one line each: name exit passed failed
cd "$1" || exit 1
for f in tests/*.js tests/*.mjs; do b=$(basename "$f")
 case "$b" in _browser.mjs|*-browser.mjs|browser-run.mjs|chipseam-matrix.mjs) continue;; esac
 out=$(timeout 120 node "$f" index.html 2>&1); c=$?
 ok=$(echo "$out" | grep -cE '^\s*(ok|PASS|✓)'); bad=$(echo "$out" | grep -cE '^\s*(FAIL|not ok|✗|BAD)')
 echo "$b exit=$c ok=$ok fail=$bad | $(echo "$out" | tail -1 | cut -c1-90)"
done
