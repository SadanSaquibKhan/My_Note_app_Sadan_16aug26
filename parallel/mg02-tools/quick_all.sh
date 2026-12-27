#!/bin/bash
# runs every quick suite that was run on b210 and shows only the ones whose failing lines differ from b210's
cd /home/claude/my_note_app_sadan_16aug26
L=/home/claude/work/mg02/logs; rm -f $L/new_*.log
run(){ f=$1; timeout 60 node tests/$f index.html > $L/new_$f.log 2>&1; echo "$? $f"; }
export -f run; export L
awk '{print $2}' $L/base_node_summary.txt | xargs -P 2 -I{} bash -c 'run {}' > $L/new_node_summary.txt
sort -k2 $L/new_node_summary.txt > /tmp/n; sort -k2 $L/base_node_summary.txt > /tmp/b
echo "exit codes that differ (old -> new):"; join -1 2 -2 2 /tmp/b /tmp/n | awk '$2!=$3{print $1, $2, "->", $3}'
echo "failing lines that differ:"
for f in $(awk '{print $2}' /tmp/n); do
  d=$(diff <(grep -iE "fail|not ok|✗|✘|BAD|wrong" $L/base_$f.log | sort) <(grep -iE "fail|not ok|✗|✘|BAD|wrong" $L/new_$f.log | sort)); [ -n "$d" ] && { echo "== $f"; echo "$d" | cut -c1-230 | head -${1:-12}; }
done
