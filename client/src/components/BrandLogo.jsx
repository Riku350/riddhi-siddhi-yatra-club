const DEFAULT_LOGO =
  'https://res.cloudinary.com/may4tite/image/upload/v1798549983/Riddhi_Siddhi_Yatra_Club_Adventure_Emblem.png';

export function BrandLogo({
  logoUrl,
  businessName = 'Riddhi Siddhi',
  tagline = 'Yatra Club',
  light = false,
}) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src={logoUrl || DEFAULT_LOGO}
        alt={businessName}
        className="h-11 w-11 shrink-0 rounded-full object-cover bg-white ring-2 ring-sky-300 shadow-md sm:h-12 sm:w-12"
      />
      <div className="leading-none">
        <span
          className={`block font-display text-sm font-black tracking-tight uppercase sm:text-base ${
            light ? 'text-white' : 'text-[#04245C]'
          }`}
        >
          RIDDHI SIDDHI
        </span>
        <span className="mt-0.5 inline-flex items-center rounded bg-[#D61F26] px-1.5 py-0.5 text-[10px] font-extrabold tracking-widest text-white uppercase">
          YATRA CLUB
        </span>
      </div>
    </div>
  );
}
