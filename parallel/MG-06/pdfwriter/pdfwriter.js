/* Incremental PDF writer: page pictures (JPEG) with invisible, searchable text on top.
   var d = pdfStart({title, date}); pdfAddPage(d, {...}); var chunks = pdfFinish(d);
   new Blob(chunks, {type: "application/pdf"})
   The output is a list of byte arrays, so a long notebook never has to exist as one string. */

/* Everything written as text is plain ASCII (other letters go in as hex), so one byte per character is safe. */
function pdfBytes(s) {
  var a = new Uint8Array(s.length), i;
  for (i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255;
  return a;
}

/* Every byte goes through here because the cross-reference table needs exact byte positions. */
function pdfPush(d, x) {
  var a = typeof x === "string" ? pdfBytes(x) : x;
  d.chunks.push(a);
  d.len += a.length;
}

function pdfObj(d, id, body) {
  d.offsets[id] = d.len;
  pdfPush(d, id + " 0 obj\n" + body + "\nendobj\n");
}

/* The picture or stream bytes are pushed as they are, never copied into a string. */
function pdfStream(d, id, dict, data) {
  var a = typeof data === "string" ? pdfBytes(data) : data;
  d.offsets[id] = d.len;
  pdfPush(d, id + " 0 obj\n<< " + dict + " /Length " + a.length + " >>\nstream\n");
  pdfPush(d, a);
  pdfPush(d, "\nendstream\nendobj\n");
}

/* PDF does not accept exponent notation or NaN. */
function pdfNum(n) {
  n = Number(n);
  if (!isFinite(n)) n = 0;
  return String(Math.round(n * 10000) / 10000);
}

function pdfHex4(n) {
  return ("000" + n.toString(16).toUpperCase()).slice(-4);
}

/* UTF-16BE with a byte order mark: any language works, and brackets or backslashes need no escaping. */
function pdfTextString(s) {
  var out = "<FEFF", i;
  s = String(s);
  for (i = 0; i < s.length; i++) out += pdfHex4(s.charCodeAt(i));
  return out + ">";
}

var pdfMark = /\p{M}/u;

/* Each distinct character gets its own two-byte code, numbered as it first appears.
   Whole characters are used (not UTF-16 halves) so that emoji stay in one piece. */
function pdfEncodeRun(d, str) {
  var hex = "", count = 0, i = 0, c, lo, code;
  while (i < str.length) {
    c = str.charCodeAt(i++);
    if (c >= 0xD800 && c <= 0xDBFF && i < str.length) {
      lo = str.charCodeAt(i);
      if (lo >= 0xDC00 && lo <= 0xDFFF) {
        c = 0x10000 + (c - 0xD800) * 0x400 + (lo - 0xDC00);
        i++;
      }
    }
    if (c >= 0xD800 && c <= 0xDFFF) c = 0xFFFD; /* a broken half character */
    if (c < 32 || (c >= 127 && c < 160)) c = 32; /* tabs and line breaks would be lost on copy */
    code = d.codes[c];
    if (!code) {
      if (d.chars.length >= 65535) {
        code = 0; /* two bytes are full; keep the file valid rather than fail */
      } else {
        d.chars.push(c);
        code = d.codes[c] = d.chars.length;
        /* vowel signs and accents sit on the letter before. Giving them width makes some readers
           (MuPDF, pdf.js) break Hindi words apart or measure them short. */
        if (c > 127 && pdfMark.test(String.fromCodePoint(c))) d.marks[code] = true;
      }
    }
    hex += pdfHex4(code);
    if (!d.marks[code]) count++;
  }
  return { hex: hex, count: count };
}

/* Size and colour type come from the JPEG itself: a wrong value here would garble the picture. */
function pdfJpegInfo(j) {
  var i = 2, m, len;
  if (j.length > 3 && j[0] === 0xFF && j[1] === 0xD8) {
    while (i + 3 < j.length) {
      if (j[i] !== 0xFF) { i++; continue; }
      m = j[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD9)) { i += 2; continue; }
      len = j[i + 2] * 256 + j[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: j[i + 5] * 256 + j[i + 6], w: j[i + 7] * 256 + j[i + 8], n: j[i + 9] };
      }
      i += 2 + len;
    }
  }
  throw new Error("pdfAddPage: not a readable JPEG");
}

