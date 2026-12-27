#!/bin/bash
# search index.html, lines shortened, minified libraries left out
grep -n -E "$1" /home/claude/my_note_app_sadan_16aug26/index.html | awk 'length($0) < 2000' | cut -c1-${2:-150} | head -${3:-25}
