// Turns the receipt on screen into a one-page PDF the size of the receipt.
// The browser draws the text, so Myanmar script is shaped correctly; the PDF holds that picture.
// Everything here is synchronous on purpose: phones only allow sharing directly inside a tap.

const SCALE = 4; // canvas pixels per CSS pixel, so print and zoom stay sharp
const PT_PER_PX = 0.75;

export function receiptPdf(element) {
  const { width, height } = element.getBoundingClientRect();
  const canvas = drawElement(element, width, height);
  const jpeg = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
  return buildPdf(jpeg, canvas.width, canvas.height, width * PT_PER_PX, height * PT_PER_PX);
}

function drawElement(root, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * SCALE);
  canvas.height = Math.ceil(height * SCALE);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const origin = root.getBoundingClientRect();
  ctx.scale(SCALE, SCALE);
  ctx.translate(-origin.left, -origin.top);

  for (const el of root.querySelectorAll('*')) {
    if (el.getClientRects().length) drawBorders(ctx, el);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) drawText(ctx, walker.currentNode);
  return canvas;
}

function drawBorders(ctx, el) {
  const style = getComputedStyle(el);
  const { left, right, top, bottom } = el.getBoundingClientRect();
  const sides = {
    Top: (w) => [left, top + w / 2, right, top + w / 2],
    Bottom: (w) => [left, bottom - w / 2, right, bottom - w / 2],
    Left: (w) => [left + w / 2, top, left + w / 2, bottom],
    Right: (w) => [right - w / 2, top, right - w / 2, bottom],
  };
  for (const [side, line] of Object.entries(sides)) {
    const w = parseFloat(style[`border${side}Width`]);
    const kind = style[`border${side}Style`];
    if (!w || kind === 'none') continue;
    const [x1, y1, x2, y2] = line(w);
    ctx.strokeStyle = style[`border${side}Color`];
    ctx.lineWidth = w;
    ctx.setLineDash(kind === 'dashed' ? [3, 3] : []);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

function drawText(ctx, node) {
  const style = getComputedStyle(node.parentElement);
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.fillStyle = style.color;
  ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  ctx.textBaseline = 'alphabetic';
  const alignRight = ['right', 'end'].includes(style.textAlign);
  ctx.textAlign = alignRight ? 'right' : 'left';

  for (const line of textLines(node)) {
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(line.text);
    const baseline = line.top + (line.bottom - line.top - ascent - descent) / 2 + ascent;
    ctx.fillText(line.text, alignRight ? line.right : line.left, baseline);
  }
}

// Splits a text node into the lines the browser wrapped it to, with where each one sits.
function textLines(node) {
  const range = document.createRange();
  const lines = [];
  for (const { segment, index } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(node.data)) {
    range.setStart(node, index);
    range.setEnd(node, index + segment.length);
    const rect = range.getClientRects()[0];
    if (!rect) continue; // hidden, or collapsed whitespace
    const line = lines.at(-1);
    if (line && Math.abs(rect.top - line.top) < rect.height / 2) {
      line.text += segment;
      if (segment.trim()) line.right = Math.max(line.right, rect.right);
    } else if (segment.trim()) {
      lines.push({ text: segment, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
  }
  return lines.map((line) => ({ ...line, text: line.text.trimEnd().replace(/\s+/g, ' ') }));
}

// The smallest valid PDF: one page showing one JPEG. Strings hold one byte per character.
function buildPdf(jpeg, imageWidth, imageHeight, pageWidth, pageHeight) {
  const w = pageWidth.toFixed(2);
  const h = pageHeight.toFixed(2);
  const draw = `q ${w} 0 0 ${h} 0 0 cm /Receipt Do Q`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Receipt 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`,
    `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  return new Blob([Uint8Array.from(pdf, (c) => c.charCodeAt(0))], { type: 'application/pdf' });
}
