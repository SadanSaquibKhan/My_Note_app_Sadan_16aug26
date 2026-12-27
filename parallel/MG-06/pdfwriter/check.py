"""Checks the files that test.mjs writes. Run through test.mjs."""
import json, subprocess, sys
import pypdf, pymupdf

out = sys.argv[1]
exp = json.load(open(out + "/expect.json"))
bad = []


def check(ok, msg):
    if not ok:
        bad.append(msg)


def sh(*a):
    return subprocess.run(a, capture_output=True, text=True)


for name in ("three", "big"):
    r = sh("qpdf", "--check", f"{out}/{name}.pdf")
    check(r.returncode == 0, f"qpdf {name}: {r.stdout}{r.stderr}")

f = out + "/three.pdf"
js = json.loads(sh("node", out + "/../pdfjs-text.mjs", f).stdout)
r = pypdf.PdfReader(f, strict=True)
doc = pymupdf.open(f)
check(len(r.pages) == 3 and doc.page_count == 3, "page count")
titles = [e["title"] or f"Page {i+1}" for i, e in enumerate(exp)]
check([o.title for o in r.outline] == titles, f"pypdf outline {[o.title for o in r.outline]}")
check([t[1:3] for t in doc.get_toc()] == [[t, i + 1] for i, t in enumerate(titles)], f"mupdf outline {doc.get_toc()}")
check(r.metadata.title == "NB1 – नोट (x)\\" and r.metadata.creator == "Margin" and r.metadata.creation_date, f"info {r.metadata}")

for i, e in enumerate(exp):
    pg = doc[i]
    check(abs(pg.rect.width - e["w"] * .75) < .01 and abs(pg.rect.height - e["h"] * .75) < .01, f"size {i} {pg.rect}")
    texts = {
        "pdftotext": sh("pdftotext", "-f", str(i + 1), "-l", str(i + 1), "-raw", f, "-").stdout,
        "pypdf": r.pages[i].extract_text(),
        "mupdf": pg.get_text(),
        "pdf.js": js[i],
    }
    for tool, got in texts.items():
        for run in e["text"]:
            check(run["str"] in got, f"{tool} p{i+1} missing {run['str']!r}: {got!r}")
    for run in e["text"]:
        hits = pg.search_for(run["str"])
        x, y, w, s = run["x"] * .75, run["y"] * .75, run["w"] * .75, run["size"] * .75
        near = [h for h in hits[:1] if abs(h.x0 - x) < 3 and abs(h.x1 - x - w) < 3 and h.y0 < y - s * .4 and y - .1 < h.y1 < y + s * .5]
        check(near, f"search p{i+1} {run['str']!r}: want x {x:.1f}..{x+w:.1f} base {y:.1f}, got {hits}")
    pix = pg.get_pixmap()
    W, H = pix.width, pix.height
    cols = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0)]
    if i == 2:
        cols = [(round(.299 * a + .587 * b + .114 * c),) * 3 for a, b, c in cols]
    for (px, py), c in zip([(20, 20), (W - 20, 20), (20, H - 20), (W - 20, H - 20)], cols):
        got = pix.pixel(px, py)
        check(all(abs(a - b) < 12 for a, b in zip(got, c)), f"corner p{i+1} {px},{py}: {got} want {c}")
    # invisible text: the middle of the picture stays white even where words are
    check(pix.pixel(int(520 * .75), int(693 * .75)) == (255, 255, 255), f"visible ink p{i+1}")

imgs = sh("pdfimages", "-list", f).stdout
check(imgs.count("jpeg") == 3 and "gray" in imgs, imgs)
check(open(out + "/a.jpg", "rb").read() in open(f, "rb").read(), "jpeg bytes changed")

b = pypdf.PdfReader(out + "/big.pdf", strict=True)
check(len(b.pages) == 300 and [o.title for o in b.outline] == [f"P{i+1}" for i in range(300)], "big pages/outline")
check("line 39 of page 299 αβ हिन्दी" in pymupdf.open(out + "/big.pdf")[299].get_text(), "big text")

print(sh("pdfinfo", f).stdout)
print("ALL PASS" if not bad else "FAIL:\n" + "\n".join(bad))
