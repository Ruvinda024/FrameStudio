import React, { useState } from 'react';
import { checkAvailability } from '../../services/api';
import GoldButton from '../common/GoldButton';

export default function AvailabilityWidget({ onDateSelectedForInquiry }) {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [date, setDate] = useState(tomorrow);
  const [timePeriod, setTimePeriod] = useState('full_day');
  const [serviceType, setServiceType] = useState('all');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function handleCheck(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await checkAvailability({ date, timePeriod, serviceType });
      setResult(response.data);
    } catch (err) {
      setError(err.message || 'Could not verify studio availability.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="availability" className="fs-section fs-surface-obsidian pt-0">
      <div className="container">
        <div className="fs-availability-panel">
          <div className="row align-items-center g-4 mb-4">
            <div className="col-lg-7">
              <span className="fs-eyebrow mb-2">Live Studio Calendar</span>
              <h2 className="h2 text-light mb-2">Check Crew Availability for Your Date</h2>
              <p className="fs-text-muted-light mb-0">
                Query our real-time production schedule to confirm lead photographers and cinema directors for your celebration or campaign.
              </p>
            </div>
          </div>

          <form onSubmit={handleCheck} className="row g-3 align-items-end">
            <div className="col-md-3">
              <label htmlFor="availDate" className="fs-label">Event Date</label>
              <input
                id="availDate"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                className="fs-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="col-md-3">
              <label htmlFor="availPeriod" className="fs-label">Coverage Window</label>
              <select
                id="availPeriod"
                className="fs-select"
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value)}
              >
                <option value="full_day">Full Day Production</option>
                <option value="morning">Morning Session</option>
                <option value="afternoon">Afternoon Golden Hour</option>
                <option value="evening">Evening Reception</option>
              </select>
            </div>

            <div className="col-md-3">
              <label htmlFor="availService" className="fs-label">Discipline</label>
              <select
                id="availService"
                className="fs-select"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
              >
                <option value="all">Photo &amp; Cinema</option>
                <option value="photography">Still Photography</option>
                <option value="videography">4K Cinema Film</option>
              </select>
            </div>

            <div className="col-md-3 d-grid">
              <GoldButton type="submit" variant="gold" disabled={loading}>
                {loading ? 'Checking...' : 'Verify Date'}
              </GoldButton>
            </div>
          </form>

          {error && (
            <div className="alert alert-danger mt-4 mb-0" role="alert">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-4 pt-4 border-top border-secondary-subtle">
              {result.isAvailable ? (
                <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2 text-success fw-semibold mb-1">
                      <i className="bi bi-check-circle-fill" />
                      <span>
                        {result.availableCrewCount} of {result.totalMatchingCrew} Studio Artists Available on {result.date}
                      </span>
                    </div>
                    <div className="small text-secondary">
                      Available leads: {result.availableCrew.map((c) => c.display_name).join(' · ')}
                    </div>
                  </div>
                  <GoldButton
                    variant="outline-gold"
                    size="sm"
                    onClick={() => onDateSelectedForInquiry?.(result.date, serviceType)}
                  >
                    Hold {result.date} via Concierge
                  </GoldButton>
                </div>
              ) : (
                <div className="d-flex align-items-center gap-2 text-warning">
                  <i className="bi bi-exclamation-triangle-fill" />
                  <span>
                    {result.reason || `All matching crews are currently committed on ${result.date}. Please inquire for waitlist or alternate dates.`}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
