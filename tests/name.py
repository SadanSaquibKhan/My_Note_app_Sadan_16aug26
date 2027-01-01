#!/usr/bin/env python3
"""The name of the app, changed in one go wherever a person can read it (b256).

     python3 tests/name.py .                what it is called now, and in how many places
     python3 tests/name.py . "New Name"     another name; then the tests, and a build number as always

What the notes hang on keeps its first name for ever, whatever the app is called: the database "margin", everything in localStorage ("margin-..."), the caches, the mark
{"app":"margin"} in a saved file and the names of saved files, the server margin-sync, the notebook "Margin changes", and the app's own letters "Margin Text", "Margin Mono",
"Margin Signs", "Margin Ticks", which the pages ask for by these names. Another name there would be an empty app, or pages that look different.
Comments, RULES.md, HANDOFF.md and the other papers go on saying Margin: that is what the project is called. So does the program of the Claude link (claude-link/), which only the owner sees.
Where the first name has to stay in a sentence, it is written \\u004dargin there."""
import glob, re, sys
root = sys.argv[1].rstrip("/"); new = sys.argv[2] if len(sys.argv) > 2 else None
read = lambda f: open(root + "/" + f, encoding="utf-8").read()
now = re.search(r'<meta name="application-name" content="([^"]+)">', read("index.html")).group(1)
if new and not re.fullmatch(r"[A-Za-z][A-Za-z0-9 .-]{1,18}[A-Za-z0-9]", new): sys.exit("the name may have 3 to 20 letters, figures, blanks, points and hyphens")
word = re.compile(r"(?<![\w-])" + re.escape(now) + r"(?![\w-])(?! changes| Text| Mono| Signs| Ticks)")
FILES = ["index.html"] + sorted(f[len(root) + 1:] for p in ("*.html", "*.js", "*.webmanifest") for f in glob.glob(root + "/" + p) if not re.search(r"/(index\.html|pdf\.)", f)) + ["news.json"]
# what the tests expect to read goes along; not where the letters or the link for Claude are looked at
FILES += sorted(f[len(root) + 1:] for f in glob.glob(root + "/tests/*.mjs") + glob.glob(root + "/tests/*.js") if not re.search(r"claudelink|onefont|penforever|museum", f))
def blind(t, f):
    """the same text with its comments empty, so that places stay where they are"""
    gap = lambda m: re.sub(r"[^\n]", " ", m.group(0))
    if f.endswith((".json", ".webmanifest")): return t
    if f.endswith(".html"): t = re.sub(r"<!--[\s\S]*?-->", gap, t)
    t = re.sub(r"""(?<![\w"'*`])/\*[\s\S]*?\*/""", gap, t)
    return re.sub(r"""(?m)(?<![:"'\w\\])//.*$""", gap, t) if f.startswith("tests/") else t
total = 0
for f in FILES:
    t = read(f); places = [m.start() for m in word.finditer(blind(t, f))]; total += len(places)
    if new and new != now and places:
        for p in reversed(places): t = t[:p] + new + t[p + len(now):]
        open(root + "/" + f, "w", encoding="utf-8").write(t)
    if places and not f.startswith("tests/"): print(f"{f:24} {len(places)}")
print(f"called {now}, {total} places" + (f" -> {new}" if new and new != now else ""))
