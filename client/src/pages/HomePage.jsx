import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Phone, MapPin, ShieldCheck, CheckCircle2, Star } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { InstagramIcon, FacebookIcon, WhatsAppIcon } from '../components/SocialIcons';

function ServiceCard({ image, title, priceLabel, bookTo, whatsappDigits, waItem }) {
  const waHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    `Hello Riddhi Siddhi Yatra Club, I want more info / booking for: ${waItem || title} (${priceLabel})`
  )}`;

  return (
    <div className="card-hover flex flex-col overflow-hidden rounded-2xl border border-sky-200/80 bg-white shadow-sm">
      <div className="aspect-[4/3] w-full overflow-hidden bg-sky-50">
        <img src={image} alt={title} loading="lazy" className="h-full w-full object-cover" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate font-display text-base font-extrabold text-[#04245C]">{title}</h3>
        <p className="mt-1 text-lg font-black text-[#D61F26]">{priceLabel}</p>
        <p className="mt-1 text-[11px] font-semibold text-[#0284C7]">
          Final price confirmed by owner on call
        </p>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <Link
            to={bookTo}
            className="btn-gold flex items-center justify-center gap-0.5 rounded-full py-2 text-xs font-black uppercase"
          >
            Book <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1 rounded-full bg-[#25D366] py-2 text-xs font-bold text-white transition hover:bg-[#1ebe5d]"
          >
            <WhatsAppIcon className="h-3.5 w-3.5" />
            Info
          </a>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { siteData } = useSiteData();
  const navigate = useNavigate();

  const contact = siteData?.settings?.contact || {};
  const social = siteData?.settings?.social || {};
  const banners = siteData?.banners || [];
  const services = siteData?.services || [];
  const packages = siteData?.packages || [];
  const hotels = siteData?.hotels || [];
  const vehicles = siteData?.vehicles || [];
  const gallery = siteData?.gallery || [];

  const [quickService, setQuickService] = useState(services[0]?.slug || 'river-rafting');
  const [quickDate, setQuickDate] = useState(new Date().toISOString().split('T')[0]);
  const [quickPeople, setQuickPeople] = useState(1);

  const selectedQuickSvc = services.find((s) => s.slug === quickService) || services[0];
  const quickTotal = selectedQuickSvc?.base_price > 0 ? selectedQuickSvc.base_price * quickPeople : 0;

  const heroBanner =
    banners[0]?.image_url ||
    'https://res.cloudinary.com/may4tite/image/upload/v1798549544/Rishikesh_Adventure_Yatra_Poster.png';

  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');
  const phoneHref = `tel:${(contact.phone || '+919458105749').replace(/\s+/g, '')}`;
  const instagramUrl =
    social.instagram ||
    'https://www.instagram.com/riddhisiddhiyatra?utm_source=ig_web_button_share_sheet&lqvp=ZDNlZDc0MzIxNw==';
  const facebookUrl = social.facebook || 'https://www.facebook.com/search/top?q=Prem%20Sagar%20Kushwaha';
  const facebookLabel = social.facebookLabel || 'Prem Sagar Kushwaha';

  const adventureServices = services.filter((s) => ['Bungy & Jumps', 'Rafting'].includes(s.category));
  const otherServices = services.filter((s) => ['Yatra & Tours', 'Tickets'].includes(s.category));
  const scooty = vehicles[0];
  const videos = gallery.filter((g) => g.media_type === 'video');

  function handleQuickSearch(e) {
    e.preventDefault();
    navigate(`/book?service=${encodeURIComponent(quickService)}&date=${quickDate}&people=${quickPeople}`);
  }

  return (
    <div className="bg-[#F4F8FD]">
      {/* 1. CLEAN FULL POSTER BANNER (NO TEXT OVERLAY, NO BLUE BORDER) */}
      <section className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 lg:px-8">
        <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-white shadow-lg sm:rounded-3xl">
          <img
            src={heroBanner}
            alt="Riddhi Siddhi Yatra Club Banner"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* 2. ROYAL NAVY QUICK BOOKING BAR */}
      <section className="mx-auto mt-5 max-w-6xl px-3 sm:px-6 lg:px-8">
        <form
          onSubmit={handleQuickSearch}
          className="grid gap-3 rounded-2xl border-2 border-[#0284C7] bg-[#04245C] p-4 shadow-xl sm:rounded-3xl md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-bold tracking-wider text-sky-200 uppercase">
              Select Service
            </label>
            <select
              value={quickService}
              onChange={(e) => setQuickService(e.target.value)}
              className="w-full rounded-xl border-0 bg-white px-3.5 py-3 text-sm font-bold text-[#04245C] outline-none"
            >
              {services.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name} — {s.price_label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-bold tracking-wider text-sky-200 uppercase">
              Date
            </label>
            <input
              type="date"
              value={quickDate}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setQuickDate(e.target.value)}
              className="w-full rounded-xl border-0 bg-white px-3.5 py-3 text-sm font-bold text-[#04245C] outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold tracking-wider text-sky-200 uppercase">
              People / Qty
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={quickPeople}
              onChange={(e) => setQuickPeople(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl border-0 bg-white px-3.5 py-3 text-sm font-bold text-[#04245C] outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2.5 rounded-xl bg-white/10 px-3.5 py-2 md:col-span-3">
            <div className="leading-tight">
              <span className="block text-[10px] font-bold text-sky-200 uppercase">Price</span>
              <span className="text-base font-black text-sky-200">
                {quickTotal > 0 ? `₹${quickTotal.toLocaleString('en-IN')}` : 'On Call'}
              </span>
            </div>
            <button
              type="submit"
              className="btn-gold inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-xs font-black uppercase"
            >
              BOOK NOW <ChevronRight className="h-4 w-4 stroke-[3]" />
            </button>
          </div>
          <p className="text-center text-[11px] font-semibold text-sky-200 md:col-span-12 md:text-right">
            Estimated price shown — final price will be confirmed by owner on call / WhatsApp.
          </p>
        </form>
      </section>

      {/* 3. QUICK PRICE STRIP (Direct 1-tap Book) */}
      <section className="mx-auto mt-6 max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap justify-center gap-2">
          {[
            { label: 'River Rafting · ₹600', slug: 'river-rafting' },
            { label: 'Bungy Jump · ₹4,500', slug: 'bungee-jumping' },
            { label: 'Camping · ₹1,599', slug: 'camping' },
            { label: 'Room · ₹999', slug: 'room-booking' },
            { label: 'Scooty · ₹600/day', slug: 'scooty-rental' },
            { label: 'Char Dham · ₹18,500', slug: 'char-dham-yatra' },
          ].map((item) => (
            <Link
              key={item.slug}
              to={`/book?service=${item.slug}`}
              className="rounded-full border border-[#04245C]/15 bg-white px-4 py-2 text-xs font-extrabold text-[#04245C] shadow-xs transition hover:border-[#D61F26] hover:bg-[#D61F26] hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {/* 4. ADVENTURE (Name + Price + Book + WhatsApp only) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-2xl font-black text-[#04245C] sm:text-3xl">
            <span className="h-6 w-1.5 rounded-full bg-[#D61F26]" />
            Adventure
          </h2>
          <Link to="/services" className="text-xs font-extrabold text-[#0284C7] hover:underline uppercase">
            All Services →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {adventureServices.map((s) => (
            <ServiceCard
              key={s.id}
              image={s.image_url}
              title={s.name}
              priceLabel={s.price_label}
              bookTo={`/book?service=${s.slug}`}
              whatsappDigits={whatsappDigits}
            />
          ))}
        </div>
      </section>

      {/* 5. SCOOTY RENTAL — ONLY ONE SCOOTY @ ₹600/DAY */}
      {scooty && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h2 className="flex items-center gap-2 font-display text-2xl font-black text-[#04245C] sm:text-3xl">
              <span className="h-6 w-1.5 rounded-full bg-[#D61F26]" />
              Scooty Rental
            </h2>
          </div>
          <div className="max-w-sm">
            <ServiceCard
              image={scooty.image_url}
              title="Scooty"
              priceLabel={`₹${scooty.price_per_day} / day`}
              bookTo="/book?service=scooty-rental"
              whatsappDigits={whatsappDigits}
              waItem="Scooty Rental"
            />
          </div>
        </section>
      )}

      {/* 6. ROOMS & CAMPING */}
      <section className="bg-sky-50/70 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-6 flex items-center gap-2 font-display text-2xl font-black text-[#04245C] sm:text-3xl">
            <span className="h-6 w-1.5 rounded-full bg-[#0284C7]" />
            Rooms & Camping
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {hotels.map((h) => (
              <ServiceCard
                key={h.id}
                image={h.image_url}
                title={h.name}
                priceLabel={`₹${h.price} / ${h.price_unit.replace('per ', '')}`}
                bookTo={`/book?service=${h.type.toLowerCase().includes('camp') ? 'camping' : 'room-booking'}`}
                whatsappDigits={whatsappDigits}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 7. YATRA, PACKAGES & TICKETS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="mb-6 flex items-center gap-2 font-display text-2xl font-black text-[#04245C] sm:text-3xl">
          <span className="h-6 w-1.5 rounded-full bg-[#D61F26]" />
          Yatra, Packages & Tickets
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {otherServices.map((s) => (
            <ServiceCard
              key={s.id}
              image={s.image_url}
              title={s.name}
              priceLabel={s.price_label}
              bookTo={`/book?service=${s.slug}`}
              whatsappDigits={whatsappDigits}
            />
          ))}
        </div>
      </section>

      {/* 8. 24x7 LIVE VIDEO GALLERY (9:16, ZERO OVERLAYS) */}
      {videos.length > 0 && (
        <section className="bg-white py-12 border-y border-sky-100">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-2xl font-black text-[#04245C] sm:text-3xl">
                <span className="h-6 w-1.5 rounded-full bg-[#D61F26]" />
                Videos
              </h2>
              <Link to="/gallery" className="text-xs font-extrabold text-[#0284C7] hover:underline uppercase">
                View All →
              </Link>
            </div>
            <div className="grid grid-flow-col grid-rows-2 auto-cols-[46%] gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:auto-cols-[31%] lg:grid-flow-row lg:grid-cols-5 lg:overflow-visible lg:pb-0 lg:gap-4">
              {videos.map((vid) => (
                <div
                  key={vid.id}
                  className="snap-start aspect-[9/16] w-full overflow-hidden rounded-2xl bg-black shadow-md"
                >
                  <video
                    src={vid.media_url}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. REAL SOCIAL MEDIA + OWNER CONTACT */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 rounded-3xl border-2 border-[#04245C]/10 bg-white p-6 shadow-md sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={phoneHref}
            className="flex items-center gap-3 rounded-2xl bg-[#04245C] p-4 text-white transition hover:bg-[#062f76]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#D61F26] text-white">
              <Phone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-sky-200 uppercase">Call Owner</span>
              <span className="block truncate text-sm font-black">{contact.phone || '+91 9458105749'}</span>
            </div>
          </a>

          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-[#25D366] p-4 text-white transition hover:bg-[#1ebe5d]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#25D366]">
              <WhatsAppIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-emerald-50 uppercase">WhatsApp</span>
              <span className="block truncate text-sm font-black">{contact.whatsapp || '+91 9997393864'}</span>
            </div>
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-pink-200 bg-gradient-to-r from-sky-50 via-rose-50 to-fuchsia-50 p-4 transition hover:shadow-md"
          >
            <InstagramIcon className="h-11 w-11 shrink-0" />
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-fuchsia-700 uppercase">Instagram</span>
              <span className="block truncate text-sm font-black text-[#04245C]">@riddhisiddhiyatra</span>
            </div>
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 transition hover:shadow-md"
          >
            <FacebookIcon className="h-11 w-11 shrink-0" />
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-[#1877F2] uppercase">Facebook</span>
              <span className="block truncate text-sm font-black text-[#04245C]">{facebookLabel}</span>
            </div>
          </a>
        </div>

        {/* Poster Trust Badges */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: ShieldCheck, text: 'Safe & Secure Booking' },
            { icon: Star, text: 'Best Travel Experience' },
            { icon: CheckCircle2, text: 'Trusted Service' },
            { icon: MapPin, text: 'Laxman Jhula, Rishikesh' },
          ].map((b, i) => {
            const Icon = b.icon;
            return (
              <div
                key={i}
                className="flex items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-white px-3 py-3 text-xs font-extrabold text-[#04245C]"
              >
                <Icon className="h-4 w-4 shrink-0 text-[#0284C7]" />
                <span className="truncate">{b.text}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
