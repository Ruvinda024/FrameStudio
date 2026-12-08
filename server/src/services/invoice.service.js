import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';
import { isStaffRole } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';

export async function getInvoiceDetails(invoiceNumber, actorUser) {
  const rows = await query(
    `SELECT
       inv.*,
       b.order_code, b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
       b.event_start_time, b.duration_hours, b.event_location,
       b.contact_name, b.contact_email, b.contact_phone,
       p.name AS package_name,
       u.email AS account_email,
       pr.full_name AS account_name
     FROM invoices inv
     INNER JOIN bookings b ON b.id = inv.booking_id
     INNER JOIN packages p ON p.id = b.package_id
     INNER JOIN users u ON u.id = inv.user_id
     LEFT JOIN profiles pr ON pr.user_id = u.id
     WHERE inv.invoice_number = ?
     LIMIT 1`,
    [invoiceNumber]
  );

  if (rows.length === 0) {
    throw new ApiError(404, `Invoice "${invoiceNumber}" was not found.`);
  }

  const inv = rows[0];
  if (Number(inv.user_id) !== Number(actorUser.id) && !isStaffRole(actorUser.role)) {
    throw new ApiError(403, 'You do not have permission to access this invoice.');
  }

  const items = await query(
    `SELECT item_type, item_name, unit_price, quantity, line_total
     FROM booking_items
     WHERE booking_id = ?
     ORDER BY id ASC`,
    [inv.booking_id]
  );

  return {
    ...inv,
    subtotal: Number(inv.subtotal),
    discount_amount: Number(inv.discount_amount),
    tax_amount: Number(inv.tax_amount),
    total_amount: Number(inv.total_amount),
    amount_paid: Number(inv.amount_paid),
    balance_due: Number(inv.balance_due),
    items: items.map((i) => ({
      ...i,
      unit_price: Number(i.unit_price),
      line_total: Number(i.line_total),
    })),
  };
}

export async function listUserInvoices(userId) {
  const rows = await query(
    `SELECT inv.id, inv.invoice_number, inv.total_amount, inv.amount_paid, inv.balance_due,
            inv.currency, inv.payment_status, inv.issued_at, b.order_code, p.name AS package_name
     FROM invoices inv
     INNER JOIN bookings b ON b.id = inv.booking_id
     INNER JOIN packages p ON p.id = b.package_id
     WHERE inv.user_id = ?
     ORDER BY inv.issued_at DESC`,
    [userId]
  );

  return rows.map((r) => ({
    ...r,
    total_amount: Number(r.total_amount),
    amount_paid: Number(r.amount_paid),
    balance_due: Number(r.balance_due),
  }));
}

export async function generateInvoicePdfBuffer(invoiceNumber, actorUser) {
  const inv = await getInvoiceDetails(invoiceNumber, actorUser);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fmt = (amount) =>
      `${inv.currency} ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // Header Banner
    doc.rect(0, 0, doc.page.width, 110).fill('#0A0A0C');
    doc.fillColor('#C9A96E').fontSize(24).font('Helvetica-Bold').text('FRAMESTUDIO', 50, 34);
    doc.fillColor('#FAF7F2').fontSize(10).font('Helvetica').text('Cinema & Still Photography Atelier · Colombo 07', 50, 64);

    doc.fillColor('#C9A96E').fontSize(16).font('Helvetica-Bold').text('OFFICIAL INVOICE', 360, 38, { align: 'right' });
    doc.fillColor('#FAF7F2').fontSize(10).font('Helvetica').text(inv.invoice_number, 360, 60, { align: 'right' });

    // Billing & Booking Metadata
    let y = 135;
    doc.fillColor('#161513').fontSize(10).font('Helvetica-Bold').text('BILLED TO', 50, y);
    doc.font('Helvetica').fillColor('#4A4640')
      .text(inv.contact_name || inv.account_name || 'Valued Client', 50, y + 16)
      .text(inv.contact_email || inv.account_email, 50, y + 31)
      .text(inv.contact_phone || '', 50, y + 46);

    doc.fillColor('#161513').font('Helvetica-Bold').text('BOOKING REFERENCE', 340, y);
    doc.font('Helvetica').fillColor('#4A4640')
      .text(`Order Code: ${inv.order_code}`, 340, y + 16)
      .text(`Issue Date: ${new Date(inv.issued_at).toISOString().slice(0, 10)}`, 340, y + 31)
      .text(`Payment Status: ${inv.payment_status.replace('_', ' ').toUpperCase()}`, 340, y + 46);

    y += 82;
    doc.moveTo(50, y).lineTo(545, y).strokeColor('#D8CFC2').stroke();
    y += 14;

    doc.fillColor('#161513').font('Helvetica-Bold').text('EVENT DETAILS', 50, y);
    doc.font('Helvetica').fillColor('#4A4640')
      .text(`${inv.event_type} · ${inv.event_date} at ${String(inv.event_start_time).slice(0, 5)} (${inv.duration_hours} hrs)`, 50, y + 16)
      .text(`Venue: ${inv.event_location}`, 50, y + 31);

    // Line Items Table
    y += 65;
    doc.rect(50, y, 495, 24).fill('#131317');
    doc.fillColor('#E2C997').fontSize(9).font('Helvetica-Bold')
      .text('ITEM / SERVICE', 60, y + 7)
      .text('QTY', 330, y + 7, { width: 40, align: 'right' })
      .text('UNIT PRICE', 380, y + 7, { width: 75, align: 'right' })
      .text('TOTAL', 465, y + 7, { width: 70, align: 'right' });

    y += 32;
    for (const item of inv.items) {
      doc.fillColor('#161513').font('Helvetica').fontSize(10)
        .text(`${item.item_name} (${item.item_type === 'package' ? 'Base Package' : 'Add-On'})`, 60, y, { width: 260 })
        .text(String(item.quantity), 330, y, { width: 40, align: 'right' })
        .text(fmt(item.unit_price), 375, y, { width: 80, align: 'right' })
        .text(fmt(item.line_total), 460, y, { width: 75, align: 'right' });
      y += 24;
      doc.moveTo(50, y - 4).lineTo(545, y - 4).strokeColor('#EEE7DC').stroke();
    }

    // Totals Breakdown
    y += 16;
    const addSummaryRow = (label, value, bold = false, color = '#161513') => {
      doc.fillColor(color).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10)
        .text(label, 310, y, { width: 130, align: 'right' })
        .text(value, 445, y, { width: 95, align: 'right' });
      y += 18;
    };

    addSummaryRow('Subtotal', fmt(inv.subtotal));
    if (inv.discount_amount > 0) addSummaryRow('Discount / Coupon', `- ${fmt(inv.discount_amount)}`, false, '#198754');
    if (inv.tax_amount > 0) addSummaryRow('Configured Tax', fmt(inv.tax_amount));
    addSummaryRow('Total Contract Value', fmt(inv.total_amount), true);
    addSummaryRow('Amount Paid', fmt(inv.amount_paid), true, '#198754');
    addSummaryRow('Remaining Balance', fmt(inv.balance_due), true, inv.balance_due > 0 ? '#9C7C45' : '#161513');

    // Footer Note
    doc.fillColor('#8B8276').font('Helvetica').fontSize(8.5)
      .text(
        'Thank you for choosing FrameStudio. Online payments are verified via PayHere. Card details are never stored on FrameStudio servers.',
        50,
        755,
        { align: 'center', width: 495 }
      );

    doc.end();
  });
}
