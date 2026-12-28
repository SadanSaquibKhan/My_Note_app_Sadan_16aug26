"""Whisper on this machine, for realvoice.mjs: python realvoice_ears.py <folder of the model>. POST a .wav to 127.0.0.1:8899, the answer is {"text": ...}."""
import glob, io, json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
import sherpa_onnx, soundfile as sf
one = lambda p: glob.glob(f"{sys.argv[1]}/{p}")[0]
ear = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=one("*encoder.int8.onnx"), decoder=one("*decoder.int8.onnx"), tokens=one("*tokens.txt"), num_threads=2, language="en", task="transcribe")
class H(BaseHTTPRequestHandler):
    def out(self, o):
        b = json.dumps(o).encode(); self.send_response(200); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self): self.out({"ok": True})
    def do_POST(self):
        x, rate = sf.read(io.BytesIO(self.rfile.read(int(self.headers["content-length"]))), dtype="float32")
        s = ear.create_stream(); s.accept_waveform(rate, x); ear.decode_stream(s); self.out({"text": s.result.text.strip()})
    def log_message(self, *a): pass
HTTPServer(("127.0.0.1", 8899), H).serve_forever()
