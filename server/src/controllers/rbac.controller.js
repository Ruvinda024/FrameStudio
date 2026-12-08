import { query } from '../config/db.js';

export async function getCustomerPortalSummary(req, res, next) {
  try {
    const [inquiryStats] = await query(
      `SELECT COUNT(*) AS inquiryCount FROM contact_messages WHERE email = ?`,
      [req.user.email]
    );
    res.json({
      success: true,
      data: {
        role: req.user.role,
        accessLevel: 'CUSTOMER',
        inquiryCount: Number(inquiryStats?.inquiryCount || 0),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getPhotographerPortalSummary(req, res, next) {
  try {
    const upcomingBlocks = await query(
      `SELECT COUNT(*) AS scheduledSlots FROM availability WHERE date_slot >= CURDATE()`
    );
    res.json({
      success: true,
      data: {
        role: req.user.role,
        accessLevel: 'PHOTOGRAPHER',
        scheduledSlots: Number(upcomingBlocks[0]?.scheduledSlots || 0),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminOverview(req, res, next) {
  try {
    const [[usersRow], [packagesRow], [inquiriesRow], [reviewsRow]] = await Promise.all([
      query(`SELECT COUNT(*) AS count FROM users`),
      query(`SELECT COUNT(*) AS count FROM packages WHERE is_active = TRUE`),
      query(`SELECT COUNT(*) AS count FROM contact_messages`),
      query(`SELECT COUNT(*) AS count FROM reviews WHERE status = 'approved'`),
    ]);

    res.json({
      success: true,
      data: {
        role: req.user.role,
        accessLevel: 'ADMIN',
        metrics: {
          users: Number(usersRow.count),
          activePackages: Number(packagesRow.count),
          contactMessages: Number(inquiriesRow.count),
          approvedReviews: Number(reviewsRow.count),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
