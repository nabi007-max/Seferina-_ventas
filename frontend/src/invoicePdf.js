const pdfSafeText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\x20-\x7E]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const pdfEscape = (value) => pdfSafeText(value).replace(/[\\()]/g, '\\$&');

const wrapRollText = (value, maxLength = 40) => {
  const words = pdfSafeText(value).split(' ').filter(Boolean);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    if (word.length > maxLength) {
      if (current) lines.push(current);
      for (let index = 0; index < word.length; index += maxLength) {
        lines.push(word.slice(index, index + maxLength));
      }
      current = '';
      return;
    }

    const next = current ? `${current} ${word}` : word;
    if (next.length > maxLength) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  });

  if (current) lines.push(current);
  return lines.length ? lines : [''];
};

const rollMoney = (value) => `${Number(value || 0).toFixed(2)} Bs`;

const rollPairLine = (left, right, maxLength = 40) => {
  const safeLeft = pdfSafeText(left);
  const safeRight = pdfSafeText(right);
  const spaceCount = Math.max(maxLength - safeLeft.length - safeRight.length, 1);
  if (safeLeft.length + safeRight.length + 1 > maxLength) {
    return `${safeLeft.slice(0, Math.max(maxLength - safeRight.length - 1, 8))} ${safeRight}`;
  }
  return `${safeLeft}${' '.repeat(spaceCount)}${safeRight}`;
};

export function createRollInvoicePdfBlob(invoice) {
  const width = 226.77;
  const margin = 13;
  const lineHeight = 11;
  const fontSize = 8.5;
  const maxChars = 40;
  const date = invoice.fecha ? new Date(invoice.fecha) : new Date();
  const formattedDate = date.toLocaleString('es-BO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  const lines = [
    { text: 'SERAFINA', align: 'center', bold: true, size: 13 },
    { text: 'La tienda de la abuela', align: 'center', size: 9 },
    { text: 'FACTURA', align: 'center', bold: true, size: 11 },
    { text: '----------------------------------------', align: 'center' },
    { text: `Factura: ${invoice.numeroFactura || '-'}` },
    { text: `Venta: ${invoice.codigo || '-'}` },
    { text: `Fecha: ${formattedDate}` },
    { text: `Sucursal: ${invoice.sucursal || '-'}` },
    { text: `Cajero: ${invoice.cajero || '-'}` },
    { text: `Cliente: ${invoice.cliente || 'Consumidor final'}` },
    { text: `NIT/CI: ${invoice.nit || '0'}` },
    { text: '----------------------------------------', align: 'center' }
  ];

  invoice.items.forEach((item) => {
    wrapRollText(item.nombre, maxChars).forEach((line) => lines.push({ text: line }));
    lines.push({
      text: rollPairLine(
        `${Number(item.cantidad || 0).toFixed(2)} x ${rollMoney(item.precio_unitario)}`,
        rollMoney((item.cantidad * item.precio_unitario) - item.descuento),
        maxChars
      )
    });
  });

  lines.push(
    { text: '----------------------------------------', align: 'center' },
    { text: rollPairLine('Subtotal', rollMoney(invoice.subtotal), maxChars) },
    { text: rollPairLine('Descuento', rollMoney(invoice.descuento), maxChars) },
    { text: rollPairLine('TOTAL', rollMoney(invoice.total), maxChars), bold: true, size: 10 },
    { text: `Pago: ${invoice.metodoPago || '-'}` }
  );

  if (invoice.numeroOperacion) lines.push({ text: `Operacion: ${invoice.numeroOperacion}` });
  if (invoice.metodoPago === 'EFECTIVO' && invoice.efectivoRecibido > 0) {
    lines.push({ text: rollPairLine('Recibido', rollMoney(invoice.efectivoRecibido), maxChars) });
    lines.push({ text: rollPairLine('Cambio', rollMoney(invoice.cambio), maxChars) });
  }

  lines.push(
    { text: '----------------------------------------', align: 'center' },
    { text: 'Gracias por su compra', align: 'center', bold: true },
    { text: 'Documento generado automaticamente', align: 'center', size: 7.5 }
  );

  const height = Math.max(360, (lines.length * lineHeight) + 32);
  const stream = lines.map((line, index) => {
    const text = pdfSafeText(line.text);
    const size = line.size || fontSize;
    const font = line.bold ? '/F2' : '/F1';
    const charWidth = size * 0.6;
    const textWidth = Math.min(text.length * charWidth, width - (margin * 2));
    const x = line.align === 'center'
      ? Math.max((width - textWidth) / 2, margin)
      : margin;
    const y = height - margin - (index * lineHeight);
    return `BT ${font} ${size.toFixed(2)} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`;
  }).join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width.toFixed(2)} ${height.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export const getRollInvoicePdfFileName = (invoice) => (
  `factura-rollo-${pdfSafeText(invoice.numeroFactura || invoice.codigo || Date.now()).replace(/[^a-zA-Z0-9-]/g, '-')}.pdf`
);

export const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
  reader.onerror = () => reject(reader.error || new Error('No se pudo leer el PDF generado'));
  reader.readAsDataURL(blob);
});
