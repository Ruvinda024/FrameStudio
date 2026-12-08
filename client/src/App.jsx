import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ScrollToTop from './components/common/ScrollToTop';
import ScrollProgress from './components/common/ScrollProgress';
import Preloader from './components/common/Preloader';
import CursorGlow from './components/common/CursorGlow';
import { LoadingState } from './components/common/StateFeedback';

// Public Pages (lazy-loaded for fast initial paint & clean bundle splitting)
const HomePage = lazy(() => import('./pages/HomePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const PhotographyServicesPage = lazy(() => import('./pages/PhotographyServicesPage'));
const VideographyServicesPage = lazy(() => import('./pages/VideographyServicesPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const PackagesPage = lazy(() => import('./pages/PackagesPage'));
const PackageDetailPage = lazy(() => import('./pages/PackageDetailPage'));
const PhotographersPage = lazy(() => import('./pages/PhotographersPage'));
const TestimonialsPage = lazy(() => import('./pages/TestimonialsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsConditionsPage = lazy(() => import('./pages/TermsConditionsPage'));
const CancellationRefundPage = lazy(() => import('./pages/CancellationRefundPage'));

// Authentication Pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const GoogleLoginPage = lazy(() => import('./pages/auth/GoogleLoginPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/auth/ProfilePage'));

// Customer Booking & Gallery Pages
const BookPage = lazy(() => import('./pages/booking/BookPage'));
const CheckoutPage = lazy(() => import('./pages/booking/CheckoutPage'));
const PaymentReturnPage = lazy(() => import('./pages/booking/PaymentReturnPage'));
const CustomerDashboardPage = lazy(() => import('./pages/booking/CustomerDashboardPage'));
const MyGalleriesPage = lazy(() => import('./pages/galleries/MyGalleriesPage'));
const PrivateGalleryViewPage = lazy(() => import('./pages/galleries/PrivateGalleryViewPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const PhotographerDashboardPage = lazy(() => import('./pages/photographer/PhotographerDashboardPage'));

// Admin Studio Console Pages (Phase 4–6)
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage'));
const AdminGalleriesPage = lazy(() => import('./pages/admin/AdminGalleriesPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage'));
const AdminPhotographersPage = lazy(() => import('./pages/admin/AdminPhotographersPage'));
const AdminPackagesPage = lazy(() => import('./pages/admin/AdminPackagesPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminInquiriesPage = lazy(() => import('./pages/admin/AdminInquiriesPage'));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCouponsPage'));
const AdminAvailabilityPage = lazy(() => import('./pages/admin/AdminAvailabilityPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage'));
const AdminEmailsPage = lazy(() => import('./pages/admin/AdminEmailsPage'));
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminAuditLogsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));

const STAFF_ROLES = ['manager', 'admin', 'super_admin'];
const FULL_ADMIN_ROLES = ['admin', 'super_admin'];

function RouteSuspenseFallback() {
  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-black">
      <LoadingState message="Loading studio module..." />
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const transitionKey = location.pathname.startsWith('/admin') ? 'admin' : location.pathname;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={transitionKey}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
          <Routes location={location}>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services/photography" element={<PhotographyServicesPage />} />
            <Route path="/services/videography" element={<VideographyServicesPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/portfolio/:category" element={<PortfolioPage />} />
            <Route path="/packages" element={<PackagesPage />} />
            <Route path="/packages/:slug" element={<PackageDetailPage />} />
            <Route path="/photographers" element={<PhotographersPage />} />
            <Route path="/testimonials" element={<TestimonialsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-and-conditions" element={<TermsConditionsPage />} />
            <Route path="/cancellation-and-refund-policy" element={<CancellationRefundPage />} />

            {/* Authentication Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/auth/google" element={<GoogleLoginPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Customer Booking & PayHere Payment Routes */}
            <Route path="/book" element={<BookPage />} />
            <Route
              path="/checkout/:orderCode"
              element={
                <ProtectedRoute>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route path="/payment/return" element={<PaymentReturnPage />} />
            <Route path="/payment/cancel" element={<PaymentReturnPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Client Galleries, Notifications & Photographer Studio */}
            <Route
              path="/galleries"
              element={
                <ProtectedRoute>
                  <MyGalleriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/galleries/:slug"
              element={
                <ProtectedRoute>
                  <PrivateGalleryViewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/photographer"
              element={
                <ProtectedRoute allowedRoles={['photographer', 'manager', 'admin', 'super_admin']}>
                  <PhotographerDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Phase 6 Enterprise Admin Console */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/availability"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminAvailabilityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/galleries"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminGalleriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminCustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/photographers"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminPhotographersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/packages"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminPackagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminPaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/coupons"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminCouponsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={FULL_ADMIN_ROLES}>
                  <AdminAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reviews"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminReviewsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inquiries"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminInquiriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AdminNotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/emails"
              element={
                <ProtectedRoute allowedRoles={FULL_ADMIN_ROLES}>
                  <AdminEmailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={FULL_ADMIN_ROLES}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={FULL_ADMIN_ROLES}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <ScrollToTop />
            <ScrollProgress />
            <Preloader />
            <CursorGlow />
            <Suspense fallback={<RouteSuspenseFallback />}>
              <AnimatedRoutes />
            </Suspense>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
