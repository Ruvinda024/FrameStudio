import React from 'react';
import { motion } from 'framer-motion';
import SectionHeader from '../common/SectionHeader';

const STEPS = [
  {
    num: '01',
    title: 'Collection & Date Lock',
    description:
      'Choose your photography or cinema collection, customize add-ons, verify crew availability, and reserve your date securely with a 30% deposit.',
  },
  {
    num: '02',
    title: 'Creative Direction',
    description:
      'Your assigned lead photographer collaborates on timelines, lighting scouts, moodboards, and architectural shot lists ahead of your event.',
  },
  {
    num: '03',
    title: 'Production & Color',
    description:
      'Unhurried coverage on cinema & medium-format systems followed by bespoke filmic color grading and a 48-hour editorial sneak peek.',
  },
  {
    num: '04',
    title: 'Private Vault Delivery',
    description:
      'Receive your high-resolution stills and 4K master films inside a PIN-protected private client vault with instant archival downloads.',
  },
];

export default function ProcessTimeline() {
  return (
    <section id="process" className="fs-section fs-surface-charcoal">
      <div className="container">
        <div className="mb-5">
          <SectionHeader
            dark
            eyebrow="The Experience"
            title="From First Inquiry to Heirloom Vault"
            subtitle="A structured, transparent workflow engineered for effortless peace of mind."
          />
        </div>

        <div className="row g-4">
          {STEPS.map((step, idx) => (
            <div className="col-md-6 col-xl-3" key={step.num}>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                className="fs-process-step h-100"
              >
                <div className="fs-process-num mb-3">{step.num}</div>
                <h3 className="h4 text-light mb-3">{step.title}</h3>
                <p className="small fs-text-muted-light mb-0">{step.description}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
