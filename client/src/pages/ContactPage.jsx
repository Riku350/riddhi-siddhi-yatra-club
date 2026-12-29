import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { InstagramIcon, FacebookIcon, WhatsAppIcon } from '../components/SocialIcons';

export function ContactPage() {
  const { siteData } = useSiteData();
  const contact = siteData?.settings?.contact || {};
  const social = siteData?.settings?.social || {};

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [topic, setTopic] = useState('General Enquiry');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mobile, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send.');
      setSent(true);
      setName('');
      setMobile('');
      setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');
  const instagramUrl =
    social.instagram ||
    'https://www.instagram.com/riddhisiddhiyatra?utm_source=ig_web_button_share_sheet&lqvp=ZDNlZDc0MzIxNw==';
  const facebookUrl = social.facebook || 'https://www.facebook.com/search/top?q=Prem%20Sagar%20Kushwaha';
  const facebookLabel = social.facebookLabel || 'Prem Sagar Kushwaha';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="flex items-center gap-2 font-display text-3xl font-black text-[#04245C]">
        <span className="h-7 w-1.5 rounded-full bg-[#D61F26]" />
        Contact Owner
      </h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          <a
            href={`tel:${(contact.phone || '+919458105749').replace(/\s+/g, '')}`}
            className="flex items-center gap-3 rounded-2xl bg-[#04245C] p-4 text-white shadow"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D61F26] text-white">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[10px] font-bold text-sky-200 uppercase">Call</span>
              <span className="text-sm font-black">{contact.phone || '+91 9458105749'}</span>
            </div>
          </a>

          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-[#25D366] p-4 text-white shadow"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#25D366]">
              <WhatsAppIcon className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase">WhatsApp</span>
              <span className="text-sm font-black">{contact.whatsapp || '+91 9997393864'}</span>
            </div>
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-pink-200 bg-white p-4 shadow-xs"
          >
            <InstagramIcon className="h-10 w-10 shrink-0" />
            <div>
              <span className="block text-[10px] font-bold text-fuchsia-700 uppercase">Instagram</span>
              <span className="text-sm font-black text-[#04245C]">@riddhisiddhiyatra</span>
            </div>
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-white p-4 shadow-xs"
          >
            <FacebookIcon className="h-10 w-10 shrink-0" />
            <div>
              <span className="block text-[10px] font-bold text-[#1877F2] uppercase">Facebook</span>
              <span className="text-sm font-black text-[#04245C]">{facebookLabel}</span>
            </div>
          </a>

          <div className="rounded-2xl border border-sky-200 bg-white p-4 text-xs font-semibold text-[#04245C] space-y-2">
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#0284C7]" /> {contact.email}</p>
            <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D61F26]" /> {contact.address}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl border border-sky-200 bg-white p-6 shadow-md lg:col-span-3">
          <h2 className="font-display text-xl font-black text-[#04245C]">Quick Message</h2>

          {sent && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Sent!
            </div>
          )}
          {error && <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-800">{error}</div>}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Your Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold outline-none focus:border-[#04245C]"
            />
            <input
              type="tel"
              required
              placeholder="Mobile Number *"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold outline-none focus:border-[#04245C]"
            />
          </div>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="mt-3 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold outline-none focus:border-[#04245C]"
          >
            <option>General Enquiry</option>
            <option>River Rafting</option>
            <option>Bungy Jumping</option>
            <option>Scooty Rental</option>
            <option>Rooms & Camping</option>
            <option>Char Dham Yatra</option>
            <option>Train / Flight / Bus Tickets</option>
          </select>
          <textarea
            rows={4}
            required
            placeholder="Message *"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-3 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm outline-none focus:border-[#04245C]"
          />
          <button
            type="submit"
            disabled={sending}
            className="btn-gold mt-4 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-black uppercase"
          >
            <Send className="h-4 w-4" />
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}
