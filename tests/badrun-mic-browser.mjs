/* The microphone goes away, is refused, has no room: the section "mic" of badrun-browser.mjs, by itself because it takes three minutes.
   Run: node tests/all.mjs badrun */
process.env.BADRUN_ONLY = process.env.BADRUN_ONLY || "mic";
await import("./badrun-browser.mjs");
