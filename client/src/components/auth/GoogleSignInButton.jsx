import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function GoogleSignInButton({ onSuccess, onError, rememberMe = true, text = 'continue_with' }) {
  const { authConfig, googleLogin } = useAuth();
  const buttonRef = useRef(null);
  const [scriptError, setScriptError] = useState('');
  const [busy, setBusy] = useState(false);

  const clientId = authConfig.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const isConfigured =
    authConfig.googleOAuthConfigured &&
    clientId &&
    !String(clientId).startsWith('your_');

  useEffect(() => {
    if (!isConfigured || !buttonRef.current) return undefined;

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response?.credential) {
            onError?.('Google did not return a valid ID credential.');
            return;
          }
          setBusy(true);
          try {
            const result = await googleLogin(response.credential, rememberMe);
            onSuccess?.(result);
          } catch (err) {
            onError?.(err.message || 'Google Sign-In failed.');
          } finally {
            setBusy(false);
          }
        },
      });

      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text,
        shape: 'rectangular',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector('script[data-google-gsi="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', initGoogleButton);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', initGoogleButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.onload = initGoogleButton;
    script.onerror = () => {
      if (!cancelled) {
        setScriptError('Unable to load Google Identity Services script.');
      }
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [isConfigured, clientId, rememberMe, text, googleLogin, onSuccess, onError]);

  if (!isConfigured) {
    return (
      <div className="p-3 border border-secondary-subtle bg-light small text-muted">
        <div className="fw-semibold text-dark mb-1">
          <i className="bi bi-google me-2" />
          Google Sign-In Requires OAuth Configuration
        </div>
        Add your Google Cloud OAuth Client ID to <code>GOOGLE_CLIENT_ID</code> in{' '}
        <code>server/.env</code> and <code>VITE_GOOGLE_CLIENT_ID</code> in <code>client/.env</code>{' '}
        to enable live Google Identity Services.
      </div>
    );
  }

  return (
    <div>
      <div ref={buttonRef} className="d-flex justify-content-center" />
      {busy && (
        <div className="text-center small text-muted mt-2">
          Verifying Google credential with FrameStudio...
        </div>
      )}
      {scriptError && <div className="small text-danger mt-2">{scriptError}</div>}
    </div>
  );
}
