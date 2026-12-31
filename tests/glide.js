/* The run of the page after a push (b250: Android's own rule), in its functions. In a real browser: push-browser.mjs */
var fs = require("fs");
var html = fs.readFileSync(process.argv[2], "utf8");
var src = ["trackVel", "glideFar", "glideOn"].map(function(fn){
  var m = html.match(new RegExp("\\n  function " + fn + "\\([\\s\\S]*?\\n  \\}"));
  if (!m){ console.log("MISSING " + fn); process.exit(1); }
  return m[0];
}).join("\n");
var nums = html.match(/\n  var GL_FAR = [^\n]+/);
if (!nums){ console.log("MISSING GL_FAR"); process.exit(1); }
var cfg = { glideSpeed: 100, scrollRun: null }, clock = 0;
var A = new Function("cfg", "nowMs", nums[0] + src + "\n return { trackVel: trackVel, glideFar: glideFar, glideOn: glideOn };")(cfg, function(){ return clock; });
function eq(l, cond, more){ console.log((cond ? "  ok   " : "  FAIL ") + l + (cond || more === undefined ? "" : "   <- " + JSON.stringify(more))); if (!cond) process.exitCode = 1; }

/* a steady upward flick, 16 points every 16 ms */
var o = {}; for (var i = 0; i <= 10; i++){ clock = 1000 + i * 16; A.trackVel(o, 100, 400 - i * 16); }
eq("a steady flick of 1 point a millisecond is read as that", Math.abs(o.vy + 1) < 0.02 && Math.abs(o.vx) < 0.01, [o.vx, o.vy]);
/* a short one, 40 ms in all: a running mean had only two thirds of its speed */
var q = {}; for (i = 0; i <= 5; i++){ clock = 5000 + i * 8; A.trackVel(q, 0, -i * 24); }
eq("a flick of 40 ms has its whole speed", Math.abs(q.vy + 3) < 0.05, q.vy);
var p = {}; clock = 9000; A.trackVel(p, 0, 0); clock = 9500; A.trackVel(p, 0, 5);
eq("a slow drag, then the lift: no speed from an old place", Math.abs(p.vy || 0) < 0.001, p.vy);
var r = {}; for (i = 0; i <= 6; i++){ clock = 20000 + i * 8; A.trackVel(r, 0, i * 24); } for (i = 1; i <= 10; i++){ clock = 20048 + i * 8; A.trackVel(r, 0, 144); }
eq("a finger that comes to rest has no speed left", Math.abs(r.vy) < 0.01, r.vy);

/* Android (OverScroller, friction 0.015): 0.015 * 51890 * e^(2.358 / 1.358 * ln(0.35 v / 778)) points, v in points a second */
function run(v, step){ var d = 0, t = 0; while (v > 0 && t < 9000){ var m = A.glideOn(v, step); d += m.d; v = m.v; t += step; } return { d: d, t: t }; }
function droid(v){ return 778.3 * Math.exp(2.3582 / 1.3582 * Math.log(0.35 * v * 1000 / 778.3)); }
[1, 2, 3, 5, 8].forEach(function(v){ var g = run(v, 1000 / 120), s = run(v, 1000 / 60); eq(v + " points a millisecond: " + Math.round(g.d) + " points in " + Math.round(g.t) + " ms, Android " + Math.round(droid(v)), Math.abs(g.d / droid(v) - 1) < 0.03, g); eq("  the same at 60 and at 120 frames a second", Math.abs(g.d - s.d) < 1.5, [g.d, s.d]); });
/* cut anywhere and begun again with the speed it has there, it ends at the same place: that is what a page turn does */
var v0 = 5, d0 = 0; for (i = 0; i < 40; i++){ var m = A.glideOn(v0, 8); d0 += m.d; v0 = m.v; } eq("cut and taken up again, it ends at the same place", Math.abs(d0 + run(v0, 8).d - run(5, 8).d) < 1);

eq("never set: as other apps", A.glideFar() === 1);
cfg.scrollRun = 0; eq("0 is no run at all", A.glideFar() === 0); cfg.scrollRun = 250; eq("250 is two and a half times as far", A.glideFar() === 2.5);
cfg.scrollRun = null; cfg.glideSpeed = 0; eq("who had switched it off before b250 keeps it off", A.glideFar() === 0); cfg.glideSpeed = 200; eq("any other old number does not count: it belonged to the old way of slowing down", A.glideFar() === 1);