function pdfDate(t) {
  function p(n) { return (n < 10 ? "0" : "") + n; }
  if (!t || isNaN(t.getTime())) t = new Date();
  var off = -t.getTimezoneOffset(), a = Math.abs(off);
  return "D:" + t.getFullYear() + p(t.getMonth() + 1) + p(t.getDate()) + p(t.getHours()) +
    p(t.getMinutes()) + p(t.getSeconds()) + (off < 0 ? "-" : "+") + p(Math.floor(a / 60)) + "'" + p(a % 60) + "'";
}

function pdfStart(opts) {
  opts = opts || {};
  var d = {
    chunks: [], len: 0, offsets: [], pages: [], codes: {}, chars: [], marks: {},
    /* 1-6 are reserved: catalog, page tree, the font (4 parts). They are written at the end,
       when the pages and the characters used are known. */
    next: 7,
    title: opts.title || "", date: opts.date, done: false
  };
  pdfPush(d, "%PDF-1.7\n");
  /* high bytes tell mail and file tools that this is a binary file */
  pdfPush(d, new Uint8Array([37, 226, 227, 207, 211, 10]));
  return d;
}

function pdfAddPage(d, page) {
  if (d.done) throw new Error("pdfAddPage: the PDF is already finished");
  var k = 0.75; /* CSS pixels (96 per inch) to PDF points (72 per inch) */
  var W = page.w * k, H = page.h * k;
  /* checked before anything is written, so a bad picture leaves the document usable */
  var info = page.jpeg ? pdfJpegInfo(page.jpeg) : null;
  var content = "", res = "/Font << /F0 3 0 R >>", imgId, space, extra, list, i, t, run, size, tz, contentId, pageId;

  if (info) {
    imgId = d.next++;
    space = info.n === 1 ? "/DeviceGray" : info.n === 4 ? "/DeviceCMYK" : "/DeviceRGB";
    extra = info.n === 4 ? " /Decode [1 0 1 0 1 0 1 0]" : ""; /* four-colour JPEGs are usually stored inverted */
    pdfStream(d, imgId, "/Type /XObject /Subtype /Image /Width " + info.w + " /Height " + info.h +
      " /ColorSpace " + space + " /BitsPerComponent 8 /Filter /DCTDecode" + extra, page.jpeg);
    res += " /XObject << /Im0 " + imgId + " 0 R >>";
    content += "q " + pdfNum(W) + " 0 0 " + pdfNum(H) + " 0 0 cm /Im0 Do Q\n";
  }

  list = page.text || [];
  if (list.length) {
    content += "BT\n3 Tr\n"; /* mode 3 = neither filled nor outlined: invisible but selectable */
    for (i = 0; i < list.length; i++) {
      t = list[i];
      if (!t || !t.str) continue;
      run = pdfEncodeRun(d, String(t.str));
      size = t.size > 0 ? t.size : 16;
      /* every character except marks is half the font size wide, so this stretch makes the run exactly t.w wide */
      tz = t.w > 0 && run.count ? t.w / (run.count * size * 0.5) * 100 : 100;
      content += "/F0 " + pdfNum(size * k) + " Tf " + pdfNum(tz) + " Tz 1 0 0 1 " +
        pdfNum(t.x * k) + " " + pdfNum(H - t.y * k) + " Tm <" + run.hex + "> Tj\n"; /* PDF counts y from the bottom */
    }
    content += "ET\n";
  }

  contentId = d.next++;
  pdfStream(d, contentId, "", content);
  pageId = d.next++;
  pdfObj(d, pageId, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pdfNum(W) + " " + pdfNum(H) +
    "] /Resources << " + res + " >> /Contents " + contentId + " 0 R >>");
  d.pages.push({ id: pageId, title: page.title ? String(page.title) : "", h: H });
}

