import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, MapPin, Share2 } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';

export function PackageDetailPage() {
  const { slug } = useParams();
  const { siteData } = useSiteData();
  const pkg = (siteData?.packages || []).find((p) => p.slug === slug);

  if (!pkg) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Package Not Found</h1>
        <Link to="/packages" className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white">
          <ArrowLeft className="h-4 w-4" /> Back to Packages
        </Link>
      </div>
    );
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({ title: pkg.title, text: pkg.short_desc, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      alert('Package link copied!');
    }
  }

  const bookingSlug = pkg.slug.includes('char-dham') ? 'char-dham-yatra' : 'travel-packages';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <Link to="/packages" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline">
          <ArrowLeft className="h-4 w-4" /> All Packages
        </Link>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <Share2 className="h-3.5 w-3.5" /> Share Package
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl">
        <div className="relative aspect-[21/9]">
          <img src={pkg.image_url} alt={pkg.title} className="h-full w-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
            <div className="flex flex-wrap gap-3 text-xs font-bold text-sky-200">
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {pkg.duration}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {pkg.route}</span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{pkg.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-200">{pkg.short_desc}</p>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold text-slate-900">Day-by-Day Itinerary</h2>
            <div className="mt-4 space-y-4">
              {(pkg.itinerary || []).map((day, idx) => (
                <div key={idx} className="flex gap-4 rounded-2xl bg-slate-50 p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-700">{day}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold text-slate-900">Package Inclusions</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
              {(pkg.inclusions || []).map((inc, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{inc}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg">
            <span className="text-xs font-bold uppercase text-slate-400">Package Tariff</span>
            <p className="mt-1 text-xl font-extrabold text-emerald-800">{pkg.price_label}</p>
            <Link
              to={`/book?service=${bookingSlug}`}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-800 py-3.5 text-sm font-bold text-white hover:bg-emerald-900"
            >
              Book This Package <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
