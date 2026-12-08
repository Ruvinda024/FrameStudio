import {
  generateAnalyticsPdfBuffer,
  generateBookingsCsvReport,
  getAdminAnalytics,
} from '../services/analytics.service.js';

export async function fetchAdminAnalytics(req, res, next) {
  try {
    const data = await getAdminAnalytics({
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function exportAnalyticsCsv(req, res, next) {
  try {
    const csv = await generateBookingsCsvReport({
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="FrameStudio-Bookings-Report.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
}

export async function exportAnalyticsPdf(req, res, next) {
  try {
    const buf = await generateAnalyticsPdfBuffer({
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="FrameStudio-Analytics-Report.pdf"');
    res.send(buf);
  } catch (error) {
    next(error);
  }
}