/* The table that turns our codes back into real text when someone searches or copies. */
function pdfToUnicode(d) {
  var out = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n" +
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n" +
    "/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n" +
    "1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
  var n = d.chars.length, i, j, m, c, u;
  for (i = 0; i < n; i += 100) { /* the format allows at most 100 entries per block */
    m = Math.min(100, n - i);
    out += m + " beginbfchar\n";
    for (j = i; j < i + m; j++) {
      c = d.chars[j];
      u = c < 0x10000 ? pdfHex4(c) :
        pdfHex4(0xD800 + ((c - 0x10000) >> 10)) + pdfHex4(0xDC00 + ((c - 0x10000) & 1023));
      out += "<" + pdfHex4(j + 1) + "> <" + u + ">\n";
    }
    out += "endbfchar\n";
  }
  return out + "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n";
}

function pdfFinish(d) {
  if (d.done) return d.chunks;
  var n = d.pages.length, kids = "", i, p, outlineId = 0, first, infoId, xref, size, table, off;

  if (n) {
    outlineId = d.next++;
    first = d.next;
    d.next += n;
    for (i = 0; i < n; i++) {
      p = d.pages[i];
      pdfObj(d, first + i, "<< /Title " + pdfTextString(p.title || "Page " + (i + 1)) +
        " /Parent " + outlineId + " 0 R" +
        (i > 0 ? " /Prev " + (first + i - 1) + " 0 R" : "") +
        (i < n - 1 ? " /Next " + (first + i + 1) + " 0 R" : "") +
        " /Dest [" + p.id + " 0 R /XYZ 0 " + pdfNum(p.h) + " null] >>"); /* jump to the top, keep the zoom */
      kids += p.id + " 0 R ";
    }
    pdfObj(d, outlineId, "<< /Type /Outlines /First " + first + " 0 R /Last " + (first + n - 1) +
      " 0 R /Count " + n + " >>");
  }

  var zero = "", code;
  for (code in d.marks) zero += code + " [0] ";

  pdfObj(d, 1, "<< /Type /Catalog /Pages 2 0 R" + (outlineId ? " /Outlines " + outlineId + " 0 R" : "") + " >>");
  pdfObj(d, 2, "<< /Type /Pages /Count " + n + " /Kids [ " + kids + "] >>");
  /* A font with no font file: the text is never drawn, only read. */
  pdfObj(d, 3, "<< /Type /Font /Subtype /Type0 /BaseFont /MarginText /Encoding /Identity-H" +
    " /DescendantFonts [4 0 R] /ToUnicode 6 0 R >>");
  pdfObj(d, 4, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /MarginText" +
    " /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >>" +
    " /FontDescriptor 5 0 R /DW 500 /W [ " + zero + "] /CIDToGIDMap /Identity >>");
  pdfObj(d, 5, "<< /Type /FontDescriptor /FontName /MarginText /Flags 4 /FontBBox [0 -200 500 800]" +
    " /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>");
  pdfStream(d, 6, "", pdfToUnicode(d));

  infoId = d.next++;
  pdfObj(d, infoId, "<< /Title " + pdfTextString(d.title) + " /Creator (Margin) /Producer (Margin)" +
    " /CreationDate (" + pdfDate(d.date) + ") >>");

  xref = d.len;
  size = d.next;
  table = "xref\n0 " + size + "\n0000000000 65535 f \n";
  for (i = 1; i < size; i++) {
    off = "000000000" + d.offsets[i];
    table += off.slice(-10) + " 00000 n \n"; /* each row must be exactly 20 bytes */
  }
  pdfPush(d, table + "trailer\n<< /Size " + size + " /Root 1 0 R /Info " + infoId + " 0 R >>\n" +
    "startxref\n" + xref + "\n%%EOF\n");
  d.done = true;
  return d.chunks;
}
