import React, { useEffect, useState } from 'react';
import Navbar from './Navbar';
import Footer from './Footer';
import { fetchPublicSettings } from '../../services/api';

export default function PublicLayout({ children, settings: externalSettings = null, onBookInquiry }) {
  const [settings, setSettings] = useState(externalSettings || {});

  useEffect(() => {
    if (externalSettings) {
      setSettings(externalSettings);
      return;
    }

    let active = true;
    fetchPublicSettings()
      .then((res) => {
        if (active && res.data) setSettings(res.data);
      })
      .catch(() => {
        // Fallback gracefully to default studio metadata in Footer
      });

    return () => {
      active = false;
    };
  }, [externalSettings]);

  const renderedChildren =
    typeof children === 'function' ? children({ settings }) : children;

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar onBookInquiry={onBookInquiry} />
      <main className="flex-grow-1">{renderedChildren}</main>
      <Footer settings={settings} />
    </div>
  );
}
