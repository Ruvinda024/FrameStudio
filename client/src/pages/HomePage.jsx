import React, { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroSection from '../components/home/HeroSection';
import ServicesShowcase from '../components/home/ServicesShowcase';
import ShowreelMarquee from '../components/home/ShowreelMarquee';
import WhyChooseUs from '../components/home/WhyChooseUs';
import PortfolioMasonry from '../components/home/PortfolioMasonry';
import PackagesSection from '../components/home/PackagesSection';
import PackagePreviewModal from '../components/home/PackagePreviewModal';
import AvailabilityWidget from '../components/home/AvailabilityWidget';
import PhotographersCarousel from '../components/home/PhotographersCarousel';
import TestimonialsCarousel from '../components/home/TestimonialsCarousel';
import ProcessTimeline from '../components/home/ProcessTimeline';
import InquirySection from '../components/home/InquirySection';
import { fetchHomeBundle } from '../services/api';

export default function HomePage() {
  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  const [packageFilter, setPackageFilter] = useState('all');
  const [activePackageSlug, setActivePackageSlug] = useState(null);
  const [inquiryPrefill, setInquiryPrefill] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const response = await fetchHomeBundle();
      setHomeData(response.data);
    } catch (err) {
      setApiError(
        err.message ||
          'Unable to load studio catalog from the backend API. Ensure MySQL and the Express server are running.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scrollToInquiry = (prefillData = null) => {
    if (prefillData) setInquiryPrefill(prefillData);
    const el = document.getElementById('inquiry');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar onBookInquiry={() => scrollToInquiry()} />

      <main className="flex-grow-1">
        <HeroSection settings={homeData?.settings} />
        <ShowreelMarquee />

        {apiError && (
          <div className="container py-4">
            <div className="alert alert-warning d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-0">
              <div>
                <strong>Database Connection Required:</strong> {apiError}
              </div>
              <button type="button" className="btn btn-dark btn-sm" onClick={loadData}>
                Retry API Connection
              </button>
            </div>
          </div>
        )}

        {loading && !homeData ? (
          <div className="fs-section fs-surface-obsidian text-center">
            <div className="container py-5">
              <div className="spinner-border text-warning mb-3" role="status" />
              <p className="text-secondary mb-0">Loading FrameStudio collections from MySQL...</p>
            </div>
          </div>
        ) : (
          <>
            <ServicesShowcase
              onSelectServiceFilter={(serviceKey) => setPackageFilter(serviceKey)}
            />

            <WhyChooseUs />

            <PortfolioMasonry
              initialCategories={homeData?.portfolio?.categories || []}
              initialItems={homeData?.portfolio?.items || []}
            />

            <PackagesSection
              packages={homeData?.packages || []}
              activeFilter={packageFilter}
              onFilterChange={setPackageFilter}
              onInspectPackage={(slug) => setActivePackageSlug(slug)}
              onReservePackage={(pkg) =>
                scrollToInquiry({
                  serviceInterest: pkg.name,
                  subject: `Date Inquiry: ${pkg.name}`,
                  message: `I would like to check crew availability and reserve the ${pkg.name} collection.`,
                })
              }
            />

            <AvailabilityWidget
              onDateSelectedForInquiry={(date, serviceType) =>
                scrollToInquiry({
                  preferredDate: date,
                  subject: `Hold Request for ${date}`,
                  message: `Verified date availability on ${date} (${serviceType}). Please share next steps to lock this booking.`,
                })
              }
            />

            <PhotographersCarousel photographers={homeData?.photographers || []} />

            <TestimonialsCarousel reviews={homeData?.reviews || []} />

            <ProcessTimeline />

            <InquirySection prefill={inquiryPrefill} settings={homeData?.settings} />
          </>
        )}
      </main>

      <Footer settings={homeData?.settings} />

      <PackagePreviewModal
        slug={activePackageSlug}
        onClose={() => setActivePackageSlug(null)}
        onProceedToInquiry={(pkg, addOnNames) =>
          scrollToInquiry({
            serviceInterest: pkg.name,
            subject: `Reservation Request: ${pkg.name}`,
            message:
              addOnNames.length > 0
                ? `Interested in ${pkg.name} with enhancements: ${addOnNames.join(', ')}.`
                : `Interested in reserving ${pkg.name}.`,
          })
        }
      />
    </div>
  );
}
