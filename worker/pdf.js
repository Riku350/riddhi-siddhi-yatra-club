function escPdf(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildBookingPdfBytes(booking, contact = {}) {
  const lines = [
    'RIDDHI SIDDHI YATRA CLUB',
    'Laxman Jhula, Rishikesh, Uttarakhand',
    '------------------------------------------------------------',
    `Booking ID: ${booking.booking_id}`,
    `Status: ${booking.status}`,
    `Customer Name: ${booking.customer_name}`,
    `Mobile: +91 ${booking.mobile}`,
    `Service: ${booking.service_name}`,
    `Option: ${booking.sub_option || 'Standard'}`,
    `Travel Date: ${booking.travel_date}`,
    `Quantity: ${booking.people_count}`,
    `Estimated Total: ${booking.estimated_total > 0 ? `INR ${booking.estimated_total}` : 'On Call'}`,
    `Note: ${booking.message || '-'}`,
    '------------------------------------------------------------',
    'Final price & slot will be confirmed by owner on call / WhatsApp.',
    `Phone: ${contact.phone || '+91 9458105749'}  |  WhatsApp: ${contact.whatsapp || '+91 9997393864'}`,
  ];

  const textOps = ['BT', '/F1 12 Tf', '50 760 Td', '20 TL'];
  lines.forEach((line, idx) => {
    if (idx === 0) textOps.push('/F1 16 Tf');
    else if (idx === 1) textOps.push('/F1 11 Tf');
    else textOps.push('/F1 11 Tf');
    textOps.push(`(${escPdf(line)}) Tj T*`);
  });
  textOps.push('ET');
  const stream = textOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefOffset = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(body);
}
