import { useSiteData } from '../context/SiteContext';

export function GalleryPage() {
  const { siteData } = useSiteData();
  const gallery = siteData?.gallery || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="flex items-center gap-2.5 font-display text-3xl font-black text-[#04245C] sm:text-4xl">
          <span className="h-8 w-2 rounded-full bg-[#D61F26]" />
          Live Video Gallery
        </h1>
      </div>

      <div className="grid grid-flow-col grid-rows-2 auto-cols-[46%] gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:auto-cols-[31%] lg:grid-flow-row lg:grid-cols-5 lg:overflow-visible lg:pb-0 lg:gap-5">
        {gallery.map((item) => (
          <div
            key={item.id}
            className="snap-start aspect-[9/16] w-full overflow-hidden rounded-2xl border border-sky-200 bg-black shadow-lg"
          >
            {item.media_type === 'video' ? (
              <video
                src={item.media_url}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={item.media_url}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
