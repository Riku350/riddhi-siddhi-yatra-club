import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Search, Clock, XCircle } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { StatusBadge } from '../components/StatusBadge';
import { WhatsAppIcon } from '../components/SocialIcons';

export function TrackPage() {
  const [params] = useSearchParams();
  const { siteData } = useSiteData();
  const contact = siteData?.settings?.contact || {};

  const [mobile, setMobile] = useState(params.get('mobile') || '');
  const [bookingId, setBookingId] = useState(params.get('bookingId') || '');
  const [travelDate, setTravelDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);

  async function lookup(m = mobile, id = bookingId, dt = travelDate) {
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams({ mobile: m });
      if (id.trim()) qs.set('bookingId', id.trim());
      else if (dt) qs.set('travelDate', dt);
      const res = await fetch(`/api/bookings/track?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking not found');
      setResults(data.bookings || []);
    } catch (err) {
      setResults([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.get('mobile') && params.get('bookingId')) {
      lookup(params.get('mobile'), params.get('bookingId'), '');
    }
  }, []);

  useEffect(() => {
    if (results.length === 0) return;
    const es = new EventSource(`/api/events/booking/${encodeURIComponent(results[0].booking_id)}`);
    es.addEventListener('status_update', (ev) => {
      try {
        const updated = JSON.parse(ev.data);
        setResults((prev) => prev.map((b) => (b.booking_id === updated.booking_id ? { ...b, ...updated } : b)));
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, [results.map((r) => r.booking_id).join(',')]);

  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-center font-display text-3xl font-black text-[#04245C]">Track Booking</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup();
        }}
        className="mt-6 grid gap-3 rounded-3xl border-2 border-[#0284C7] bg-[#04245C] p-5 shadow-xl sm:grid-cols-3"
      >
        <input
          type="tel"
          required
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="Mobile Number *"
          className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#04245C] outline-none"
        />
        <input
          type="text"
          value={bookingId}
          onChange={(e) => setBookingId(e.target.value)}
          placeholder="Booking ID (RSYC-...)"
          className="rounded-xl bg-white px-4 py-3 font-mono text-sm font-bold text-[#04245C] uppercase outline-none"
        />
        <input
          type="date"
          value={travelDate}
          onChange={(e) => setTravelDate(e.target.value)}
          className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#04245C] outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-gold flex items-center justify-center gap-2 rounded-full py-3 text-sm font-black uppercase sm:col-span-3"
        >
          <Search className="h-4 w-4" />
          {loading ? 'Checking...' : 'Track Status'}
        </button>
      </form>

      {error && (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="mt-6 space-y-5">
        {results.map((b) => (
          <div key={b.booking_id} className="rounded-3xl border border-sky-200 bg-white p-6 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-100 pb-4">
              <p className="font-mono text-lg font-black text-[#04245C]">{b.booking_id}</p>
              <StatusBadge status={b.status} />
            </div>

            {b.status === 'Confirmed' && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Confirmed!
              </div>
            )}
            {b.status === 'Pending' && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-sky-50 p-3 text-xs font-bold text-[#04245C]">
                <Clock className="h-4 w-4" /> Pending Owner Confirmation
              </div>
            )}
            {(b.status === 'Rejected' || b.status === 'Cancelled') && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-rose-50 p-3 text-xs font-bold text-rose-800">
                <XCircle className="h-4 w-4" /> {b.status}
              </div>
            )}

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
              <div><span className="text-[11px] text-slate-400">Name</span><p className="font-bold text-[#04245C]">{b.customer_name}</p></div>
              <div><span className="text-[11px] text-slate-400">Service</span><p className="font-bold text-[#04245C]">{b.service_name}</p></div>
              <div><span className="text-[11px] text-slate-400">Date</span><p className="font-bold text-[#04245C]">{b.travel_date}</p></div>
              <div><span className="text-[11px] text-slate-400">Total</span><p className="font-black text-[#D61F26]">{b.estimated_total > 0 ? `₹${b.estimated_total}` : 'On Call'}</p></div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={`/api/bookings/${b.booking_id}/pdf?mobile=${b.mobile}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-[#04245C]"
              >
                <Download className="h-3.5 w-3.5" /> PDF Slip
              </a>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(`Hi, Booking ID ${b.booking_id}`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white"
              >
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
