import { query } from '../config/db.js';

export async function getAdminOverviewDashboard() {
  const [
    [userCounts],
    [photographerCounts],
    bookingAggRows,
    [revenueAgg],
    [galleryAgg],
    monthlyRevenueRows,
    monthlyBookingRows,
    popularPackagesRows,
    photographerPerfRows,
    recentBookings,
    recentCustomers,
    recentActivities,
  ] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS totalCustomers,
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeCustomers
       FROM users WHERE role = 'customer'`
    ),
    query(
      `SELECT COUNT(*) AS totalPhotographers,
              SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) AS activePhotographers
       FROM photographers`
    ),
    query(
      `SELECT
         workflow_status,
         COUNT(*) AS count,
         COALESCE(SUM(balance_due), 0) AS balanceSum
       FROM bookings
       GROUP BY workflow_status`
    ),
    query(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount ELSE 0 END), 0) AS verifiedRevenue,
         COALESCE(SUM(CASE WHEN status IN ('initiated', 'pending') THEN amount ELSE 0 END), 0) AS pendingPaymentAmount
       FROM payments`
    ),
    query(
      `SELECT
         SUM(CASE WHEN review_status = 'published' THEN 1 ELSE 0 END) AS deliveredGalleries,
         SUM(CASE WHEN review_status IN ('draft','submitted_for_review','approved','changes_requested') THEN 1 ELSE 0 END) AS pendingGalleries
       FROM galleries`
    ),
    query(
      `SELECT DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m') AS month,
              COALESCE(SUM(amount), 0) AS revenue,
              COUNT(*) AS txCount
       FROM payments
       WHERE status = 'succeeded'
         AND COALESCE(paid_at, created_at) >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
       GROUP BY DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m')
       ORDER BY month ASC`
    ),
    query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS bookingsCount
       FROM bookings
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC`
    ),
    query(
      `SELECT p.id, p.name, p.service_type, p.base_price,
              COUNT(b.id) AS bookingCount,
              COALESCE(SUM(CASE WHEN b.workflow_status <> 'cancelled' THEN b.total_amount ELSE 0 END), 0) AS bookedValue
       FROM packages p
       LEFT JOIN bookings b ON b.package_id = p.id
       GROUP BY p.id, p.name, p.service_type, p.base_price
       ORDER BY bookingCount DESC, p.display_order ASC
       LIMIT 6`
    ),
    query(
      `SELECT ph.id, ph.display_name, ph.specialty,
              COUNT(DISTINCT b.id) AS assignedBookings,
              COUNT(DISTINCT CASE WHEN b.workflow_status IN ('event_completed','gallery_delivered') THEN b.id END) AS completedBookings,
              COUNT(DISTINCT g.id) AS galleriesCount
       FROM photographers ph
       LEFT JOIN bookings b ON b.photographer_id = ph.id AND b.workflow_status <> 'cancelled'
       LEFT JOIN galleries g ON g.photographer_id = ph.id
       WHERE ph.is_active = TRUE
       GROUP BY ph.id, ph.display_name, ph.specialty
       ORDER BY assignedBookings DESC
       LIMIT 6`
    ),
    query(
      `SELECT b.id, b.order_code, b.contact_name, b.total_amount, b.currency,
              b.payment_status, b.workflow_status, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
              p.name AS package_name
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       ORDER BY b.created_at DESC
       LIMIT 6`
    ),
    query(
      `SELECT u.id, u.email, u.is_email_verified, u.status, u.created_at, pr.full_name
       FROM users u
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE u.role = 'customer'
       ORDER BY u.created_at DESC
       LIMIT 6`
    ),
    query(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.created_at,
              u.email AS actor_email, pr.full_name AS actor_name
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       LEFT JOIN profiles pr ON pr.user_id = al.actor_user_id
       ORDER BY al.created_at DESC
       LIMIT 8`
    ),
  ]);

  const statusMap = bookingAggRows.reduce((acc, row) => {
    acc[row.workflow_status] = {
      count: Number(row.count),
      balanceSum: Number(row.balanceSum),
    };
    return acc;
  }, {});

  const totalBookings = bookingAggRows.reduce((s, r) => s + Number(r.count), 0);
  const outstandingBalances = bookingAggRows
    .filter((r) => r.workflow_status !== 'cancelled')
    .reduce((s, r) => s + Number(r.balanceSum), 0);

  return {
    kpis: {
      totalCustomers: Number(userCounts?.totalCustomers || 0),
      totalPhotographers: Number(photographerCounts?.totalPhotographers || 0),
      totalBookings,
      pendingBookings: statusMap.pending_payment?.count || 0,
      confirmedBookings:
        (statusMap.confirmed?.count || 0) +
        (statusMap.photographer_assigned?.count || 0) +
        (statusMap.editing?.count || 0),
      completedBookings:
        (statusMap.event_completed?.count || 0) +
        (statusMap.gallery_delivered?.count || 0),
      cancelledBookings: statusMap.cancelled?.count || 0,
      verifiedRevenue: Number(revenueAgg?.verifiedRevenue || 0),
      pendingPaymentAmount: Number(revenueAgg?.pendingPaymentAmount || 0),
      outstandingBalances,
      deliveredGalleries: Number(galleryAgg?.deliveredGalleries || 0),
      pendingGalleries: Number(galleryAgg?.pendingGalleries || 0),
    },
    charts: {
      monthlyRevenue: monthlyRevenueRows.map((r) => ({
        month: r.month,
        revenue: Number(r.revenue),
        txCount: Number(r.txCount),
      })),
      bookingTrends: monthlyBookingRows.map((r) => ({
        month: r.month,
        bookingsCount: Number(r.bookingsCount),
      })),
      statusDistribution: bookingAggRows.map((r) => ({
        status: r.workflow_status,
        count: Number(r.count),
      })),
    },
    popularPackages: popularPackagesRows.map((p) => ({
      ...p,
      base_price: Number(p.base_price),
      bookingCount: Number(p.bookingCount),
      bookedValue: Number(p.bookedValue),
    })),
    photographerPerformance: photographerPerfRows.map((p) => ({
      ...p,
      assignedBookings: Number(p.assignedBookings),
      completedBookings: Number(p.completedBookings),
      galleriesCount: Number(p.galleriesCount),
    })),
    recentBookings: recentBookings.map((b) => ({
      ...b,
      total_amount: Number(b.total_amount),
    })),
    recentCustomers: recentCustomers.map((c) => ({
      ...c,
      is_email_verified: Boolean(c.is_email_verified),
    })),
    recentActivities,
  };
}
