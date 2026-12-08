import React from 'react';
import { Link } from 'react-router-dom';

export default function GoldButton({
  children,
  variant = 'gold',
  size = 'md',
  to,
  href,
  onClick,
  type = 'button',
  className = '',
  disabled = false,
  ...rest
}) {
  const variantClass = {
    gold: 'fs-btn-gold',
    'outline-gold': 'fs-btn-outline-gold',
    dark: 'fs-btn-dark',
    'outline-dark': 'fs-btn-outline-dark',
  }[variant] || 'fs-btn-gold';

  const sizeClass = size === 'sm' ? 'fs-btn-sm' : '';
  const combined = `fs-btn ${variantClass} ${sizeClass} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={combined} {...rest}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} onClick={onClick} className={combined} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={combined}
      {...rest}
    >
      {children}
    </button>
  );
}
