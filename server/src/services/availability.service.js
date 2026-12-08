import { query } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

function getSpecialtyList(serviceType) {
  if (serviceType === 'photography') return ['photography', 'hybrid'];
  if (serviceType === 'videography') return ['videography', 'hybrid'];
  return ['photography', 'videography', 'hybrid'];
}

/**
 * Return day-by-day studio calendar availability for a given month.
 */
export async function getMonthlyCalendar({ year, month, serviceType = 'all', photographerId = null }) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const specialties = getSpecialtyList(serviceType);
  const specPlaceholders = specialties.map(() => '?').join(', ');

  const crewRows = await query(
    `SELECT id, display_name, specialty
     FROM photographers
     WHERE is_active = TRUE AND specialty IN (${specPlaceholders})
     ${photographerId ? 'AND id = ?' : ''}
     ORDER BY display_order ASC`,
    photographerId ? [...specialties, Number(photographerId)] : specialties
  );

  const availRows = await query(
    `SELECT DATE_FORMAT(date_slot, '%Y-%m-%d') AS date_key, photographer_id, time_period, status, reason
     FROM availability
     WHERE date_slot BETWEEN ? AND ?`,
    [startDate, endDate]
  );

  const bookingRows = await query(
    `SELECT DATE_FORMAT(event_date, '%Y-%m-%d') AS date_key, photographer_id, workflow_status
     FROM bookings
     WHERE event_date BETWEEN ? AND ?
       AND workflow_status <> 'cancelled'`,
    [startDate, endDate]
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const days = [];

  for (let d = 1; d <= lastDay; d += 1) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isPast = dateKey < todayStr;

    const dayAvail = availRows.filter((r) => r.date_key === dateKey);
    const dayBookings = bookingRows.filter((r) => r.date_key === dateKey);

    const studioBlocked = dayAvail.some(
      (r) => r.photographer_id === null && (r.status === 'blocked' || r.status === 'booked')
    );

    const confirmedPhotographerIds = new Set([
      ...dayAvail
        .filter((r) => r.photographer_id !== null && (r.status === 'booked' || r.status === 'blocked'))
        .map((r) => Number(r.photographer_id)),
      ...dayBookings
        .filter((b) => b.photographer_id !== null && b.workflow_status !== 'pending_payment')
        .map((b) => Number(b.photographer_id)),
    ]);

    const confirmedUnassignedCount = dayBookings.filter(
      (b) => b.photographer_id === null && b.workflow_status !== 'pending_payment'
    ).length;

    const pendingCount = dayBookings.filter((b) => b.workflow_status === 'pending_payment').length;

    const totalCrewCount = crewRows.length;
    const freeSpecificCrew = crewRows.filter((c) => !confirmedPhotographerIds.has(Number(c.id))).length;
    const availableCrewCount = studioBlocked ? 0 : Math.max(0, freeSpecificCrew - confirmedUnassignedCount);

    let status = 'available';
    let reason = null;

    if (isPast) {
      status = 'unavailable';
      reason = 'Past date';
    } else if (studioBlocked) {
      status = 'blocked';
      reason = dayAvail.find((r) => r.photographer_id === null)?.reason || 'Studio closed or reserved';
    } else if (totalCrewCount === 0 || availableCrewCount <= 0) {
      status = 'confirmed';
      reason = 'All matching studio crews are booked';
    } else if (pendingCount > 0) {
      status = 'pending';
      reason = `${pendingCount} pending booking(s); ${availableCrewCount} crew slot(s) still open`;
    }

    days.push({
      date: dateKey,
      day: d,
      status,
      availableCrewCount,
      totalCrewCount,
      pendingCount,
      reason,
    });
  }

  return {
    year,
    month,
    serviceType,
    days,
  };
}

/**
 * Validate availability on the server before booking creation and before payment initialization.
 */
export async function validateBookingAvailability(
  { eventDate, serviceType = 'all', photographerId = null, excludeBookingId = null },
  conn = null
) {
  const exec = conn ? (sql, params) => conn.execute(sql, params).then(([r]) => r) : query;

  const todayStr = new Date().toISOString().split('T')[0];
  if (eventDate < todayStr) {
    throw new ApiError(422, 'Event date must be today or a future date.');
  }

  const specialties = getSpecialtyList(serviceType);
  const specPlaceholders = specialties.map(() => '?').join(', ');

  const matchingCrew = await exec(
    `SELECT id, display_name, specialty
     FROM photographers
     WHERE is_active = TRUE AND specialty IN (${specPlaceholders})
     ORDER BY display_order ASC`,
    specialties
  );

  if (matchingCrew.length === 0) {
    throw new ApiError(422, 'No active photographers are configured for this service type.');
  }

  const availConflicts = await exec(
    `SELECT photographer_id, status, reason, booking_id
     FROM availability
     WHERE date_slot = ?
       AND status IN ('booked', 'blocked')
       ${excludeBookingId ? 'AND (booking_id IS NULL OR booking_id <> ?)' : ''}`,
    excludeBookingId ? [eventDate, excludeBookingId] : [eventDate]
  );

  const studioBlocked = availConflicts.find((c) => c.photographer_id === null);
  if (studioBlocked) {
    throw new ApiError(
      409,
      studioBlocked.reason || `Studio is unavailable on ${eventDate}. Please choose another date.`
    );
  }

  const confirmedBookings = await exec(
    `SELECT id, photographer_id, workflow_status
     FROM bookings
     WHERE event_date = ?
       AND workflow_status NOT IN ('cancelled', 'pending_payment')
       ${excludeBookingId ? 'AND id <> ?' : ''}`,
    excludeBookingId ? [eventDate, excludeBookingId] : [eventDate]
  );

  const blockedIds = new Set([
    ...availConflicts.filter((c) => c.photographer_id !== null).map((c) => Number(c.photographer_id)),
    ...confirmedBookings.filter((b) => b.photographer_id !== null).map((b) => Number(b.photographer_id)),
  ]);

  if (photographerId) {
    const targetId = Number(photographerId);
    const exists = matchingCrew.some((c) => Number(c.id) === targetId);
    if (!exists) {
      throw new ApiError(422, 'Selected photographer does not match this service discipline or is inactive.');
    }
    if (blockedIds.has(targetId)) {
      throw new ApiError(409, `The selected photographer is already booked on ${eventDate}.`);
    }
    return {
      isAvailable: true,
      availableCrewCount: 1,
    };
  }

  const freeCrew = matchingCrew.filter((c) => !blockedIds.has(Number(c.id)));
  const unassignedConfirmed = confirmedBookings.filter((b) => b.photographer_id === null).length;
  const remainingSlots = freeCrew.length - unassignedConfirmed;

  if (remainingSlots <= 0) {
    throw new ApiError(
      409,
      `All studio crews for this discipline are already confirmed on ${eventDate}. Please choose another date.`
    );
  }

  return {
    isAvailable: true,
    availableCrewCount: remainingSlots,
    availableCrew: freeCrew,
  };
}
