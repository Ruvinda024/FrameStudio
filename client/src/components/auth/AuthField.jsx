import React, { useState } from 'react';
import { motion } from 'framer-motion';

/* Bootstrap floating-label field with a leading icon, gold focus underline,
   animated "valid" tick and (for passwords) a show/hide toggle. */
export default function AuthField({ id, label, icon, type = 'text', value, onChange, valid = false, ...rest }) {
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  return (
    <div className="fs-af">
      <i className={`bi ${icon} fs-af-icon`} aria-hidden="true" />
      <div className="form-floating">
        <input id={id} type={isPw && show ? 'text' : type} className="form-control fs-af-input" placeholder={label} value={value} onChange={onChange} {...rest} />
        <label htmlFor={id}>{label}</label>
      </div>
      {isPw ? (
        <button type="button" className="fs-af-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          <i className={`bi ${show ? 'bi-eye-slash' : 'bi-eye'}`} />
        </button>
      ) : (
        valid && <motion.i className="bi bi-check-circle-fill fs-af-ok" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} aria-hidden="true" />
      )}
      <span className="fs-af-bar" aria-hidden="true" />
    </div>
  );
}
