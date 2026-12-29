import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, ArrowRight } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';

export function AboutPage() {
  const { siteData } = useSiteData();
  const about = siteData?.settings?.about || {};
  const branding = siteData?.settings?.branding || {};
  const contact = siteData?.settings?.contact || {};

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">Our Story</span>
      <h1 className="mt-1 font-display text-3xl font-bold text-slate-900 sm:text-5xl">
        {about.title || 'About Riddhi Siddhi Yatra Club'}
      </h1>
      <p className="mt-2 text-base font-semibold text-emerald-800">
        {about.subtitle || `Led by ${branding.ownerName || 'Prem Sagar Kushwaha'} · Laxman Jhula, Rishikesh`}
      </p>

      <div className="mt-8 grid gap-8 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:grid-cols-2">
        <div className="space-y-4 text-sm leading-relaxed text-slate-600 sm:text-base">
          <p>{about.story}</p>
          <p>{about.mission}</p>
          <div className="flex items-start gap-2.5 pt-2 text-sm text-slate-700">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <span>{contact.address}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50/70 p-6">
          <h2 className="text-lg font-bold text-emerald-950">Why Travellers Trust Us</h2>
          <ul className="mt-4 space-y-3 text-sm text-emerald-900">
            {(about.highlights || []).map((h, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
          <Link
            to="/book"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-6 py-3 text-xs font-bold text-white hover:bg-emerald-900"
          >
            Book Your Trip <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
