import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Info, MapPin, ShieldCheck, ArrowRight } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';

export function ServiceDetailPage() {
  const { slug } = useParams();
  const { siteData } = useSiteData();
  const services = siteData?.services || [];
  const service = services.find((s) => s.slug === slug);

  if (!service) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Service Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">The requested travel service could not be found.</p>
        <Link to="/services" className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white">
          <ArrowLeft className="h-4 w-4" /> Back to All Services
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/services" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline">
        <ArrowLeft className="h-4 w-4" /> All Services
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="overflow-hidden rounded-3xl bg-slate-100 shadow-md">
            <img src={service.image_url} alt={service.name} className="aspect-[16/10] w-full object-cover" />
          </div>

          <div className="mt-6">
            <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-[#04245C]">
              {service.category}
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-slate-900 sm:text-4xl">{service.name}</h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600">{service.description || service.short_desc}</p>
          </div>

          {/* Available Packages / Sub-options */}
          {service.sub_options?.length > 0 && (
            <div className="mt-8">
              <h2 className="text-lg font-bold text-slate-900">Available Options & Tariffs</h2>
              <div className="mt-3 space-y-3">
                {service.sub_options.map((opt, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{opt.name}</p>
                      {opt.note && <p className="text-xs text-slate-500">{opt.note}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-base font-extrabold text-emerald-800">
                        {opt.price > 0 ? `₹${opt.price.toLocaleString('en-IN')}` : 'Quote on Call'}
                      </span>
                      <Link
                        to={`/book?service=${service.slug}&option=${encodeURIComponent(opt.name)}`}
                        className="rounded-full bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                      >
                        Book Option
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inclusions */}
          {service.inclusions?.length > 0 && (
            <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-900">What is Included</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
                {service.inclusions.map((inc, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Important Info */}
          {service.important_info?.length > 0 && (
            <div className="mt-6 rounded-3xl border border-sky-200 bg-sky-50/60 p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#04245C]">
                <Info className="h-4 w-4 text-[#0284C7]" /> Important Information
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-[#04245C]">
                {service.important_info.map((info, i) => (
                  <li key={i}>• {info}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Sticky Booking Summary Card */}
        <div className="lg:col-span-2">
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Starting Price</span>
            <p className="mt-1 text-3xl font-extrabold text-emerald-800">{service.price_label}</p>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-600">
              {service.duration && (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-bold text-slate-900">Timings / Duration</p>
                    <p>{service.duration}</p>
                  </div>
                </div>
              )}
              {service.location && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-bold text-slate-900">Location</p>
                    <p>{service.location}</p>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="font-bold text-slate-900">Availability</p>
                  <p>{service.availability || 'Open all 7 days · Instant desk confirmation'}</p>
                </div>
              </div>
            </div>

            <Link
              to={`/book?service=${service.slug}`}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-800 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-900/20 hover:bg-emerald-900"
            >
              BOOK NOW <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-3 text-center text-xs text-slate-500">
              No document upload · Pay only after desk confirmation
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
