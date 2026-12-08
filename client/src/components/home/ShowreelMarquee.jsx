import React from 'react';
import Marquee from '../common/Marquee';

const ITEMS = [
  'Heritage Weddings',
  'Editorial Fashion',
  'Anamorphic 4K Films',
  'Aerial Cinematography',
  'Luxury Portraits',
  'Brand Stories',
  'Destination Shoots',
  'Private Client Vault',
];

export default function ShowreelMarquee() {
  return (
    <section className="fs-marquee-band" aria-label="Studio disciplines">
      <Marquee items={ITEMS} speed={46} />
    </section>
  );
}
