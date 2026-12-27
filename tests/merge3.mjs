/* The three-way merge (sync-client.js, MG-04): two devices changed one page, and
   the page both last agreed on is known. No browser, no storage: the pure part,
   tried by hand on the cases that matter and then on thousands of random ones.

   The promise under test: a word that either device added is on the merged page,
   or the merge says "clash" and the caller keeps the other version whole.
   Run: node tests/merge3.mjs */
import { createRequire } from "node:module";
const S = createRequire(import.meta.url)("../sync-client.js");
let ok = 0, bad = 0;
const eq = (l, c, d) => { if (c){ ok++; console.log("  ok   " + l); } else { bad++; console.log("  FAIL " + l + (d !== undefined ? "   <- " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); } };
const both = (o, a, b) => { const x = S.mergeHtml(o, a, b, "a"), y = S.mergeHtml(o, b, a, "b"); return { x, y, agree: x.html === y.html && x.clash === y.clash }; };

console.log("\ncutting a page into blocks:");
const samples = [
  "", "Shopping list", "Shopping list<div>milk</div><div><br></div>", "one<br>two<br><b>three</b> four", "<h1>Title</h1><p>a <b>bold</b> word</p>",
  "<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul><p>x</p>", '<ul class="todolist"><li class="todo done">tick</li><li class="todo">open</li></ul>',
  '<div class="callout" data-kind="note"><b class="cotitle">Note</b><div class="cobody">text</div></div>', '<details open=""><summary>More</summary><div>inside</div></details>',
  '<figure class="imgblock" data-img="img_1" data-free="1" data-x="12.5" data-y="340" contenteditable="false"></figure><p><br></p>',
  '<p>see <span class="math" data-tex="a>b"></span> and <a class="ilink" href="#x" data-to="nt:nt_1">p3</a></p>', "<pre>if (a &lt; b) {\n  x();\n}</pre>",
  '<p>x&nbsp;&nbsp;y &amp; z \u200b</p>', '<p>pin <span class="pracpin" data-pracid="pr_1" data-name="S1P1w1" title="open"></span></p>', "<blockquote>q</blockquote><hr><p>after</p>",
  '<p><span id="sp_ab" class="anchor autoanchor"></span>here</p>', "<p>हिन्दी में लिखा हुआ</p><p>emoji 😀 text</p>", "<div>a<div>b</div>c</div>tail text <i>it</i>" ];
eq("the pieces joined are the page again, character for character (" + samples.length + " kinds of page)", samples.every(h => S.splitBlocks(h).join("") === h), samples.filter(h => S.splitBlocks(h).join("") !== h));
eq("tokens too", samples.every(h => S.tokens(h).join("") === h), samples.filter(h => S.tokens(h).join("") !== h));
eq("a broken page is left in one piece, not guessed at", S.splitBlocks("<p>a</div><p>b</p>").length === 1);
eq("paragraphs are blocks, a bare line is one block", S.splitBlocks("Shopping <b>list</b><div>milk</div><p>x</p>").length === 3, S.splitBlocks("Shopping <b>list</b><div>milk</div><p>x</p>"));

console.log("\nby hand:");
const P = (...l) => l.map(t => "<p>" + t + "</p>").join("");
let r;
r = both(P("a", "b", "c"), P("a tablet", "b", "c"), P("a", "b", "c laptop"));
eq("different paragraphs: both changes, no clash", r.agree && !r.x.clash && r.x.html === P("a tablet", "b", "c laptop"), r);
r = both(P("the quick fox"), P("TAB the quick fox"), P("the quick fox LAP"));
eq("two ends of one paragraph: both", r.agree && !r.x.clash && r.x.html === P("TAB the quick fox LAP"), r);
r = both(P("a", "end"), P("a", "end", "from tablet"), P("a", "end", "from laptop"));
eq("both add a line at the foot: both lines, once each", r.agree && !r.x.clash && r.x.html.includes("from tablet") && r.x.html.includes("from laptop") && S.splitBlocks(r.x.html).length === 4, r);
r = both(P("a", "old words here", "c"), P("a", "tablet words here", "c"), P("a", "laptop words here", "c"));
eq("the same word rewritten on both: the newer on the page, and a clash is reported", r.agree && r.x.clash && r.x.html === P("a", "tablet words here", "c"), r);
r = both(P("a", "b", "c"), P("a", "c"), P("a", "b", "c", "d"));
eq("a paragraph deleted on one side only is gone", r.agree && !r.x.clash && r.x.html === P("a", "c", "d"), r);
r = both(P("a", "b", "c"), P("a", "c"), P("a", "b more", "c"));
eq("deleted here but written on there: it stays", r.agree && r.x.html.includes("b more"), r);
r = both(P("a", "b"), P("a", "same new line", "b"), P("a", "same new line", "b"));
eq("the same line added on both is there once", r.agree && r.x.html === P("a", "same new line", "b"), r);
r = both(P("a&nbsp;b", "c"), P("a b", "c tablet"), P("a&nbsp;b", "c"));
eq("a no-break space is not an edit", r.agree && !r.x.clash && r.x.html.includes("c tablet"), r);
r = both('<ul><li>one</li><li>two</li></ul>', '<ul><li>one</li><li>one and a half</li><li>two</li></ul>', '<ul><li>one</li><li>two</li><li>three</li></ul>');
eq("two items added to one list, in different places", r.agree && !r.x.clash && r.x.html === '<ul><li>one</li><li>one and a half</li><li>two</li><li>three</li></ul>', r);
r = both(P("x <b>y</b> z"), P("x <b>y</b> z w"), P("x <b>y</b> <i>z</i>"));
eq("a word added beside a word made italic: still a whole page", S.balanced(S.tokens(r.x.html)) && r.agree, r);
const fig = (x, y) => `<figure class="imgblock" data-img="img_1" data-free="1" data-x="${x}" data-y="${y}"></figure>`;
r = both(P("a") + fig(1, 2) + P("b"), P("a") + fig(5, 2) + P("b"), P("a") + fig(1, 9) + P("b written"));
eq("a picture moved on both, words on one: words kept, picture once, no false alarm", r.agree && !r.x.clash && r.x.html.includes("b written") && r.x.html.split("img_1").length === 2, r);
r = both("", "first line<div>typed on the tablet</div>", "typed on the laptop");
eq("both start writing on an empty page", r.agree && r.x.html.includes("typed on the tablet") && r.x.html.includes("typed on the laptop"), r);

r = both("", P("Exp 1 result: 5 mV"), P("Exp 2 result: 7 mV"));
eq("two different lines that look alike stay two lines", r.agree && r.x.html.includes("Exp 1 result: 5 mV") && r.x.html.includes("Exp 2 result: 7 mV"), r);
r = both(P("top"), P("top", "a line that went to both devices and then went on here"), P("top", "a line that went to both devices"));
eq("a line one side has further than the other is there once", r.agree && S.splitBlocks(r.x.html).length === 2 && r.x.html.includes("went on here"), r);

console.log("\nwhole records:");
const rec = (o) => Object.assign({ id: "nt_1", notebookId: "nb", title: "S1P1", html: P("a", "b"), tags: [], starred: false, pinned: false, createdAt: 1, lastEdited: 10, deletedAt: null, editedOn: "t" }, o);
const base = S.essence("notes", rec({}));
let m = S.merge3("notes", base, rec({ html: P("a", "b typed"), lastEdited: 20 }), rec({ starred: true, lastEdited: 30, editedOn: "l" }));
eq("a star there does not undo typing here", m.rec.starred && m.rec.html === P("a", "b typed") && !m.clash, m);
m = S.merge3("notes", base, rec({ deletedAt: 40, lastEdited: 40 }), rec({ html: P("a", "b more"), lastEdited: 20 }));
eq("deleted here, written on there: kept, and says when it had been deleted", !m.rec.deletedAt && m.kept === 40 && m.rec.html.includes("b more"), m);
m = S.merge3("notes", base, rec({ deletedAt: 40, lastEdited: 40 }), rec({ starred: true, lastEdited: 50 }));
eq("deleted here, only starred there: deleted", m.rec.deletedAt === 40, m);
m = S.merge3("notes", null, rec({ html: P("old words"), lastEdited: 20 }), rec({ html: P("new words"), lastEdited: 30 }));
eq("no common version known: the newer page, and the older handed back to be kept", m.rec.html === P("new words") && m.clash && m.other.html === P("old words"), m);
m = S.merge3("notes", S.essence("notes", rec({ tags: ["x", "y"] })), rec({ tags: ["x", "y", "t"], lastEdited: 20 }), rec({ tags: ["y"], lastEdited: 30 }));
eq("a tag added on one, another taken off on the other", m.rec.tags.slice().sort().join() === "t,y", m.rec.tags);
m = S.merge3("meta", { k: "cfg", v: { a: 1, b: 1 } }, { k: "cfg", v: { a: 2, b: 1 }, lastEdited: 5 }, { k: "cfg", v: { a: 1, b: 3 }, lastEdited: 9 });
eq("two settings changed on two devices: both", m.rec.v.a === 2 && m.rec.v.b === 3, m);
const st = (id, x, extra) => Object.assign({ id, t: Number(id.slice(1)), tool: "pen", colour: "ink", width: 2, pts: [x, 1, .5] }, extra);
const ink = (o) => Object.assign({ id: "ink_1", noteId: "nt_1", kind: "page", strokes: [st("s1", 1), st("s2", 2)], removed: {}, restored: {}, lastEdited: 10, deletedAt: null }, o);
const ib = S.essence("assets", ink({}));
m = S.merge3("assets", ib, ink({ strokes: [st("s1", 99, { colour: "red" }), st("s2", 2)], lastEdited: 20 }), ink({ strokes: [st("s1", 1), st("s2", 2), st("s3", 3)], lastEdited: 30 }));
eq("a stroke moved here, another drawn there: both", m.rec.strokes.length === 3 && m.rec.strokes[0].pts[0] === 99 && m.rec.strokes[0].colour === "red", m.rec.strokes);
m = S.merge3("assets", ib, ink({ deletedAt: 40, lastEdited: 40 }), ink({ strokes: [st("s1", 1), st("s2", 2), st("s3", 3)], lastEdited: 20 }));
eq("handwriting deleted with its page here, drawn on there: kept, all of it", !m.rec.deletedAt && m.rec.strokes.length === 3, m);
eq("folding a list is not a change to send", S.print("meta", { k: "cfg", v: { theme: "dark", railMin: true } }) === S.print("meta", { k: "cfg", v: { theme: "dark", railMin: false } }));

console.log("\na page of handwriting too big for one row:");
const big = ink({ strokes: Array.from({ length: 5200 }, (_, i) => st("s" + (i + 1), i, { pts: Array.from({ length: 120 }, (_, k) => (k * 7 + i) % 794 + .5) })) });
const o1 = S.outgoing({ store: "assets", id: big.id, rec: big, me: "dev_a", now: 1000 });
const parts = S.splitRow(o1.row);
eq("it goes in parts, none over 1.6 million characters", parts.length > 1 && parts.every(p => JSON.stringify(p.body).length < 1.6e6), parts.map(p => JSON.stringify(p.body).length));
const back = S.joinRows(parts.slice().reverse());
eq("put back together it is the same page", back && S.print("assets", S.clean(back.body)) === S.print("assets", big));
eq("with a part missing it waits", S.joinRows(parts.slice(1)) === null && S.joinRows(parts.slice(0, -1)) === null);

console.log("\n20,000 random pairs of edits:");
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; const ri = n => Math.floor(rnd() * n);
const words = "the of a to in is it that was for on are as with his they at be this from".split(" ");
let uniq = 0; const fresh = who => who + (++uniq).toString(36);
const sent = () => Array.from({ length: 3 + ri(8) }, () => words[ri(words.length)]).join(" ");
const mk = () => { const n = 1 + ri(9), l = []; for (let i = 0; i < n; i++){ const k = ri(10); l.push(k < 7 ? `<p>${sent()}</p>` : k === 7 ? `<h2>${sent()}</h2>` : k === 8 ? `<ul><li>${sent()}</li><li>${sent()}</li></ul>` : `<p>${sent()} <b>${sent()}</b> ${sent()}</p>`); } return l; };
const edit = (l, who, added) => { l = l.slice(); const n = 1 + ri(4);
  for (let i = 0; i < n; i++){ const k = ri(10), at = ri(l.length || 1), w = fresh(who);
    if (k < 3 || !l.length){ l.splice(ri(l.length + 1), 0, `<p>${w} ${sent()}</p>`); added.push(w); }
    else if (k < 8){ const t = S.tokens(l[at]); const spots = t.map((x, j) => /^[a-z]+$/.test(x) ? j : -1).filter(j => j >= 0); if (!spots.length) continue; const j = spots[ri(spots.length)];
      if (k < 6) t[j] = t[j] + " " + w; else t[j] = w; l[at] = t.join(""); added.push(w); }
    else if (k === 8) l.splice(at, 1);
    else { const x = l.splice(at, 1)[0]; l.splice(ri(l.length + 1), 0, x); } }
  return l; };
let disagree = 0, lost = 0, broken = 0, clashes = 0, notIdem = 0, dup = 0; const N = 20000; const show = [];
for (let i = 0; i < N; i++){
  const o = mk(), wa = [], wb = [], a = edit(o, "ta", wa), b = edit(o, "lb", wb); const oo = o.join(""), aa = a.join(""), bb = b.join("");
  const x = S.mergeHtml(oo, aa, bb, "a"), y = S.mergeHtml(oo, bb, aa, "b");
  if (x.html !== y.html || x.clash !== y.clash) disagree++;
  if (!S.balanced(S.tokens(x.html))) broken++;
  if (x.clash) clashes++;
  const inA = wa.filter(w => aa.includes(w)), inB = wb.filter(w => bb.includes(w));
  const tk = S.tokens(x.html), miss = inA.concat(inB).filter(w => !tk.includes(w));
  /* the newer side (a) must be whole on the page; the older may only be missing where a clash says so */
  if (miss.some(w => inA.includes(w)) || (miss.length && !x.clash)){ lost++; if (show.length < 3) show.push({ o: oo, a: aa, b: bb, r: x, miss }); }
  if (inA.concat(inB).some(w => tk.filter(t => t === w).length > 1)) dup++;
  /* merging the result again with either side changes nothing */
  const z = S.mergeHtml(aa, x.html, aa, "a"); if (z.html !== x.html) notIdem++;
}
eq("both devices arrive at the same page, every time", disagree === 0, disagree);
eq("no added word is ever lost without a clash being reported", lost === 0, { lost, show });
eq("the merged page is always a whole page (every tag closed)", broken === 0, broken);
eq("merging again changes nothing", notIdem === 0, notIdem);
eq("(info) clashes reported in " + clashes + " of " + N + "; an added word doubled in " + dup, true);
console.log("\n" + ok + " passed, " + bad + " failed"); process.exitCode = bad ? 1 : 0;
