import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, DollarSign, Heart, Mail, MessageSquare, Star } from 'lucide-react';

export function SaaSSections() {
  const [annual, setAnnual] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const plans = [
    {
      id: 'community',
      name: 'Community Starter',
      price: 0,
      period: 'month',
      popular: false,
      features: [
        'Up to 3 active tokens',
        'Basic queue access',
        'Email notifications',
        'Standard priority',
      ],
    },
    {
      id: 'civic',
      name: 'Civic & Clinic Pro',
      price: 79,
      period: 'month',
      popular: true,
      features: [
        'Unlimited active tokens',
        'Priority counter routing',
        'Custom branding',
        'Advanced analytics',
        'SMS alert integration',
      ],
    },
    {
      id: 'metro',
      name: 'Metro Network',
      price: 249,
      period: 'month',
      popular: false,
      features: [
        'Everything in Civic & Clinic Pro',
        'Multi-location management',
        'Custom integrations',
        'Dedicated support',
        'API access',
      ],
    },
  ];

  const reviews = [
    {
      name: 'Dr. Sarah Chen',
      role: 'Chief Medical Officer',
      org: 'City Care General Hospital',
      rating: 5,
      quote:
        'QueueLess cut our outpatient wait times by 60% in the first month. Patients actually prefer arriving early now.',
      initials: 'SC',
    },
    {
      name: 'Rajesh Kumar',
      role: 'Operations Director',
      org: 'Metro Civic Centre',
      rating: 5,
      quote:
        'The smart counter routing alone saved us 40% of daily staff hours. Senior priority is seamless and fair.',
      initials: 'RK',
    },
    {
      name: 'Maria Gonzalez',
      role: 'Branch Manager',
      org: 'Apex Downtown Bank',
      rating: 4,
      quote:
        'Our teller throughput improved 35% and customers love the QR pass. The arcade game is a nice touch while waiting.',
      initials: 'MG',
    },
  ];

  const faqs = [
    {
      q: 'How does the live queue work?',
      a: 'Visitors check in via the app or kiosk and receive a QR token. The token syncs with PostgreSQL via Supabase Realtime, updating position, wait time, and counter assignment live.',
    },
    {
      q: 'Can I snooze my turn?',
      a: 'Yes — you can add a +10 minute buffer or yield your spot without losing place. The system re-positions you while preserving your original queue sequence.',
    },
    {
      q: 'What priority tiers are supported?',
      a: 'Standard, Senior Citizen (60+), and Emergency. Senior and emergency passes auto-tier ahead of standard tokens automatically.',
    },
    {
      q: 'Is my data secure?',
      a: 'All queue data lives in PostgreSQL with Row Level Security policies. QR tokens are cryptographically verified at the counter.',
    },
    {
      q: 'Do I need to install an app?',
      a: 'No — QueueLess is a progressive web app. Visitors access it through their browser with no download required.',
    },
    {
      q: 'Can I use it for multiple locations?',
      a: 'Yes — the Metro Network plan supports multi-location management with a unified admin dashboard.',
    },
  ];

  return (
    <>
      {/* SUBSCRIPTION & PRICING */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
              <DollarSign className="h-3.5 w-3.5" /> Pricing
            </span>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
              Subscription Plans
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#101426]/68">
              Choose monthly or annual billing. Save 20% with annual plans.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                !annual
                  ? 'border-[#7857FF] bg-[#E9E5FF] text-[#7857FF]'
                  : 'border-[#101426]/10 bg-white text-[#101426]/65'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                annual
                  ? 'border-[#7857FF] bg-[#E9E5FF] text-[#7857FF]'
                  : 'border-[#101426]/10 bg-white text-[#101426]/65'
              }`}
            >
              Annual (Save 20%)
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const displayPrice = annual
              ? Math.round(plan.price * 12 * 0.8)
              : plan.price;
            const displayPeriod = annual ? 'year' : 'month';
            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className={`rounded-3xl border p-6 shadow-card transition hover:-translate-y-1 ${
                  plan.popular
                    ? 'border-[#7857FF]/40 bg-[#E9E5FF]/45 ring-2 ring-[#7857FF]/15'
                    : 'border-[#101426]/8 bg-white'
                }`}
              >
                {plan.popular && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7857FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                    Most Popular
                  </span>
                )}
                <h3 className="mt-3 font-display text-xl font-bold text-[#101426]">
                  {plan.name}
                </h3>
                <p className="mt-1 text-lg text-[#101426]/80">
                  ${displayPrice} / {displayPeriod}
                </p>
                <ul className="mt-4 space-y-2 text-sm text-[#101426]/70">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#22C58B]" />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams({
                      plan: plan.id,
                      cycle: annual ? 'annual' : 'monthly',
                    });
                    window.location.href = `/get-token?${params.toString()}`;
                  }}
                  className={`mt-5 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    plan.popular
                      ? 'bg-[#7857FF] text-white hover:bg-[#6542F5]'
                      : 'border border-[#101426]/12 bg-white text-[#101426] hover:border-[#7857FF]/40'
                  }`}
                >
                  {plan.id === 'community'
                    ? 'Start Free'
                    : plan.id === 'civic'
                      ? 'Start Trial'
                      : 'Contact Sales'}
                </button>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* REVIEWS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
            <Heart className="h-3.5 w-3.5" /> Customer Reviews
          </span>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
            Loved by Clinics, Banks & Civic Centres
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((r, index) => (
            <motion.div
              key={r.name}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.08 }}
              className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7857FF]/15 text-[#7857FF] font-display font-bold">
                  {r.initials}
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-[#101426]">{r.name}</p>
                  <p className="text-xs text-[#101426]/55">{r.role} • {r.org}</p>
                </div>
              </div>
              <div className="flex gap-0.5 mb-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < r.rating ? 'text-[#FFB84D] fill-[#FFB84D]' : 'text-[#101426]/20'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-[#101426]/70 italic">"{r.quote}"</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
            <MessageSquare className="h-3.5 w-3.5" /> FAQ
          </span>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
            Frequently Asked Questions
          </h2>
        </div>
        <div className="space-y-2">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="rounded-2xl border border-[#101426]/8 bg-white shadow-card overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === index ? null : index)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
                aria-expanded={openFaq === index}
                aria-controls={`faq-${index}`}
              >
                <span className="font-display text-sm font-bold text-[#101426]">
                  {faq.q}
                </span>
                <span className="text-[#7857FF]">
                  {openFaq === index ? '−' : '+'}
                </span>
              </button>
              {openFaq === index && (
                <div id={`faq-${index}`} className="px-5 pb-4 text-sm text-[#101426]/70">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* CONTACT & PILOT HUB */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
              <Mail className="h-3.5 w-3.5" /> Contact & Pilot
            </span>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
              Start a Pilot Program
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#101426]/68">
              Tell us about your location and we will set up a custom pilot with real-time queue intelligence.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { city: 'San Francisco', venues: '4 clinics, 2 banks' },
                { city: 'New York', venues: '6 civic centres' },
                { city: 'Chicago', venues: '3 hospitals, 1 office' },
                { city: 'Los Angeles', venues: '5 service desks' },
              ].map((hub) => (
                <div
                  key={hub.city}
                  className="rounded-2xl border border-[#101426]/8 bg-white p-4 shadow-card"
                >
                  <p className="font-display text-sm font-bold text-[#101426]">
                    {hub.city}
                  </p>
                  <p className="mt-0.5 text-xs text-[#101426]/55">{hub.venues}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
            <form className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                    Name
                  </label>
                  <input
                    type="text"
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                    Email
                  </label>
                  <input
                    type="email"
                    placeholder="you@org.com"
                    className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                  Organization / Topic
                </label>
                <input
                  type="text"
                  placeholder="Hospital, bank, civic centre..."
                  className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                  Plan Interest
                </label>
                <select className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white">
                  <option>Community Starter (Free)</option>
                  <option>Civic & Clinic Pro ($79/mo)</option>
                  <option>Metro Network ($249/mo)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                  Message
                </label>
                <textarea
                  rows={4}
                  placeholder="Tell us about your use case..."
                  className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#7857FF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#6542F5]"
              >
                Send Pilot Request
              </button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}