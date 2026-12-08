import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';

function resolveRange(startDate, endDate) {
  const end = endDate || new Date().toISOString().slice(0, 10);
  const start =
    startDate ||
    new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return { start, end };
}

export async function getAdminAnalytics({ startDate = null, endDate = null } = {}) {
  const { start, end } = resolveRange(startDate, endDate);

  const [
    [customerTotals],
    bookingStatusRows,
    [revenueRow],
    monthlyRevenueRows,
    [galleryStatsRow],
    photographerPerfRows,
  ] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS totalCustomers,
         SUM(CASE WHEN DATE(created_at) BETWEEN ? AND ? THEN 1 ELSE 0 END) AS newCustomersInRange,
         SUM(CASE WHEN is_email_verified = TRUE THEN 1 ELSE 0 END) AS verifiedCustomers
       FROM users
       WHERE role = 'customer' AND status = 'active'`,
      [start, end]
    ),
    query(
      `SELECT workflow_status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS totalValue
       FROM bookings
       WHERE DATE(created_at) BETWEEN ? AND ?
       GROUP BY workflow_status`,
      [start, end]
    ),
    query(
      `SELECT
         COALESCE(SUM(amount), 0) AS verifiedRevenue,
         COUNT(*) AS succeededPaymentsCount
       FROM payments
       WHERE status = 'succeeded'
         AND DATE(COALESCE(paid_at, created_at)) BETWEEN ? AND ?`,
      [start, end]
    ),
    query(
      `SELECT
         DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m') AS month,
         COALESCE(SUM(amount), 0) AS revenue,
         COUNT(*) AS transactions
       FROM payments
       WHERE status = 'succeeded'
         AND DATE(COALESCE(paid_at, created_at)) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m')
       ORDER BY month ASC`,
      [start, end]
    ),
    query(
      `SELECT
         COUNT(*) AS totalGalleries,
         SUM(CASE WHEN review_status = 'published' THEN 1 ELSE 0 END) AS publishedGalleries,
         (SELECT COUNT(*) FROM gallery_media) AS totalMediaItems,
         (SELECT COUNT(*) FROM gallery_downloads) AS totalDownloads
       FROM galleries`
    ),
    query(
      `SELECT
         ph.id, ph.display_name, ph.specialty,
         COUNT(DISTINCT b.id) AS assignedBookings,
         COUNT(DISTINCT g.id) AS galleriesCount,
         COUNT(DISTINCT gm.id) AS uploadedMediaCount
       FROM photographers ph
       LEFT JOIN bookings b ON b.photographer_id = ph.id AND b.workflow_status <> 'cancelled'
       LEFT JOIN galleries g ON g.photographer_id = ph.id
       LEFT JOIN gallery_media gm ON gm.gallery_id = g.id
       WHERE ph.is_active = TRUE
       GROUP BY ph.id, ph.display_name, ph.specialty
       ORDER BY assignedBookings DESC, ph.display_order ASC`
    ),
  ]);

  const bookingsByStatus = bookingStatusRows.reduce((acc, r) => {
    acc[r.workflow_status] = {
      count: Number(r.count),
      totalValue: Number(r.totalValue),
    };
    return acc;
  }, {});

  const totalBookings = bookingStatusRows.reduce((sum, r) => sum + Number(r.count), 0);

  return {
    range: { startDate: start, endDate: end },
    customers: {
      total: Number(customerTotals?.totalCustomers || 0),
      newInRange: Number(customerTotals?.newCustomersInRange || 0),
      verified: Number(customerTotals?.verifiedCustomers || 0),
    },
    bookings: {
      totalInRange: totalBookings,
      byStatus: bookingsByStatus,
    },
    revenue: {
      verifiedRevenue: Number(revenueRow?.verifiedRevenue || 0),
      succeededPaymentsCount: Number(revenueRow?.succeededPaymentsCount || 0),
      monthly: monthlyRevenueRows.map((m) => ({
        month: m.month,
        revenue: Number(m.revenue),
        transactions: Number(m.transactions),
      })),
    },
    galleries: {
      total: Number(galleryStatsRow?.totalGalleries || 0),
      published: Number(galleryStatsRow?.publishedGalleries || 0),
      totalMediaItems: Number(galleryStatsRow?.totalMediaItems || 0),
      totalDownloads: Number(galleryStatsRow?.totalDownloads || 0),
    },
    photographers: photographerPerfRows.map((p) => ({
      id: p.id,
      displayName: p.display_name,
      specialty: p.specialty,
      assignedBookings: Number(p.assignedBookings),
      galleriesCount: Number(p.galleriesCount),
      uploadedMediaCount: Number(p.uploadedMediaCount),
    })),
  };
}

function escapeCsv(val) {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function generateBookingsCsvReport({ startDate = null, endDate = null } = {}) {
  const { start, end } = resolveRange(startDate, endDate);
  const rows = await query(
    `SELECT
       b.order_code, DATE_FORMAT(b.created_at, '%Y-%m-%d') AS booked_on,
       b.contact_name, b.contact_email, p.name AS package_name,
       DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date, b.event_location,
       b.total_amount, b.amount_paid, b.balance_due, b.currency,
       b.payment_status, b.workflow_status, COALESCE(ph.display_name, 'Unassigned') AS photographer
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     WHERE DATE(b.created_at) BETWEEN ? AND ?
     ORDER BY b.created_at DESC`,
    [start, end]
  );

  const headers = [
    'Order Code', 'Booked On', 'Client Name', 'Client Email', 'Package',
    'Event Date', 'Location', 'Total Amount', 'Amount Paid', 'Balance Due',
    'Currency', 'Payment Status', 'Workflow Status', 'Photographer',
  ];

  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) =>
      [
        r.order_code, r.booked_on, r.contact_name, r.contact_email, r.package_name,
        r.event_date, r.event_location, r.total_amount, r.amount_paid, r.balance_due,
        r.currency, r.payment_status, r.workflow_status, r.photographer,
      ].map(escapeCsv).join(',')
    ),
  ];

  return lines.join('\r\n');
}

export async function generateAnalyticsPdfBuffer({ startDate = null, endDate = null } = {}) {
  const data = await getAdminAnalytics({ startDate, endDate });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, doc.page.width, 95).fill('#0A0A0C');
    doc.fillColor('#C9A96E').fontSize(20).font('Helvetica-Bold').text('FRAMESTUDIO ANALYTICS REPORT', 50, 30);
    doc.fillColor('#FAF7F2').fontSize(10).font('Helvetica').text(
      `Reporting Window: ${data.range.startDate} to ${data.range.endDate}`,
      50,
      60
    );

    let y = 120;
    const section = (heading) => {
      doc.fillColor('#9C7C45').fontSize(12).font('Helvetica-Bold').text(heading, 50, y);
      y += 20;
    };
    const row = (label, val) => {
      doc.fillColor('#161513').fontSize(10).font('Helvetica').text(`${label}: ${val}`, 60, y);
      y += 16;
    };

    section('1. Customers & Bookings');
    row('Total Active Customers', data.customers.total);
    row('New Customers in Range', data.customers.newInRange);
    row('Total Bookings in Range', data.bookings.totalInRange);
    y += 10;

    section('2. Verified Payment Revenue');
    row('Verified Revenue (Succeeded PayHere Payments)', `LKR ${data.revenue.verifiedRevenue.toLocaleString()}`);
    row('Succeeded Transactions', data.revenue.succeededPaymentsCount);
    y += 10;

    section('3. Private Galleries & Media Delivery');
    row('Total Galleries', data.galleries.total);
    row('Published Galleries', data.galleries.published);
    row('Total Media Items', data.galleries.totalMediaItems);
    row('Total Client Downloads', data.galleries.totalDownloads);
    y += 10;

    section('4. Photographer Performance');
    for (const p of data.photographers) {
      row(p.displayName, `${p.assignedBookings} assigned bookings · ${p.galleriesCount} galleries · ${p.uploadedMediaCount} assets`);
    }

    doc.end();
  });
}
