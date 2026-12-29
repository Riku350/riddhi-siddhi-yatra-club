import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { WhatsAppIcon } from '../components/SocialIcons';

export function ServicesPage() {
  const { siteData } = useSiteData();
  const services = siteData?.services || [];
  const contact = siteData?.settings?.contact || {};
  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');
  const categories = ['All', ...Array.from(new Set(services.map((s) => s.category)))];

  const [activeCategory, setActiveCategory] = useState('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return services.filter((s) => {
      const catOk = activeCategory === 'All' || s.category === activeCategory;
      const q = query.trim().toLowerCase();
      return catOk && (!q || s.name.toLowerCase().includes(q));
    });
  }, [services, activeCategory, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center gap-2 font-display text-3xl font-black text-[#04245C]">
          <span className="h-7 w-1.5 rounded-full bg-[#D61F26]" />
          Services & Prices
        </h1>
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search service..."
            className="w-full rounded-full border border-sky-200 bg-white py-2.5 pr-4 pl-10 text-sm font-semibold text-[#04245C] outline-none focus:border-[#04245C]"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
              activeCategory === cat
                ? 'bg-[#04245C] text-white'
                : 'border border-sky-200 bg-white text-[#04245C] hover:bg-sky-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((svc) => (
          <div
            key={svc.id}
            className="card-hover flex flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm"
          >
            <div className="aspect-[4/3] overflow-hidden bg-sky-50">
              <img src={svc.image_url} alt={svc.name} loading="lazy" className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h2 className="font-display text-lg font-extrabold text-[#04245C]">{svc.name}</h2>
              <p className="mt-1 text-lg font-black text-[#D61F26]">{svc.price_label}</p>
              <p className="mt-1 text-[11px] font-semibold text-[#0284C7]">
                Final price confirmed by owner on call
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                <Link
                  to={`/book?service=${svc.slug}`}
                  className="btn-gold flex items-center justify-center gap-0.5 rounded-full py-2.5 text-xs font-black uppercase"
                >
                  Book Now <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
                </Link>
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                    `Hello Riddhi Siddhi Yatra Club, I want details for ${svc.name} (${svc.price_label}).`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1 rounded-full bg-[#25D366] py-2.5 text-xs font-bold text-white"
                >
                  <WhatsAppIcon className="h-4 w-4" /> More Info
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
