import React from 'react';
import { Link } from 'react-router-dom';
import BrandMark from '../common/BrandMark';

export default function Footer({ settings = {} }) {
  const studioEmail = settings.studio_email || 'concierge@framestudio.lk';
  const studioPhone = settings.studio_phone || '+94 11 284 9200';
  const studioAddress = settings.studio_address || '42 Ward Place, Cinnamon Gardens, Colombo 07';
  const currentYear = new Date().getFullYear();

  return (
    <footer className="fs-footer pt-5 pb-4">
      <div className="container pt-3">
        <div className="row g-5 pb-5">
          <div className="col-lg-4">
            <div className="mb-3">
              <Link to="/" className="text-decoration-none">
                <BrandMark light />
              </Link>
            </div>
            <p className="mb-4" style={{ maxWidth: '340px', fontSize: '0.92rem' }}>
              {settings.studio_tagline || 'Cinema & Still Photography Atelier'}. Crafting heirloom
              wedding collections, 4K cinema films, and commercial editorials in Sri Lanka and
              worldwide.
            </p>
            <div className="d-flex align-items-center gap-3">
              <a
                href={`mailto:${studioEmail}`}
                className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                style={{ width: 38, height: 38 }}
                aria-label="Email FrameStudio"
              >
                <i className="bi bi-envelope" />
              </a>
              <a
                href={`tel:${studioPhone.replace(/\s+/g, '')}`}
                className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                style={{ width: 38, height: 38 }}
                aria-label="Call FrameStudio"
              >
                <i className="bi bi-telephone" />
              </a>
              <Link
                to="/contact"
                className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                style={{ width: 38, height: 38 }}
                aria-label="Book Studio Consultation"
              >
                <i className="bi bi-calendar2-check" />
              </Link>
            </div>
          </div>

          <div className="col-6 col-md-4 col-lg-2">
            <h6 className="fs-footer-heading">Atelier</h6>
            <ul className="list-unstyled mb-0">
              <li><Link to="/" className="fs-footer-link">Home</Link></li>
              <li><Link to="/about" className="fs-footer-link">About Studio</Link></li>
              <li><Link to="/services/photography" className="fs-footer-link">Photography Services</Link></li>
              <li><Link to="/services/videography" className="fs-footer-link">Videography Services</Link></li>
              <li><Link to="/photographers" className="fs-footer-link">Photographers</Link></li>
            </ul>
          </div>

          <div className="col-6 col-md-4 col-lg-3">
            <h6 className="fs-footer-heading">Collections &amp; Client Portal</h6>
            <ul className="list-unstyled mb-0">
              <li><Link to="/portfolio" className="fs-footer-link">Portfolio Archive</Link></li>
              <li><Link to="/packages" className="fs-footer-link">Packages &amp; Pricing</Link></li>
              <li><Link to="/testimonials" className="fs-footer-link">Client Testimonials</Link></li>
              <li><Link to="/faq" className="fs-footer-link">Frequently Asked Questions</Link></li>
              <li><Link to="/contact" className="fs-footer-link">Contact Concierge</Link></li>
              <li><Link to="/login" className="fs-footer-link">Client Sign In</Link></li>
              <li><Link to="/register" className="fs-footer-link">Create Client Account</Link></li>
            </ul>
          </div>

          <div className="col-md-4 col-lg-3">
            <h6 className="fs-footer-heading">Policies &amp; Studio</h6>
            <ul className="list-unstyled mb-4">
              <li><Link to="/privacy-policy" className="fs-footer-link">Privacy Policy</Link></li>
              <li><Link to="/terms-and-conditions" className="fs-footer-link">Terms &amp; Conditions</Link></li>
              <li><Link to="/cancellation-refund-policy" className="fs-footer-link">Cancellation &amp; Refund Policy</Link></li>
            </ul>
            <ul className="list-unstyled mb-0 d-flex flex-column gap-2" style={{ fontSize: '0.88rem' }}>
              <li className="d-flex gap-2">
                <i className="bi bi-geo-alt fs-text-gold mt-1" />
                <span>{studioAddress}</span>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-telephone fs-text-gold mt-1" />
                <a href={`tel:${studioPhone.replace(/\s+/g, '')}`} className="fs-footer-link p-0">
                  {studioPhone}
                </a>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-envelope fs-text-gold mt-1" />
                <a href={`mailto:${studioEmail}`} className="fs-footer-link p-0">
                  {studioEmail}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="fs-hairline-top-dark pt-4 d-flex flex-column flex-md-row justify-content-between align-items-center gap-3 small">
          <span>&copy; {currentYear} {settings.studio_name || 'FrameStudio'}. All rights reserved.</span>
          <span className="text-secondary">
            Colombo · Galle · Destination Commissions Worldwide
          </span>
        </div>
      </div>
    </footer>
  );
}
