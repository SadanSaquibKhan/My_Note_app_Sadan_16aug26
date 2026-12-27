#!/bin/bash
# suites.sh <root> <tag> <default|tablet> suite...   one browser suite after another, a log each
root=$1; tag=$2; size=$3; shift 3
export CHROME=/usr/bin/google-chrome
[ "$size" = tablet ] && export MARGIN_W=779 MARGIN_H=1244 MARGIN_DPR=2.25
cd $root
for s in "$@"; do
  timeout 600 node tests/browser-run.mjs $s > /home/claude/work/mg02/logs/${tag}_${size}_$s.log 2>&1
  echo "$? $s $size $(grep -hE '^[0-9]+ passed' /home/claude/work/mg02/logs/${tag}_${size}_$s.log | tail -1) $(date +%T)" >> /home/claude/work/mg02/logs/${tag}_summary.txt
done
echo "end $size" >> /home/claude/work/mg02/logs/${tag}_summary.txt
