/* What the app makes of a hand-drawn stroke, on the same few drawings as ever.
   This file tried `detectShape` with and without smoothing. The app now asks `Pen.tidy` (block "MG-02 pen geometry"), with the
   points as they were written, so that is what runs here; `pengeo.mjs` tries it on many more drawings. */
var fs = require("fs");
var html = fs.readFileSync(process.argv[2], "utf8");
var a = html.indexOf("/* MG-02 pen geometry: begin */"), b = html.indexOf("/* MG-02 pen geometry: end */");
if (a < 0 || b < a){ console.log("  FAIL the pen geometry block is in the file"); process.exit(1); }
var Pen = new Function(html.slice(a, b) + "\nreturn Pen;")();

/* a hand-drawn stroke: the ideal path plus a wobble, sampled densely */
function jitter(seedRef){
  seedRef.s = (seedRef.s * 1103515245 + 12345) & 0x7fffffff;
  return (seedRef.s / 0x7fffffff - 0.5);
}
function draw(points, wob){
  var seed = { s: 42 }, out = [];
  points.forEach(function(p){
    out.push(p[0] + jitter(seed) * wob, p[1] + jitter(seed) * wob, 0.5);
  });
  return out;
}
function line(x0,y0,x1,y1,n){
  var p = [];
  for (var i=0;i<=n;i++) p.push([x0+(x1-x0)*i/n, y0+(y1-y0)*i/n]);
  return p;
}
function box(x,y,w,h,n){
  return line(x,y,x+w,y,n).concat(line(x+w,y,x+w,y+h,n), line(x+w,y+h,x,y+h,n), line(x,y+h,x,y,n));
}
function circle(cx,cy,r,n){
  var p=[]; for (var i=0;i<=n;i++){ var t=i/n*Math.PI*2; p.push([cx+r*Math.cos(t), cy+r*Math.sin(t)]); }
  return p;
}
function tri(x,y,s,n){
  return line(x,y+s, x+s/2,y, n).concat(line(x+s/2,y, x+s,y+s, n), line(x+s,y+s, x,y+s, n));
}

var fails = 0;
function want(label, raw, expected){
  var sh = Pen.tidy(raw, 0.5), got = sh ? sh.kind : null, ok = expected.indexOf(got) > -1;
  console.log((ok?"  ok   ":"  FAIL ") + label + "  got=" + got);
  if (!ok) fails++;
}
want("line stays a line",       draw(line(50,50,400,120,40), 5), ["line"]);
want("circle stays a circle",   draw(circle(200,200,90,60), 6), ["circle"]);
want("box becomes a rect",      draw(box(60,60,240,170,14), 6), ["rect"]);
want("triangle is detected",    draw(tri(60,60,220,16), 6), ["triangle"]);

/* handwriting must not be tidied */
var scrawl = [];
for (var i=0;i<60;i++) scrawl.push([50+i*3, 100 + Math.sin(i/2)*28 + Math.sin(i/7)*16]);
want("scribble left alone",     draw(scrawl, 3), [null]);

/* a squashed circle is an ellipse, and must not turn into a rectangle */
want("oval stays an oval",      draw(circle(200,200,90,60).map(function(p){ return [p[0], 200 + (p[1]-200)*0.62]; }), 5), ["ellipse"]);
process.exitCode = fails ? 1 : 0;
