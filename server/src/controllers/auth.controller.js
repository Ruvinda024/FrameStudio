import {
  getAuthConfigStatus,
  loginWithGoogle,
  loginWithPassword,
  logoutSession,
  refreshSession,
  registerCustomer,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  verifyEmailToken,
} from '../services/auth.service.js';
import { COOKIE_NAMES, clearAuthCookies, issueCsrfCookie, setAuthCookies } from '../utils/tokens.js';

export function getCsrfToken(req, res) {
  const token = issueCsrfCookie(res, req.cookies?.[COOKIE_NAMES.csrf]);
  res.json({
    success: true,
    data: {
      csrfToken: token,
      ...getAuthConfigStatus(),
    },
  });
}

export async function register(req, res, next) {
  try {
    const result = await registerCustomer(req.body, req);
    setAuthCookies(res, result.accessToken, result.refreshToken, result.rememberMe);
    const csrfToken = issueCsrfCookie(res);

    res.status(201).json({
      success: true,
      message: result.emailDelivery.sent
        ? 'Account created. Please check your inbox to verify your email address.'
        : 'Account created. Verification email could not be delivered until SMTP is configured.',
      data: {
        user: result.user,
        csrfToken,
        emailDelivery: result.emailDelivery,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginWithPassword(req.body, req);
    setAuthCookies(res, result.accessToken, result.refreshToken, result.rememberMe);
    const csrfToken = issueCsrfCookie(res);

    res.json({
      success: true,
      message: 'Signed in successfully.',
      data: {
        user: result.user,
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function googleSignIn(req, res, next) {
  try {
    const result = await loginWithGoogle(req.body, req);
    setAuthCookies(res, result.accessToken, result.refreshToken, result.rememberMe);
    const csrfToken = issueCsrfCookie(res);

    res.json({
      success: true,
      message: 'Signed in with Google.',
      data: {
        user: result.user,
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAMES.refresh];
    const result = await refreshSession(token, req);
    setAuthCookies(res, result.accessToken, result.refreshToken, result.rememberMe);
    const csrfToken = issueCsrfCookie(res, req.cookies?.[COOKIE_NAMES.csrf]);

    res.json({
      success: true,
      data: {
        user: result.user,
        csrfToken,
      },
    });
  } catch (error) {
    clearAuthCookies(res);
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const refreshToken = req.cookies?.[COOKIE_NAMES.refresh];
    await logoutSession(refreshToken, req.user?.id || null, req);
    clearAuthCookies(res);
    res.json({
      success: true,
      message: 'You have been signed out securely.',
    });
  } catch (error) {
    next(error);
  }
}

export function getMe(req, res) {
  const csrfToken = issueCsrfCookie(res, req.cookies?.[COOKIE_NAMES.csrf]);
  res.json({
    success: true,
    data: {
      user: req.user,
      csrfToken,
    },
  });
}

export async function verifyEmail(req, res, next) {
  try {
    const token = req.body?.token || req.query?.token;
    const result = await verifyEmailToken(token, req);
    res.json({
      success: true,
      message: result.alreadyVerified
        ? 'Your email address is already verified.'
        : 'Your email address has been verified.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const result = await resendVerificationEmail(
      { userId: req.user?.id || null, email: req.body?.email || null },
      req
    );
    res.json({
      success: true,
      message: result.emailDelivery.sent
        ? 'A fresh verification link has been sent to your email address.'
        : `Verification link generated, but email could not be sent: ${result.emailDelivery.reason}`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const result = await requestPasswordReset(req.body.email, req);
    res.json({
      success: true,
      message: result.message,
      data: { smtpConfigured: result.smtpConfigured },
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await resetPasswordWithToken(req.body, req);
    clearAuthCookies(res);
    res.json({
      success: true,
      message: 'Your password has been updated. Please sign in with your new credentials.',
    });
  } catch (error) {
    next(error);
  }
}
