#!/bin/bash
# with.sh <rig script> : run one of my own browser scripts inside the repo's runner, leaving no trace in the repo
cd /home/claude/my_note_app_sadan_16aug26 && cp "$1" tests/zz-browser.mjs && cp tests/browser-run.mjs /tmp/br.mjs && sed -i 's/"backup-browser.mjs"\];/"backup-browser.mjs", "zz-browser.mjs"];/' tests/browser-run.mjs
CHROME=/usr/bin/google-chrome timeout ${T:-280} node --no-warnings tests/browser-run.mjs zz 2>&1 | grep -vE "agent-proxy|gvt1|Allowed|If a host|Use the Read|Experimental|trace-warn|TYPELESS|Reparsing|eliminate|safebrowsing" | cut -c1-${W:-300}
cp /tmp/br.mjs tests/browser-run.mjs; rm -f tests/zz-browser.mjs
