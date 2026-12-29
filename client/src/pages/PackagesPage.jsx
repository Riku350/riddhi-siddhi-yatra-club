import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { WhatsAppIcon } from '../components/SocialIcons';

export function PackagesPage() {
  const { siteData } = useSiteData();
  const packages = siteData?.packages || [];
  const contact = siteData?.settings?.contact || {};
  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="flex items-center gap-2 font-display text-3xl font-black text-[#04245C]">
        <span className="h-7 w-1.5 rounded-full bg-[#D61F26]" />
        Packages & Char Dham
      </h1>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => {
          const priceText =
            pkg.base_price > 0 ? `From ₹${pkg.base_price.toLocaleString('en-IN')}` : 'Price on Call';
          const bookingSlug = pkg.slug.includes('char-dham') ? 'char-dham-yatra' : 'travel-packages';
          return (
            <div
              key={pkg.id}
              className="card-hover flex flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm"
            >
              <div className="aspect-[16/10] overflow-hidden bg-sky-50">
                <img src={pkg.image_url} alt={pkg.title} loading="lazy" className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="font-display text-lg font-extrabold text-[#04245C]">{pkg.title}</h2>
                <p className="mt-1 text-lg font-black text-[#D61F26]">{priceText}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#0284C7]">
                  Final price confirmed by owner on call
                </p>
                <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                  <Link
                    to={`/book?service=${bookingSlug}`}
                    className="btn-gold flex items-center justify-center gap-0.5 rounded-full py-2.5 text-xs font-black uppercase"
                  >
                    Book Now <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
                  </Link>
                  <a
                    href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                      `Hello Riddhi Siddhi Yatra Club, I want details for package: ${pkg.title}`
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
          );
        })}
      </div>
    </div>
  );
}
