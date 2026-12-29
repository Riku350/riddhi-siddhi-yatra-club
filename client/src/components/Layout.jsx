import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Phone,
  MapPin,
  Mail,
  Home,
  Compass,
  CalendarCheck,
  Search,
  Video,
  ChevronRight,
} from 'lucide-react';
import { useSiteData } from '../context/SiteContext';
import { BrandLogo } from './BrandLogo';
import { InstagramIcon, FacebookIcon, WhatsAppIcon } from './SocialIcons';

export function Layout() {
  const { siteData, loading } = useSiteData();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  const branding = siteData?.settings?.branding || {};
  const contact = siteData?.settings?.contact || {};
  const social = siteData?.settings?.social || {};

  const whatsappDigits = (contact.whatsapp || '+919997393864').replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello Riddhi Siddhi Yatra Club, I want to book a trip in Rishikesh.'
  )}`;
  const phoneHref = `tel:${(contact.phone || '+919458105749').replace(/\s+/g, '')}`;
  const instagramUrl =
    social.instagram ||
    'https://www.instagram.com/riddhisiddhiyatra?utm_source=ig_web_button_share_sheet&lqvp=ZDNlZDc0MzIxNw==';
  const facebookUrl = social.facebook || 'https://www.facebook.com/search/top?q=Prem%20Sagar%20Kushwaha';
  const facebookLabel = social.facebookLabel || 'Prem Sagar Kushwaha';

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/services', label: 'Services' },
    { to: '/packages', label: 'Packages' },
    { to: '/gallery', label: 'Videos' },
    { to: '/track', label: 'Track' },
    { to: '/contact', label: 'Contact' },
  ];

  if (loading && !siteData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F8FD]">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-sky-200 border-t-[#04245C]" />
        <p className="mt-3 text-xs font-bold tracking-wider text-[#04245C] uppercase">
          Riddhi Siddhi Yatra Club
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8FD] pb-16 md:pb-0">
      {/* Clean White Navbar (no heavy blue top bar) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 text-[#04245C] shadow-xs backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" onClick={() => setMenuOpen(false)}>
            <BrandLogo logoUrl={branding.logoUrl} />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-full px-4 py-2 text-xs font-extrabold tracking-wide uppercase transition ${
                    isActive
                      ? 'bg-[#04245C] text-white'
                      : 'text-[#04245C]/80 hover:bg-sky-50 hover:text-[#04245C]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={phoneHref}
              className="hidden items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs font-bold text-[#04245C] transition hover:bg-sky-100 sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-[#D61F26]" />
              {contact.phone || '+91 9458105749'}
            </a>
            <Link
              to="/book"
              className="btn-gold inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-black tracking-wide uppercase sm:px-5 sm:py-2.5"
            >
              BOOK NOW <ChevronRight className="h-4 w-4 stroke-[3]" />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#04245C] lg:hidden"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
            <div className="grid gap-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-xl px-4 py-2.5 text-sm font-bold ${
                      isActive ? 'bg-[#04245C] text-white' : 'text-[#04245C] hover:bg-sky-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-sky-50"
              >
                Admin Panel
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main key={location.pathname} className="flex-1 animate-fade-up">
        <Outlet />
      </main>

      {/* Royal Navy Brand Footer with REAL Instagram & Facebook Logos */}
      <footer className="border-t-4 border-[#0284C7] bg-[#04245C] text-sky-100">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <BrandLogo logoUrl={branding.logoUrl} light />
              <p className="mt-3 text-xs font-semibold text-sky-200">
                {branding.tagline || 'Your Journey, Our Priority!'}
              </p>
              <div className="mt-4 flex flex-col gap-2.5">
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-2.5 rounded-full bg-white/10 py-1.5 pr-4 pl-1.5 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <InstagramIcon className="h-7 w-7 shrink-0" />
                  <span>@riddhisiddhiyatra</span>
                </a>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-2.5 rounded-full bg-white/10 py-1.5 pr-4 pl-1.5 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <FacebookIcon className="h-7 w-7 shrink-0" />
                  <span>{facebookLabel}</span>
                </a>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-black tracking-wider text-sky-200 uppercase">Quick Links</h3>
              <ul className="mt-3 space-y-2 text-xs font-semibold">
                <li><Link to="/services" className="hover:text-sky-300">All Services</Link></li>
                <li><Link to="/packages" className="hover:text-sky-300">Packages & Char Dham</Link></li>
                <li><Link to="/gallery" className="hover:text-sky-300">24x7 Live Videos</Link></li>
                <li><Link to="/book" className="hover:text-sky-300">Book Now</Link></li>
                <li><Link to="/track" className="hover:text-sky-300">Track Booking</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-black tracking-wider text-sky-200 uppercase">Help & Admin</h3>
              <ul className="mt-3 space-y-2 text-xs font-semibold">
                <li><Link to="/contact" className="hover:text-sky-300">Contact Owner</Link></li>
                <li><Link to="/terms" className="hover:text-sky-300">Terms & Conditions</Link></li>
                <li><Link to="/privacy" className="hover:text-sky-300">Privacy Policy</Link></li>
                <li><Link to="/admin" className="hover:text-sky-300">Admin Login</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-black tracking-wider text-sky-200 uppercase">Contact Owner</h3>
              <ul className="mt-3 space-y-2.5 text-xs font-medium">
                <li>
                  <a href={phoneHref} className="flex items-center gap-2 font-bold text-white hover:text-sky-300">
                    <Phone className="h-4 w-4 shrink-0 text-sky-200" />
                    {contact.phone || '+91 9458105749'}
                  </a>
                </li>
                <li>
                  <a href={whatsappUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-bold text-white hover:text-[#25D366]">
                    <WhatsAppIcon className="h-4 w-4 shrink-0 text-[#25D366]" />
                    {contact.whatsapp || '+91 9997393864'}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${contact.email || 'riddhisiddhiyatraclub@gmail.com'}`} className="flex items-center gap-2 hover:text-sky-300">
                    <Mail className="h-4 w-4 shrink-0 text-sky-200" />
                    {contact.email || 'riddhisiddhiyatraclub@gmail.com'}
                  </a>
                </li>
                <li className="flex items-start gap-2 text-sky-200">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D61F26]" />
                  <span>{contact.address || 'Anand Dham Ashram, Near Paid al Marg, Laxman Jhula, Rishikesh'}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/15 pt-5 text-xs text-sky-200 sm:flex-row">
            <p>© 2026 Riddhi Siddhi Yatra Club</p>
            <p>{branding.ownerName || 'Prem Sagar Kushwaha'} · Rishikesh</p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Contact Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp"
        className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-xs font-extrabold text-white shadow-xl transition hover:scale-105 md:bottom-6"
      >
        <WhatsAppIcon className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t-2 border-[#0284C7] bg-[#04245C] text-sky-200 md:hidden">
        {[
          { to: '/', label: 'Home', icon: Home },
          { to: '/services', label: 'Services', icon: Compass },
          { to: '/book', label: 'Book', icon: CalendarCheck },
          { to: '/gallery', label: 'Videos', icon: Video },
          { to: '/track', label: 'Track', icon: Search },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-2 text-[11px] font-bold ${
                  isActive ? 'text-sky-200' : 'text-sky-200'
                }`
              }
            >
              <Icon className="mb-0.5 h-5 w-5" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
