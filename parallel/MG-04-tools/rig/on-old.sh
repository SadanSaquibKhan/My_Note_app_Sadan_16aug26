#!/bin/bash
# run one of my suites on the live build b210: on-old.sh <suite-file> [more args]
set -e
R=/home/claude/my_note_app_sadan_16aug26; O=/home/claude/work/b210
cp $R/tests/_browser.mjs $R/tests/_twodev.mjs $R/tests/_syncserver.mjs $O/tests/
S=$1; shift
[ -f "$S" ] && cp "$S" $O/tests/ || cp $R/tests/$S $O/tests/
B=$(basename $S)
sed "s#const SUITES = \[.*\];#const SUITES = [\"$B\"];#" $R/tests/browser-run.mjs > $O/tests/browser-run-one.mjs
cd $O && CHROME=/usr/bin/google-chrome node tests/browser-run-one.mjs "$@"
