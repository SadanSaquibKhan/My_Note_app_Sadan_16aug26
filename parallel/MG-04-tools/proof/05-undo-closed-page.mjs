/* Undo on a page that was changed by the other device while it was NOT open here.
   The editor's own functions are cut out of index.html and run as they are, on a stand-in for the page;
   storage, sync and server are the real ones. */
import fs from "node:fs"; import path from "node:path";
import { server, makeDevice, S, root, settle, type, NEW } from "./_kit.mjs";
const html = fs.readFileSync(process.env.HTML || path.join(root, "index.html"), "utf8");
function cut(name) { const i = html.indexOf("\n  function " + name + "("); if (i < 0) return ""; let j = html.indexOf("{", i), d = 0; for (;; j++) { const c = html[j]; if (c === "{") d++; else if (c === "}" && !--d) break; } return html.slice(i, j + 1); }
const names = ["histFor", "snapText", "resetTextHist", "textUndo", "textRedo", "parkPageUndo", "restorePageUndo", "histMoved", "histHtml", "pageBase"];
const bodies = names.map(cut); names.forEach((n, i) => { if (!bodies[i] && !process.env.HTML) throw new Error("not found: " + n); });
const paint = html.slice(html.indexOf("\n  function paintDoc(){")); const order = ["parkPageUndo(", "innerHTML = state.note.html", "pageBase(state.note)", "resetTextHist()", "loadNoteInk()"].map(x => paint.indexOf(x));
console.log("paintDoc does, in this order: park, innerHTML, base, resetTextHist, loadNoteInk (which calls restorePageUndo):", order.every((v, i) => v > 0 && (!i || v > order[i - 1])));
function editor(d) {
  const body = { innerHTML: "" }, state = { noteId: null, note: null, nbId: "nb", sectionId: null }, noteSurface = { undo: [], redo: [] }, pageUndo = {}; let sq = 0, dirty = false;
  const api = new Function("body", "state", "noteSurface", "pageUndo", "SyncCore", "nextSeq", "nextRedoSeq", "markDirty", `
    var textHists = {}, bases = {}, noop = function(){}, paintTextUndo = noop, paintGlobalUndo = noop, clearInkRedoAll = noop, flush = noop, flushPractice = noop, revealXY = noop, caretPagePos = function(){ return null; };
    function activeEditHost(){ return { el: body, id: state.noteId, sheet: false }; }
    function serializeHost(el){ return el.innerHTML; } function setBodyHTML(h, el){ el.innerHTML = h; }
    ${bodies.join("\n")}
    return { snapText: snapText, resetTextHist: resetTextHist, textUndo: textUndo, textRedo: textRedo, park: parkPageUndo, restore: restorePageUndo, base: typeof pageBase === "function" ? pageBase : noop, bases: bases };`)
    (body, state, noteSurface, pageUndo, S, () => ++sq, () => ++sq, () => { dirty = true; });
  return { body,
    async open(id) { const n = await d.C.getNote(id); if (state.noteId) api.park(state.noteId); state.note = n; state.noteId = id; body.innerHTML = n.html || ""; api.base(n); api.resetTextHist(); api.restore(id); },   /* = paintDoc + loadNoteInk */
    async write(h) { body.innerHTML = h; api.snapText(); await this.save(); }, undo() { api.textUndo(); return this.save(); }, redo() { api.textRedo(); return this.save(); },
    async save() { const was = api.bases[state.noteId]; await d.C.saveNote(state.noteId, { html: body.innerHTML }, was); api.base({ id: state.noteId, html: body.innerHTML, title: was && was.title, pinned: was && was.pinned }); } };
}
const srv = await server(NEW), T = await makeDevice("tablet", srv), L = await makeDevice("laptop", srv);
const nb = await T.C.createNotebook("Physics", "slate"), p = await T.C.createNote(nb.id, "S1P1", null), q = await T.C.createNote(nb.id, "S1P2", null);
await T.C.saveNote(p.id, { html: "<p>heading</p>" }); await settle([T, L], 2);
const ed = editor(T); await ed.open(p.id); await ed.open(q.id);                                   /* looked at P in the morning, went on to Q */
await type(L, p.id, '<p>heading</p><p>a long paragraph typed on the laptop</p><figure class="imgblock" data-img="img_photo"></figure>'); await settle([L, T], 2);
await ed.open(p.id); console.log("evening, the tablet opens P:      ", ed.body.innerHTML);
await ed.write(ed.body.innerHTML + "<p>x</p>"); await ed.undo();
console.log("types one line, taps Undo once:   ", ed.body.innerHTML); await settle([T, L], 3);
console.log("the page on the laptop after sync:", (await L.C.getNote(p.id)).html); const v = []; await L.C.eachRecord("assets", a => { if (a.kind === "version") v.push(a.id); }); console.log("versions kept beside the page:", v.length);
await ed.redo(); console.log("Redo on the tablet:               ", ed.body.innerHTML);
T.E.close(); L.E.close(); await srv.close();
