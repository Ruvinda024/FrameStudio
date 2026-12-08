import React from 'react';

export default function Marquee({ items = [], speed = 40, reverse = false, className = '' }) {
  const renderTrack = (hidden) => (
    <ul className="fs-marquee-track" aria-hidden={hidden || undefined}>
      {items.map((text, idx) => (
        <li key={`${text}-${idx}`}>
          <span>{text}</span>
          <i className="bi bi-asterisk" />
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={`fs-marquee ${reverse ? 'is-reverse' : ''} ${className}`.trim()}
      style={{ '--fs-marquee-speed': `${speed}s` }}
    >
      {renderTrack(false)}
      {renderTrack(true)}
    </div>
  );
}
