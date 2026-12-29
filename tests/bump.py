# python tests/bump.py <folder holding index.html> <N>
# Sets BUILD in index.html and CACHE in sw.js to the same number and checks
# that they match. Works the same on Windows, macOS and Linux (it used to join
# paths with a backslash, so it could only be run on the Windows PC — which is
# how a build made anywhere else ended up bumped by hand, or not at all).
import io, os, re, sys
d = sys.argv[1]
n = sys.argv[2]
p = os.path.join(d, "index.html")
s = io.open(p, encoding="utf-8").read()
s2 = re.sub(r'(var BUILD\s*=\s*"[^"]*\bb)\d+(")', r'\g<1>' + n + r'\g<2>', s)
if s2 == s:
    print("BUILD NOT CHANGED - pattern did not match")
    sys.exit(1)
io.open(p, "w", encoding="utf-8", newline="").write(s2)

q = os.path.join(d, "sw.js")
c = io.open(q, encoding="utf-8").read()
c2 = re.sub(r'(const CACHE\s*=\s*"margin-[0-9\-]+-v)\d+(")', r'\g<1>' + n + r'\g<2>', c)
if c2 == c:
    print("CACHE NOT CHANGED - pattern did not match")
    sys.exit(1)
io.open(q, "w", encoding="utf-8", newline="").write(c2)

b = re.search(r'var BUILD\s*=\s*"([^"]+)"', s2).group(1)
k = re.search(r'const CACHE\s*=\s*"([^"]+)"', c2).group(1)
print("build:", b.encode("ascii", "replace").decode())
print("cache:", k)
print("MATCH" if b.rstrip('"').endswith("b" + n) and k.endswith("v" + n) else "MISMATCH")

# what is new (b245): the user reads it behind the three dots, so every build needs its line there
import json
try:
    first = json.load(io.open(os.path.join(d, "news.json"), encoding="utf-8"))[0]["n"]
    if str(first) != str(n):
        print("STILL TO DO: a line for b" + n + " at the top of news.json (it begins with b" + str(first) + ")")
except Exception as e:
    print("news.json could not be read:", e)
