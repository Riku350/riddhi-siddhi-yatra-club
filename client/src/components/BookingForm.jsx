import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, Phone, ChevronRight, Clock, ArrowRight } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { StatusBadge } from './StatusBadge';
import { WhatsAppIcon } from './SocialIcons';

export function BookingForm({ initialServiceSlug = '', initialDate = '', initialPeople = 1, initialOption = '' }) {
  const { siteData } = useSiteData();
  const services = siteData?.services || [];
  const contact = siteData?.settings?.contact || {};
  const todayStr = new Date().toISOString().split('T')[0];

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [serviceSlug, setServiceSlug] = useState(initialServiceSlug || services[0]?.slug || 'river-rafting');
  const [subOption, setSubOption] = useState(initialOption || '');
  const [travelDate, setTravelDate] = useState(initialDate || todayStr);
  const [peopleCount, setPeopleCount] = useState(Number(initialPeople) || 1);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    if (initialServiceSlug) setServiceSlug(initialServiceSlug);
  }, [initialServiceSlug]);

  const selectedService = services.find((s) => s.slug === serviceSlug) || services[0];
  const subOptions = selectedService?.sub_options || [];

  useEffect(() => {
    if (subOptions.length > 0) {
      if (!subOptions.some((o) => o.name === subOption)) setSubOption(subOptions[0].name);
    } else {
      setSubOption('');
    }
  }, [serviceSlug, selectedService]);

  const activeOption = subOptions.find((o) => o.name === subOption);
  const unitPrice = activeOption ? activeOption.price : selectedService?.base_price || 0;
  const estimatedTotal = unitPrice > 0 ? unitPrice * peopleCount : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerName, mobile, serviceSlug, subOption, travelDate, peopleCount, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit booking.');
      setConfirmedBooking(data.booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmedBooking) {
    const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');
    const waText = encodeURIComponent(
      `Booking ID: ${confirmedBooking.booking_id}\nName: ${confirmedBooking.customer_name}\nService: ${confirmedBooking.service_name}\nDate: ${confirmedBooking.travel_date}\nQty: ${confirmedBooking.people_count}`
    );

    return (
      <div className="rounded-3xl border-2 border-[#04245C]/15 bg-white p-6 text-center shadow-xl sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D61F26] text-white">
          <Clock className="h-7 w-7" />
        </div>
        <div className="mt-4">
          <StatusBadge status={confirmedBooking.status} />
        </div>
        <h2 className="mt-3 font-display text-2xl font-black text-[#04245C]">Booking Received!</h2>
        <p className="mt-2 inline-block rounded-xl bg-sky-50 px-4 py-1.5 font-mono text-base font-black text-[#04245C]">
          {confirmedBooking.booking_id}
        </p>
        <p className="mx-auto mt-3 max-w-md text-xs font-semibold text-[#0284C7]">
          Final price & slot availability will be confirmed directly by the owner on call or WhatsApp.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={`https://wa.me/${whatsappDigits}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white"
          >
            <WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp
          </a>
          <a
            href={`/api/bookings/${confirmedBooking.booking_id}/pdf?mobile=${confirmedBooking.mobile}`}
            className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-5 py-2.5 text-xs font-bold text-[#04245C]"
          >
            <Download className="h-4 w-4" /> PDF Slip
          </a>
          <Link
            to={`/track?bookingId=${confirmedBooking.booking_id}&mobile=${confirmedBooking.mobile}`}
            className="inline-flex items-center gap-2 rounded-full bg-[#04245C] px-5 py-2.5 text-xs font-bold text-sky-200"
          >
            Track Status <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border-2 border-[#04245C]/15 bg-white p-6 shadow-xl sm:p-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-4">
        <h2 className="font-display text-xl font-black text-[#04245C] sm:text-2xl">Fill Booking Form</h2>
        <span className="rounded-full bg-[#D61F26] px-3.5 py-1 text-sm font-black text-white">
          {estimatedTotal > 0 ? `Est. ₹${estimatedTotal.toLocaleString('en-IN')}` : 'On Call'}
        </span>
      </div>

      <div className="mb-5 flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-2.5 text-xs font-bold text-[#04245C]">
        <Phone className="h-4 w-4 shrink-0 text-[#D61F26]" />
        <span>Final price & slot will be confirmed directly by the owner on call / WhatsApp.</span>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <input
          type="text"
          required
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Your Name *"
          className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white"
        />
        <input
          type="tel"
          required
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="Mobile / WhatsApp Number *"
          className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white"
        />
        <select
          value={serviceSlug}
          onChange={(e) => setServiceSlug(e.target.value)}
          className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-bold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white"
        >
          {services.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name} ({s.price_label})
            </option>
          ))}
        </select>
        {subOptions.length > 0 && (
          <select
            value={subOption}
            onChange={(e) => setSubOption(e.target.value)}
            className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-bold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white"
          >
            {subOptions.map((opt) => (
              <option key={opt.name} value={opt.name}>
                {opt.name} {opt.price > 0 ? `— ₹${opt.price}` : ''}
              </option>
            ))}
          </select>
        )}
        <input
          type="date"
          required
          min={todayStr}
          value={travelDate}
          onChange={(e) => setTravelDate(e.target.value)}
          className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-bold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white"
        />
        <div className="flex items-center rounded-xl border border-sky-200 bg-sky-50/40">
          <button
            type="button"
            onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
            className="px-4 py-3 text-lg font-black text-[#04245C]"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={100}
            value={peopleCount}
            onChange={(e) => setPeopleCount(Math.max(1, Number(e.target.value) || 1))}
            className="w-full bg-transparent text-center text-sm font-black text-[#04245C] outline-none"
          />
          <button
            type="button"
            onClick={() => setPeopleCount((c) => Math.min(100, c + 1))}
            className="px-4 py-3 text-lg font-black text-[#04245C]"
          >
            +
          </button>
        </div>
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message (optional)"
          className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white sm:col-span-2"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <a
          href={`tel:${(contact.phone || '+919458105749').replace(/\s+/g, '')}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#04245C]/20 px-4 py-2.5 text-xs font-bold text-[#04245C]"
        >
          <Phone className="h-4 w-4 text-[#D61F26]" />
          Call Owner
        </a>
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-sky-50 px-3.5 py-2 text-xs font-black text-[#04245C]">
            {estimatedTotal > 0 ? `Total: ₹${estimatedTotal.toLocaleString('en-IN')}` : 'On Call'}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="btn-gold inline-flex items-center gap-1.5 rounded-full px-6 py-3 text-sm font-black uppercase disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Booking...' : 'BOOK NOW'}
            <ChevronRight className="h-4 w-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </form>
  );
}
