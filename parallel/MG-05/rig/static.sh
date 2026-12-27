#!/bin/bash
# every suite that needs no browser, one line of result each. usage: static.sh <folder> <outfile>
cd "$1" || exit 1; : > "$2"
for f in tests/*.mjs tests/*.js; do b=$(basename $f)
  case $b in *browser*|*matrix*|browser-run.mjs|_browser.mjs) continue;; esac
  o=$(timeout 90 node $f index.html 2>&1); c=$?
  p=$(printf '%s\n' "$o" | grep -ciE '^\s*(ok|pass|✓)\b'); x=$(printf '%s\n' "$o" | grep -cE '^\s*(FAIL|not ok|✗|XX)')
  t=$(printf '%s\n' "$o" | grep -iE '[0-9]+ (passed|ok|fail|checks)|all good|passed' | tail -1 | cut -c1-90)
  echo "$b exit=$c ok=$p fail=$x | $t" >> "$2"
done
echo "suites: $(wc -l < "$2")  not-zero exits: $(grep -vc 'exit=0 ' "$2")"
