import { query } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Authoritative server-side price, coupon, tax, deposit, and balance calculator.
 * Never trusts any price submitted by the client.
 */
export async function calculateBookingQuote({
  packageId = null,
  packageSlug = null,
  addOns = [],
  couponCode = null,
} = {}, conn = null) {
  const exec = conn ? (sql, params) => conn.execute(sql, params).then(([r]) => r) : query;

  if (!packageId && !packageSlug) {
    throw new ApiError(422, 'Please select a photography or videography package.');
  }

  const pkgRows = await exec(
    `SELECT id, slug, name, service_type, category, base_price, currency, deposit_percentage, duration_hours
     FROM packages
     WHERE ${packageId ? 'id = ?' : 'slug = ?'} AND is_active = TRUE
     LIMIT 1`,
    [packageId || packageSlug]
  );

  if (pkgRows.length === 0) {
    throw new ApiError(404, 'Selected package was not found or is inactive.');
  }

  const pkg = pkgRows[0];
  const packageSubtotal = roundMoney(pkg.base_price);

  // Normalize requested add-ons by id -> quantity
  const requestedMap = new Map();
  for (const item of Array.isArray(addOns) ? addOns : []) {
    const id = Number(item?.id || item?.addOnId);
    const qty = Number(item?.quantity ?? 1);
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(qty) || qty <= 0) continue;
    requestedMap.set(id, (requestedMap.get(id) || 0) + qty);
  }

  const resolvedAddOns = [];
  let addonsSubtotal = 0;

  if (requestedMap.size > 0) {
    const ids = Array.from(requestedMap.keys());
    const placeholders = ids.map(() => '?').join(', ');
    const dbAddOns = await exec(
      `SELECT id, slug, name, service_scope, price, currency, is_quantity_allowed, max_quantity
       FROM add_ons
       WHERE id IN (${placeholders}) AND is_active = TRUE`,
      ids
    );

    const byId = new Map(dbAddOns.map((a) => [Number(a.id), a]));

    for (const [id, rawQty] of requestedMap.entries()) {
      const addOn = byId.get(id);
      if (!addOn) {
        throw new ApiError(422, `Add-on #${id} is unavailable or inactive.`);
      }

      const maxQty = addOn.is_quantity_allowed ? Number(addOn.max_quantity || 1) : 1;
      const quantity = Math.min(Math.max(1, rawQty), maxQty);
      const unitPrice = roundMoney(addOn.price);
      const lineTotal = roundMoney(unitPrice * quantity);

      addonsSubtotal = roundMoney(addonsSubtotal + lineTotal);
      resolvedAddOns.push({
        id: addOn.id,
        slug: addOn.slug,
        name: addOn.name,
        unitPrice,
        quantity,
        lineTotal,
      });
    }
  }

  const preDiscountSubtotal = roundMoney(packageSubtotal + addonsSubtotal);

  // Validate coupon if provided
  let appliedCoupon = null;
  let discountAmount = 0;

  if (couponCode && String(couponCode).trim()) {
    const normalizedCode = String(couponCode).trim().toUpperCase();
    const couponRows = await exec(
      `SELECT id, code, description, discount_type, discount_value, min_order_amount,
              max_discount_amount, usage_limit, used_count, starts_at, expires_at, is_active
       FROM coupons
       WHERE code = ?
       LIMIT 1`,
      [normalizedCode]
    );

    if (couponRows.length === 0 || !couponRows[0].is_active) {
      throw new ApiError(422, `Coupon code "${normalizedCode}" is invalid or inactive.`);
    }

    const c = couponRows[0];
    const now = new Date();
    if (c.starts_at && new Date(c.starts_at) > now) {
      throw new ApiError(422, `Coupon "${normalizedCode}" is not active yet.`);
    }
    if (c.expires_at && new Date(c.expires_at) < now) {
      throw new ApiError(422, `Coupon "${normalizedCode}" has expired.`);
    }
    if (c.usage_limit !== null && Number(c.used_count) >= Number(c.usage_limit)) {
      throw new ApiError(422, `Coupon "${normalizedCode}" has reached its usage limit.`);
    }
    if (preDiscountSubtotal < Number(c.min_order_amount || 0)) {
      throw new ApiError(
        422,
        `Coupon "${normalizedCode}" requires a minimum order of ${pkg.currency} ${Number(c.min_order_amount).toLocaleString()}.`
      );
    }

    if (c.discount_type === 'percentage') {
      discountAmount = roundMoney((preDiscountSubtotal * Number(c.discount_value)) / 100);
      if (c.max_discount_amount !== null) {
        discountAmount = Math.min(discountAmount, roundMoney(c.max_discount_amount));
      }
    } else {
      discountAmount = roundMoney(c.discount_value);
    }

    discountAmount = Math.min(discountAmount, preDiscountSubtotal);
    appliedCoupon = {
      id: c.id,
      code: c.code,
      description: c.description,
      discountType: c.discount_type,
      discountValue: Number(c.discount_value),
    };
  }

  // Configurable tax rate from settings table
  const taxRows = await exec(
    `SELECT setting_value FROM settings WHERE setting_key = 'tax_rate_percent' LIMIT 1`,
    []
  );
  const taxRatePercent = taxRows.length > 0 ? Math.max(0, Number(taxRows[0].setting_value) || 0) : 0;

  const taxableBase = roundMoney(preDiscountSubtotal - discountAmount);
  const taxAmount = roundMoney((taxableBase * taxRatePercent) / 100);
  const totalAmount = roundMoney(taxableBase + taxAmount);

  const depositPercentage = Number(pkg.deposit_percentage || 30);
  const depositAmountDue = roundMoney((totalAmount * depositPercentage) / 100);
  const balanceDue = roundMoney(totalAmount - depositAmountDue);

  return {
    package: {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      serviceType: pkg.service_type,
      category: pkg.category,
      durationHours: Number(pkg.duration_hours),
      currency: pkg.currency,
      depositPercentage,
      basePrice: packageSubtotal,
    },
    addOns: resolvedAddOns,
    coupon: appliedCoupon,
    currency: pkg.currency,
    packageSubtotal,
    addonsSubtotal,
    subtotal: preDiscountSubtotal,
    discountAmount,
    taxRatePercent,
    taxAmount,
    totalAmount,
    depositPercentage,
    depositAmountDue,
    balanceDue,
  };
}
