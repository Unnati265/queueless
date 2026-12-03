import { motion } from 'framer-motion';
import { Ticket, Calendar, ShieldAlert, Zap, ShieldCheck, Clock } from 'lucide-react';

const benefits = [
  {
    id: '1',
    title: 'Live Wait & Commute Sync',
    icon: Clock,
    color: 'bg-[#7857FF]/15 text-[#7857FF]',
    description: 'Factoring travel minutes into Leave-Now alerts so you can depart at the right time and reclaim your day.',
  },
  {
    id: '2',
    title: 'Instant Digital Ticket & Scannable QR Pass',
    icon: Ticket,
    color: 'bg-[#7857FF]/15 text-[#7857FF]',
    description: 'Cryptographic QR verification at the counter eliminates manual lookup errors and proves your place instantly.',
  },
  {
    id: '3',
    title: 'Flexible Turn Buffer / Snooze',
    icon: Calendar,
    color: 'bg-[#7857FF]/15 text-[#7857FF]',
    description: 'Yield spots without losing place — add a +10 minute buffer or snooze and stay notified when your turn approaches.',
  },
  {
    id: '4',
    title: 'Senior, Medical & Accessibility Priority Tags',
    icon: ShieldAlert,
    color: 'bg-[#FFB84D]/15 text-[#996000]',
    description: 'Urgent medical cases and senior citizens (60+) are automatically ranked ahead of standard queues for fairer service.',
  },
  {
    id: '5',
    title: 'Peak-Hour Crowd Forecasts',
    icon: Zap,
    color: 'bg-[#FFB84D]/15 text-[#996000]',
    description: 'Hourly bar charts predict the quietest windows, normal traffic, and peak rush so you can plan your visit.',
  },
  {
    id: '6',
    title: 'Multi-Role Staff, Admin & Live Board Sync',
    icon: ShieldCheck,
    color: 'bg-[#FFB84D]/15 text-[#996000]',
    description: 'Backed by Supabase — real-time counter depth, automatic smart routing, and live board updates for admin oversight.',
  },
];

const comparisonItems = [
  {
    label: 'Traditional Physical Waiting Rooms',
    bg: 'bg-[#FFF1F2] border border-[#FECDD3]',
    accent: 'bg-[#FF647C]',
    bullets: [
      'Fixed position in line',
      'No visibility on wait time',
      'Risk of losing your spot',
      'No priority tiers',
    ],
  },
  {
    label: 'QueueLess Smart Arrival',
    bg: 'bg-[#ECFDF5] border border-[#A7F3D0]',
    accent: 'bg-[#22C58B]',
    bullets: [
      'Atomic QR token in PostgreSQL',
      'Live wait estimates',
      'Snooze +10 min without losing place',
      'Senior & emergency priority auto-tier',
    ],
  },
];

export function BenefitsSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
          <Zap className="h-3.5 w-3.5" /> Key Benefits
        </span>
        <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
          Skip the Physical Line. Not Your Time.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#101426]/68">
          QueueLess transforms ordinary waiting rooms into intelligent, real-time queues — saving hours each year for every visitor.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {benefits.map((b, index) => {
          const Icon = b.icon;
          return (
            <motion.div
              key={b.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.08 }}
              className="rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card transition hover:-translate-y-1 hover:border-[#7857FF]/40"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${b.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-sm font-bold text-[#101426]">{b.title}</h3>
              </div>
              <p className="text-xs text-[#101426]/60 line-clamp-3">
                {b.description}
              </p>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-bold text-[#101426]">
            Physical Line vs. QueueLess Smart Arrival
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {comparisonItems.map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className={`rounded-2xl px-5 py-4 ${item.bg}`}
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#101426]/60">{item.label}</p>
                <ul className="mt-3 space-y-2 text-sm text-[#101426]/70">
                  {item.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 mt-0.5 ${item.accent}`} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-3 pt-3 border-t border-[#101426]/8">
                <p className="text-xs font-medium text-[#101426]/60">QueueLess Advantage</p>
                <p className="mt-1 font-semibold text-[#101426]">Smart, real-time, priority-backed</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}