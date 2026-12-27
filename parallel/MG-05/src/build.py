#!/usr/bin/env python3
"""puts mg05.css and mg05.js into index.html (replacing an earlier copy of the same blocks)"""
import re, sys, pathlib
here = pathlib.Path(__file__).parent
repo = pathlib.Path(sys.argv[1]); icons = pathlib.Path(sys.argv[2])  # icons: package/icons of "npm pack lucide-static"
css = (here/'mg05.css').read_text(); js = (here/'mg05.js').read_text()
names = set(re.findall(r'\["([a-z0-9-]+)", "', js[:js.index('/* what stands in the two rows')])) | set(re.findall(r'm5Btn\("([a-z0-9-]+)"', js)) | set(re.findall(r'--i-([a-z0-9-]+)\)', css + js)) | set(re.findall(r'data-i="([a-z0-9-]+)"', css)) | {'sun'}
out = []
for n in sorted(names):
    fill = n.endswith('-fill'); src = (icons/((n[:-5] if fill else n) + '.svg')).read_text()
    body = re.sub(r'<!--.*?-->', '', src, flags=re.S); body = re.search(r'<svg.*?>(.*)</svg>', body, re.S).group(1)
    body = re.sub(r'\s+', ' ', body).replace(' />', '/>').replace('> <', '><').strip().replace('"', "'")
    svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%s' stroke='#000' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'>%s</svg>" % ('#000' if fill else 'none', body)
    out.append('    --i-%s:url("data:image/svg+xml,%s");' % (n, svg.replace('#', '%23').replace('<', '%3C').replace('>', '%3E')))
css = css.replace('/*ICONS*/', '\n'.join(out))
p = repo/'index.html'; t = p.read_text()
t = re.sub(r'  /\* MG-05 ==== the interface layer: begin ====.*?the interface layer: end ==== \*/\n', '', t, flags=re.S)
t = re.sub(r'  /\* =+ MG-05: the interface layer, begin =+.*?MG-05: the interface layer, end =+ \*/\n\n', '', t, flags=re.S)
i = t.index('\n</style>\n<style id="katex">') + 1
t = t[:i] + css + t[i:]
mark = '  /* ---------------- boot ---------------- */\n'
assert t.count(mark) == 1
j = t.index(mark); t = t[:j] + js + t[j:]
p.write_text(t); print(len(names), 'icons,', len(css), 'css,', len(js), 'js')
