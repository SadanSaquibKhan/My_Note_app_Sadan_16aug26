/* previewHtml runs in the browser (it uses DOM), so exercise it under a tiny
   DOM shim rather than not at all. */
var fs = require("fs");
var html = fs.readFileSync(process.argv[2], "utf8");
var m = html.match(/\n  function previewHtml\(html[^)]*\)\{[\s\S]*?\n  \}/);
if (!m){ console.log("MISSING previewHtml"); process.exit(1); }

/* Just enough DOM to RUN the real function; no jsdom needed. */
function El(tag, attrs){ this.tag = tag; this.attrs = attrs || {}; this.kids = []; this.parentNode = null; }
var VOID = /^(img|br|hr|input)$/;
function parse(src, root){
  var cur = root, re = /<\/?([a-z0-9]+)([^>]*)>|([^<]+)/gi, x;
  root.kids = [];
  while ((x = re.exec(src))){
    if (x[3] != null){ cur.kids.push(x[3]); continue; }
    if (x[0][1] === "/"){ if (cur !== root) cur = cur.parentNode; continue; }
    var attrs = {}, a, ar = /([\w-]+)(?:="([^"]*)")?/g;
    while ((a = ar.exec(x[2]))) attrs[a[1]] = a[2] || "";
    var el = new El(x[1].toLowerCase(), attrs); el.parentNode = cur; cur.kids.push(el);
    if (!VOID.test(el.tag)) cur = el;
  }
}
function ser(n){
  if (typeof n === "string") return n;
  var a = Object.keys(n.attrs).map(function(k){ return " " + k + '="' + n.attrs[k] + '"'; }).join("");
  if (n.style.width) a += ' style="width:' + n.style.width + '"';
  return "<" + n.tag + a + ">" + (VOID.test(n.tag) ? "" : n.kids.map(ser).join("") + "</" + n.tag + ">");
}
function matches(el, sel){
  return sel.split(",").some(function(s){
    var p = /^\s*([a-z0-9]*)(?:\.([\w-]+))?(?:\[([\w-]+)\])?\s*$/.exec(s);
    if (!p) throw new Error("shim cannot match " + s);
    return (!p[1] || el.tag === p[1]) && (!p[2] || el.classList.contains(p[2])) && (!p[3] || p[3] in el.attrs);
  });
}
function def(name, get, set){ Object.defineProperty(El.prototype, name, { get: get, set: set }); }
def("style", function(){ return this._style || (this._style = {}); });
def("id", function(){ return this.attrs.id || ""; });
def("className", function(){ return this.attrs["class"] || ""; }, function(v){ this.attrs["class"] = v; });
def("classList", function(){
  var el = this, list = function(){ return el.className.split(/\s+/).filter(Boolean); };
  return { contains: function(c){ return list().indexOf(c) > -1; },
           remove: function(){ var gone = [].slice.call(arguments);
             if ("class" in el.attrs) el.className = list().filter(function(c){ return gone.indexOf(c) < 0; }).join(" "); } };
});
def("textContent", function(){ return ""; }, function(v){ this.kids = v ? [v] : []; });
def("innerHTML", function(){ return this.kids.map(ser).join(""); }, function(v){ parse(v, this); });
El.prototype.getAttribute = function(k){ return k in this.attrs ? this.attrs[k] : null; };
El.prototype.setAttribute = function(k, v){ this.attrs[k] = String(v); };
El.prototype.removeAttribute = function(k){ delete this.attrs[k]; };
El.prototype.replaceChild = function(n, old){ n.parentNode = this; this.kids[this.kids.indexOf(old)] = n; };
El.prototype.querySelectorAll = function(sel){
  var out = [];
  (function walk(n){ n.kids.forEach(function(k){ if (typeof k !== "string"){ if (matches(k, sel)) out.push(k); walk(k); } }); })(this);
  return out;
};
var doc = { createElement: function(t){ return new El(t); } };
var previewHtml = new Function("document", "safeHtml", m[0] + "\n return previewHtml;")(doc, function(h){ return String(h || ""); });      /* safeHtml: big-19-nothingruns-browser.mjs */

function eq(l, cond){ console.log((cond?"  ok   ":"  FAIL ")+l); if(!cond) process.exitCode=1; }

var note = '<h2 id="h1">Heading</h2>' +
           '<p id="p1">Some <a class="ilink" data-to="nt:abc#sp_9" href="#/nb/x/note/abc">a link</a> here.</p>' +
           '<figure class="imgblock" id="f1" data-img="img_1"><img src="blob:x"></figure>' +
           '<span class="anchor" id="sp_9">flag</span>' +
           '<div class="inkblock" id="ink1"></div>' +
           '<div class="audioblock" id="au1">play</div>' +
           '<span class="filechip" data-file="f_2" title="Open notes.pdf">notes.pdf</span>' +
           '<p contenteditable="true">editable</p>';
var out = previewHtml(note);
console.log(out.slice(0, 200) + (out.length > 200 ? "…" : ""));
console.log("");
eq("no id survives",                 out.indexOf("id=") < 0);
eq("nothing stays editable",         out.indexOf('contenteditable="true"') < 0);
eq("no href survives",               out.indexOf("href=") < 0);
eq("no data-to survives",            out.indexOf("data-to") < 0);
/* Pictures used to become a small label; the preview was then a different
   height from the page and everything lurched at the join. They keep their box. */
eq("picture keeps its box, asset and width",
   /<figure class="imgblock" data-img="img_1" style="width:70%">\s*<\/figure>/.test(out));
/* b232: a smaller label made the line move when the page came into hand, so the chip itself stays, without its hover words */
eq("a file's chip stays the chip it is", /<span class="filechip" data-file="f_2">notes\.pdf<\/span>/.test(out));
eq("recording became a marker",      /peekstub[^>]*>recording</.test(out));
eq("drawing block keeps its box",    /<div class="inkblock"><\/div>/.test(out));
eq("no <img> left to load",          out.indexOf("<img") < 0);
eq("the words are still there",      out.indexOf("Heading") > -1 && out.indexOf("Some") > -1);
eq("empty page has a fallback",      /peekempty/.test(previewHtml("")));
eq("null is safe",                   /peekempty/.test(previewHtml(null)));

eq("a live preview keeps links and anchor ids",
   /href=/.test(previewHtml(note, "live")) && /id="sp_9"/.test(previewHtml(note, "live")));
