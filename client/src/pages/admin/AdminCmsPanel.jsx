import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Save, CheckCircle2 } from 'lucide-react';
import { useSiteData } from '../../context/SiteContext';
import { adminFetch } from '../../utils/adminAuth';

export function AdminCmsPanel({ initialSection = 'branding' }) {
  const { siteData, refreshSiteData } = useSiteData();
  const [section, setSection] = useState(initialSection);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  async function uploadMediaFile(file) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await adminFetch('/api/admin/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data;
  }

  const [branding, setBranding] = useState(siteData?.settings?.branding || {});
  const [contact, setContact] = useState(siteData?.settings?.contact || {});
  const [social, setSocial] = useState(siteData?.settings?.social || {});

  useEffect(() => {
    if (siteData?.settings) {
      setBranding(siteData.settings.branding || {});
      setContact(siteData.settings.contact || {});
      setSocial(siteData.settings.social || {});
    }
  }, [siteData]);

  async function saveSetting(key, value) {
    const res = await adminFetch(`/api/admin/settings/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    if (res.ok) {
      await refreshSiteData();
      notify(`Saved ${key}!`);
    }
  }

  async function createItem(endpoint, payload, msg) {
    const res = await adminFetch(`/api/admin/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshSiteData();
      notify(msg);
    }
  }

  async function updateItem(endpoint, id, payload, msg) {
    const res = await adminFetch(`/api/admin/${endpoint}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshSiteData();
      notify(msg);
    }
  }

  async function deleteItem(endpoint, id, msg) {
    if (!confirm('Delete this item permanently?')) return;
    const res = await adminFetch(`/api/admin/${endpoint}/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshSiteData();
      notify(msg);
    }
  }

  // Gallery upload (file OR URL)
  const [galUrl, setGalUrl] = useState('');
  const [galType, setGalType] = useState('video');
  const [galFile, setGalFile] = useState(null);
  const [galUploading, setGalUploading] = useState(false);

  async function handleGalleryAdd(e) {
    e.preventDefault();
    setGalUploading(true);
    try {
      if (galFile) {
        const uploaded = await uploadMediaFile(galFile);
        await createItem(
          'gallery',
          { title: galFile.name, caption: '', album: 'Rishikesh Travel', media_type: uploaded.mediaType, media_url: uploaded.url },
          'Uploaded to gallery!'
        );
        setGalFile(null);
      } else if (galUrl.trim()) {
        await createItem(
          'gallery',
          { title: 'Gallery Item', caption: '', album: 'Rishikesh Travel', media_type: galType, media_url: galUrl.trim() },
          'Added to gallery!'
        );
        setGalUrl('');
      } else {
        alert('Select a file or paste a Cloudinary video/image URL.');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setGalUploading(false);
    }
  }

  const [newBanner, setNewBanner] = useState({ title: '', image_url: '' });
  const [newService, setNewService] = useState({ name: '', category: 'Adventure', price_label: '', base_price: 0, image_url: '' });
  const [newHotel, setNewHotel] = useState({ name: '', type: 'Hotel Room', price: 1000, price_unit: 'per night', image_url: '' });

  const tabs = [
    { id: 'branding', label: 'Logo & Banner' },
    { id: 'services', label: 'Services & Prices' },
    { id: 'hotels', label: 'Rooms & Camps' },
    { id: 'vehicles', label: 'Scooty Price' },
    { id: 'gallery', label: 'Videos & Photos' },
    { id: 'contact', label: 'Contact & Social' },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed right-6 bottom-6 z-50 flex items-center gap-2 rounded-full bg-[#04245C] px-5 py-3 text-xs font-bold text-sky-200 shadow-xl">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
              section === t.id
                ? 'bg-[#04245C] text-white'
                : 'border border-sky-200 bg-white text-[#04245C] hover:bg-sky-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* LOGO & BANNER */}
      {section === 'branding' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-black text-[#04245C]">Logo & Branding</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm font-semibold" placeholder="Business Name" value={branding.businessName || ''} onChange={(e) => setBranding({ ...branding, businessName: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm font-semibold" placeholder="Tagline" value={branding.tagline || ''} onChange={(e) => setBranding({ ...branding, tagline: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm sm:col-span-2" placeholder="Logo URL" value={branding.logoUrl || ''} onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })} />
            </div>
            <button type="button" onClick={() => saveSetting('branding', branding)} className="btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-black uppercase">
              <Save className="h-4 w-4" /> Save Logo & Branding
            </button>
          </div>

          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-black text-[#04245C]">Homepage Banner</h2>
            <div className="flex gap-3">
              <input className="flex-1 rounded-xl border border-sky-200 px-4 py-2.5 text-sm" placeholder="Banner Image URL" value={newBanner.image_url} onChange={(e) => setNewBanner({ ...newBanner, image_url: e.target.value })} />
              <button type="button" onClick={() => createItem('banners', { title: newBanner.title || 'Banner', image_url: newBanner.image_url }, 'Banner added!')} className="btn-gold rounded-full px-5 py-2.5 text-xs font-black uppercase">
                <Plus className="h-4 w-4 inline" /> Add
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(siteData?.banners || []).map((b) => (
                <div key={b.id} className="flex items-center gap-3 rounded-2xl border border-sky-100 p-3">
                  <img src={b.image_url} alt={b.title} className="h-14 w-24 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-bold text-[#04245C]">Banner #{b.id}</p>
                    <button
                      type="button"
                      onClick={() => {
                        const url = prompt('Update Banner Image URL:', b.image_url);
                        if (url) updateItem('banners', b.id, { ...b, image_url: url }, 'Banner updated!');
                      }}
                      className="text-[11px] font-bold text-[#0284C7] hover:underline"
                    >
                      Change URL
                    </button>
                  </div>
                  <button type="button" onClick={() => deleteItem('banners', b.id, 'Banner deleted')} className="text-[#D61F26] p-1.5">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SERVICES & PRICES */}
      {section === 'services' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-black text-[#04245C]">Add Service</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Service Name" value={newService.name} onChange={(e) => setNewService({ ...newService, name: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Price Label (e.g. ₹600 / day)" value={newService.price_label} onChange={(e) => setNewService({ ...newService, price_label: e.target.value })} />
              <input type="number" className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Base Price" value={newService.base_price} onChange={(e) => setNewService({ ...newService, base_price: Number(e.target.value) })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2 text-sm sm:col-span-3" placeholder="Image URL" value={newService.image_url} onChange={(e) => setNewService({ ...newService, image_url: e.target.value })} />
            </div>
            <button type="button" onClick={() => createItem('services', newService, 'Service added!')} className="btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-black uppercase">
              <Plus className="h-4 w-4" /> Add Service
            </button>
          </div>
          <div className="space-y-2.5">
            {(siteData?.services || []).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <img src={s.image_url} alt={s.name} className="h-12 w-16 rounded-lg object-cover" />
                  <div>
                    <p className="text-sm font-extrabold text-[#04245C]">{s.name}</p>
                    <p className="text-xs font-black text-[#D61F26]">{s.price_label}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPrice = prompt(`New price (number) for ${s.name}:`, String(s.base_price));
                      if (nextPrice !== null) {
                        const nextLabel = prompt('Price Label:', s.price_label) || s.price_label;
                        updateItem('services', s.id, { ...s, base_price: Number(nextPrice) || 0, price_label: nextLabel }, 'Price updated!');
                      }
                    }}
                    className="rounded-full bg-[#04245C] px-3.5 py-1.5 text-xs font-bold text-sky-200"
                  >
                    Edit Price
                  </button>
                  <button type="button" onClick={() => deleteItem('services', s.id, 'Service deleted')} className="text-[#D61F26] p-1.5">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOTELS & CAMPS */}
      {section === 'hotels' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-black text-[#04245C]">Add Room / Camp</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Name" value={newHotel.name} onChange={(e) => setNewHotel({ ...newHotel, name: e.target.value })} />
              <input type="number" className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Price" value={newHotel.price} onChange={(e) => setNewHotel({ ...newHotel, price: Number(e.target.value) })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2 text-sm" placeholder="Image URL" value={newHotel.image_url} onChange={(e) => setNewHotel({ ...newHotel, image_url: e.target.value })} />
            </div>
            <button type="button" onClick={() => createItem('hotels', newHotel, 'Added!')} className="btn-gold rounded-full px-5 py-2.5 text-xs font-black uppercase">
              <Plus className="h-4 w-4 inline" /> Add
            </button>
          </div>
          <div className="space-y-2.5">
            {(siteData?.hotels || []).map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-2xl border border-sky-200 bg-white p-4">
                <div>
                  <p className="text-sm font-extrabold text-[#04245C]">{h.name}</p>
                  <p className="text-xs font-black text-[#D61F26]">₹{h.price} / {h.price_unit}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = prompt(`New price for ${h.name}:`, String(h.price));
                      if (next !== null) updateItem('hotels', h.id, { ...h, price: Number(next) || h.price }, 'Price updated!');
                    }}
                    className="rounded-full bg-[#04245C] px-3 py-1.5 text-xs font-bold text-sky-200"
                  >
                    Edit Price
                  </button>
                  <button type="button" onClick={() => deleteItem('hotels', h.id, 'Deleted')} className="text-[#D61F26] p-1.5"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCOOTY */}
      {section === 'vehicles' && (
        <div className="space-y-3">
          {(siteData?.vehicles || []).map((v) => (
            <div key={v.id} className="flex items-center justify-between rounded-2xl border border-sky-200 bg-white p-5">
              <div>
                <p className="text-base font-black text-[#04245C]">{v.name}</p>
                <p className="text-sm font-black text-[#D61F26]">₹{v.price_per_day} / day</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = prompt('New Scooty price per day (INR):', String(v.price_per_day));
                  if (next !== null) updateItem('vehicles', v.id, { ...v, price_per_day: Number(next) || 600 }, 'Scooty price updated!');
                }}
                className="btn-gold rounded-full px-4 py-2 text-xs font-black uppercase"
              >
                Edit Price
              </button>
            </div>
          ))}
        </div>
      )}

      {/* GALLERY VIDEOS & PHOTOS */}
      {section === 'gallery' && (
        <div className="space-y-6">
          <form onSubmit={handleGalleryAdd} className="rounded-3xl border border-sky-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-black text-[#04245C]">Add 24x7 Live Video or Photo</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm sm:col-span-2" placeholder="Paste Cloudinary Video/Image URL" value={galUrl} onChange={(e) => setGalUrl(e.target.value)} />
              <select className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm font-bold text-[#04245C]" value={galType} onChange={(e) => setGalType(e.target.value)}>
                <option value="video">Video (9:16 Live)</option>
                <option value="image">Image</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <input type="file" accept="image/*,video/*" onChange={(e) => setGalFile(e.target.files?.[0] || null)} className="text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-sky-100 file:px-4 file:py-2 file:text-xs file:font-bold file:text-[#04245C]" />
              <button type="submit" disabled={galUploading} className="btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-black uppercase">
                <Upload className="h-4 w-4" /> {galUploading ? 'Saving...' : 'Add to Gallery'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {(siteData?.gallery || []).map((g) => (
              <div key={g.id} className="overflow-hidden rounded-2xl border border-sky-200 bg-white">
                {g.media_type === 'video' ? (
                  <video src={g.media_url} className="aspect-[9/16] w-full object-cover bg-black" muted />
                ) : (
                  <img src={g.media_url} alt={g.title} className="aspect-[9/16] w-full object-cover" />
                )}
                <div className="flex items-center justify-between p-2.5">
                  <span className="truncate text-xs font-bold text-[#04245C]">{g.title}</span>
                  <button type="button" onClick={() => deleteItem('gallery', g.id, 'Removed!')} className="text-[#D61F26]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTACT & SOCIAL */}
      {section === 'contact' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-black text-[#04245C]">Contact Owner Info</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="Phone" value={contact.phone || ''} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="WhatsApp" value={contact.whatsapp || ''} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="Email" value={contact.email || ''} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="UPI ID (optional)" value={contact.upiId || ''} onChange={(e) => setContact({ ...contact, upiId: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm sm:col-span-2" placeholder="Address" value={contact.address || ''} onChange={(e) => setContact({ ...contact, address: e.target.value })} />
            </div>
            <button type="button" onClick={() => saveSetting('contact', contact)} className="btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-black uppercase">
              <Save className="h-4 w-4" /> Save Contact
            </button>
          </div>

          <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-black text-[#04245C]">Instagram & Facebook Links</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm sm:col-span-2" placeholder="Instagram URL" value={social.instagram || ''} onChange={(e) => setSocial({ ...social, instagram: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="Facebook Display Name" value={social.facebookLabel || ''} onChange={(e) => setSocial({ ...social, facebookLabel: e.target.value })} />
              <input className="rounded-xl border border-sky-200 px-3 py-2.5 text-sm" placeholder="Facebook Profile URL" value={social.facebook || ''} onChange={(e) => setSocial({ ...social, facebook: e.target.value })} />
            </div>
            <button type="button" onClick={() => saveSetting('social', social)} className="btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-black uppercase">
              <Save className="h-4 w-4" /> Save Social Links
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
