import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { startSyncServer } from "../tests/_syncserver.mjs"; import { makeDevice } from "../tests/syncsim.mjs";
export const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "..");
export const S = createRequire(import.meta.url)("../sync-client.js");
export const NEW = path.join(root, "sync-server/worker.js"), OLD = "/home/claude/work/b210/sync-server/worker.js";
export const server = (w = NEW, o = {}) => startSyncServer({ workerPath: w, schemaPath: path.join(path.dirname(w), "schema.sql"), ...o });
export const strokes = (tag, n, pts = 6) => Array.from({ length: n }, (_, i) => ({ id: tag + i, t: Date.now() + i, tool: "pen", colour: "ink", width: 2, pts: Array.from({ length: pts }, (_, j) => (i * 7 + j * 13) % 700) }));
export async function draw(d, id, more, drop = []) { const a = await d.C.getPageInk(id) || { strokes: [], removed: {}, restored: {} }, known = d.C.inkSigs(a.strokes);
  await d.C.saveInk(id, { strokes: a.strokes.filter(s => !drop.includes(s.id)).concat(more), removed: { ...a.removed }, restored: { ...a.restored } }, known); await d.C.bumpNote(id); }
export async function type(d, id, html) { const p = await d.C.getNote(id); await d.C.saveNote(id, { html }, { html: p.html, title: p.title, pinned: p.pinned }); }
export const ink = async (d, id) => { const a = await d.C.getPageInk(id); return a ? a.strokes.map(s => s.id) : []; };
export const settle = async (D, n = 4) => { for (let i = 0; i < n; i++) for (const d of D) await d.sync({ hand: 1 }); };
export { makeDevice };
