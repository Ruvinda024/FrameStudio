import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAdminCouponApi,
  fetchAdminCouponsApi,
  updateAdminCouponApi,
} from '../../services/adminApi';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage',
    discountValue: '10',
    minOrderAmount: '50000',
    maxDiscountAmount: '',
    usageLimit: '100',
    expiresAt: '',
  });
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminCouponsApi();
      setCoupons(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const res = await createAdminCouponApi({
        ...form,
        expiresAt: form.expiresAt ? `${form.expiresAt} 23:59:59` : null,
      });
      setCoupons(res.data || []);
      setForm({ code: '', description: '', discountType: 'percentage', discountValue: '10', minOrderAmount: '50000', maxDiscountAmount: '', usageLimit: '100', expiresAt: '' });
      setFeedback('Coupon created.');
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const toggleActive = async (c) => {
    const res = await updateAdminCouponApi(c.id, { isActive: !c.is_active });
    setCoupons(res.data || []);
  };

  return (
    <AdminLayout title="Coupons & Promotional Codes" breadcrumbs={['Coupons']}>
      {feedback && <div className="alert alert-info small mb-4">{feedback}</div>}

      <form onSubmit={handleCreate} className="p-4 bg-white border border-secondary-subtle mb-4 row g-3 align-items-end mx-0">
        <div className="col-md-2">
          <label className="fs-label">Code *</label>
          <input className="fs-input py-2" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="LUXE20" required />
        </div>
        <div className="col-md-3">
          <label className="fs-label">Description</label>
          <input className="fs-input py-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="col-md-2">
          <label className="fs-label">Type</label>
          <select className="fs-select py-2" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
            <option value="percentage">Percentage %</option>
            <option value="fixed">Fixed LKR</option>
          </select>
        </div>
        <div className="col-md-1">
          <label className="fs-label">Value</label>
          <input type="number" className="fs-input py-2" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} required />
        </div>
        <div className="col-md-2">
          <label className="fs-label">Min Order</label>
          <input type="number" className="fs-input py-2" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} />
        </div>
        <div className="col-md-2 d-grid">
          <GoldButton type="submit" variant="dark" size="sm">+ Create Coupon</GoldButton>
        </div>
      </form>

      {loading && <LoadingState dark={false} message="Loading coupons..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="table-responsive bg-white border border-secondary-subtle">
          <table className="table table-hover align-middle mb-0">
            <thead className="small text-uppercase">
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Min Order</th>
                <th>Usage</th>
                <th>Status</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="fw-semibold">{c.code}</div>
                    <div className="small text-muted">{c.description}</div>
                  </td>
                  <td>{c.discount_type === 'percentage' ? `${c.discount_value}%` : `LKR ${c.discount_value.toLocaleString()}`}</td>
                  <td>LKR {c.min_order_amount.toLocaleString()}</td>
                  <td>{c.used_count} / {c.usage_limit ?? '∞'}</td>
                  <td>
                    <span className={`badge ${c.is_active ? 'bg-success' : 'bg-secondary'}`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="text-end">
                    <button className="btn btn-sm btn-outline-dark" onClick={() => toggleActive(c)}>
                      {c.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
