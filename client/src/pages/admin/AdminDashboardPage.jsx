import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  MessageSquare,
  Video,
  Settings,
  LogOut,
  Download,
  Search,
  Check,
  X,
  Eye,
  Database,
  ExternalLink,
  Bell,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { StatusBadge } from '../../components/StatusBadge';
import { useSiteData } from '../../context/SiteContext';
import { AdminCmsPanel } from './AdminCmsPanel';
import { adminFetch, clearAdminToken, getAdminToken, saveAdminToken } from '../../utils/adminAuth';

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { siteData } = useSiteData();
  const services = siteData?.services || [];

  const [admin, setAdmin] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const [dashboard, setDashboard] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [securityData, setSecurityData] = useState({ logs: [], lockouts: [] });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [liveAlert, setLiveAlert] = useState('');

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [serviceFilter, setServiceFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');

  const tokenQs = getAdminToken() ? `?token=${encodeURIComponent(getAdminToken())}` : '';

  const loadDashboard = useCallback(async () => {
    const res = await adminFetch('/api/admin/dashboard');
    if (res.ok) setDashboard(await res.json());
  }, []);

  const loadBookings = useCallback(async () => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (statusFilter !== 'All') qs.set('status', statusFilter);
    if (serviceFilter !== 'All') qs.set('service', serviceFilter);
    if (dateFilter) qs.set('date', dateFilter);
    const res = await adminFetch(`/api/admin/bookings?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setBookings(data.bookings || []);
    }
  }, [q, statusFilter, serviceFilter, dateFilter]);

  const loadEnquiries = useCallback(async () => {
    const res = await adminFetch('/api/admin/enquiries');
    if (res.ok) {
      const data = await res.json();
      setEnquiries(data.enquiries || []);
    }
  }, []);

  const loadSecurity = useCallback(async () => {
    const res = await adminFetch('/api/admin/security');
    if (res.ok) {
      setSecurityData(await res.json());
    }
  }, []);

  useEffect(() => {
    (async () => {
      const res = await adminFetch('/api/admin/me');
      if (!res.ok) {
        clearAdminToken();
        navigate('/admin/login', { replace: true });
        return;
      }
      const data = await res.json();
      setAdmin(data.admin);
      setAuthChecked(true);
    })();
  }, [navigate]);

  useEffect(() => {
    if (!authChecked) return;
    loadDashboard();
    loadBookings();
    loadEnquiries();
    loadSecurity();
  }, [authChecked, loadDashboard, loadBookings, loadEnquiries, loadSecurity]);

  useEffect(() => {
    if (!authChecked) return;
    const es = new EventSource(`/api/admin/events${tokenQs}`);
    es.addEventListener('booking_created', (ev) => {
      try {
        const b = JSON.parse(ev.data);
        setLiveAlert(`New booking ${b.booking_id} — ${b.customer_name} (${b.service_name})`);
        loadDashboard();
        loadBookings();
      } catch {
        // ignore
      }
    });
    es.addEventListener('booking_updated', () => {
      loadDashboard();
      loadBookings();
    });
    return () => es.close();
  }, [authChecked, loadDashboard, loadBookings, tokenQs]);

  async function updateBooking(id, patch) {
    const res = await adminFetch(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      if (selectedBooking?.id === id) setSelectedBooking(data.booking);
      loadDashboard();
      loadBookings();
    }
  }

  async function handleLogout() {
    await adminFetch('/api/admin/logout', { method: 'POST' });
    clearAdminToken();
    navigate('/admin/login', { replace: true });
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8FD] text-xs font-bold text-[#04245C]">
        Loading Admin Panel...
      </div>
    );
  }

  const stats = dashboard?.stats || {};
  const maxStatusCount = Math.max(1, ...(dashboard?.charts?.byStatus || []).map((c) => c.count));

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8FD] lg:flex-row">
      {/* Royal Navy Admin Sidebar */}
      <aside className="w-full bg-[#04245C] text-sky-100 lg:w-64 lg:shrink-0 border-b-2 border-[#0284C7] lg:border-b-0 lg:border-r-2">
        <div className="flex items-center justify-between border-b border-white/15 p-5">
          <BrandLogo light />
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
          {[
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'bookings', label: 'Bookings', icon: CalendarCheck, badge: stats.pendingBookings },
            { id: 'enquiries', label: 'Enquiries', icon: MessageSquare, badge: stats.newEnquiries },
            { id: 'gallery', label: 'Videos & Gallery', icon: Video },
            { id: 'cms', label: 'Manage Website', icon: Settings },
            { id: 'security', label: 'Security', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition ${
                  activeTab === item.id ? 'bg-[#D61F26] text-white' : 'text-sky-100 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="rounded-full bg-[#D61F26] px-2 py-0.5 text-[10px] font-black text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-white/15 p-4 space-y-2 lg:block">
          <a
            href={`/api/admin/backup${tokenQs}`}
            className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            <Database className="h-4 w-4 text-sky-200" />
            DB Backup
          </a>
          <Link
            to="/"
            className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            <ExternalLink className="h-4 w-4 text-sky-300" />
            View Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" />
            Logout ({admin?.email})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8">
        {liveAlert && (
          <div className="mb-5 flex items-center justify-between rounded-2xl border-2 border-[#0284C7] bg-white px-5 py-3 text-xs font-black text-[#04245C] shadow">
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#D61F26]" /> {liveAlert}
            </span>
            <button type="button" onClick={() => setLiveAlert('')} className="text-[#0284C7] underline">
              OK
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-black text-[#04245C] sm:text-3xl">Dashboard</h1>
              <a
                href={`/api/admin/bookings/export/csv${tokenQs}`}
                className="btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black uppercase"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Total Bookings', val: stats.totalBookings ?? 0, color: 'text-[#04245C]' },
                { label: 'New Today', val: stats.newBookings ?? 0, color: 'text-[#0284C7]' },
                { label: 'Pending', val: stats.pendingBookings ?? 0, color: 'text-[#D61F26]' },
                { label: 'Confirmed', val: stats.confirmedBookings ?? 0, color: 'text-emerald-700' },
                { label: 'Completed', val: stats.completedBookings ?? 0, color: 'text-sky-700' },
                { label: 'Cancelled', val: stats.cancelledBookings ?? 0, color: 'text-slate-500' },
                { label: 'Customers', val: stats.totalCustomers ?? 0, color: 'text-[#04245C]' },
                { label: 'New Enquiries', val: stats.newEnquiries ?? 0, color: 'text-[#D61F26]' },
              ].map((card, i) => (
                <div key={i} className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-400 uppercase">{card.label}</p>
                  <p className={`mt-1 text-3xl font-black ${card.color}`}>{card.val}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl border border-sky-200 bg-white p-6">
                <h2 className="font-display text-base font-black text-[#04245C]">By Status</h2>
                <div className="mt-4 space-y-3">
                  {(dashboard?.charts?.byStatus || []).map((row) => (
                    <div key={row.status}>
                      <div className="flex justify-between text-xs font-bold text-[#04245C]">
                        <span>{row.status}</span>
                        <span>{row.count}</span>
                      </div>
                      <div className="mt-1 h-2.5 w-full rounded-full bg-sky-100">
                        <div
                          className="h-2.5 rounded-full bg-[#04245C]"
                          style={{ width: `${(row.count / maxStatusCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-sky-200 bg-white p-6">
                <h2 className="font-display text-base font-black text-[#04245C]">Top Services</h2>
                <div className="mt-4 space-y-2.5">
                  {(dashboard?.charts?.byService || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No bookings yet.</p>
                  ) : (
                    dashboard.charts.byService.map((row) => (
                      <div key={row.name} className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#04245C]">{row.name}</span>
                        <span className="rounded-full bg-[#D61F26] px-2.5 py-0.5 text-[#04245C]">{row.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-black text-[#04245C]">Bookings</h1>
              <a
                href={`/api/admin/bookings/export/csv${tokenQs}`}
                className="btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black uppercase"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </a>
            </div>

            <div className="grid gap-3 rounded-2xl border border-sky-200 bg-white p-4 sm:grid-cols-4">
              <div className="relative">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Name, mobile, ID..."
                  className="w-full rounded-xl border border-sky-200 py-2 pr-3 pl-9 text-xs font-semibold outline-none"
                />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-sky-200 px-3 py-2 text-xs font-bold text-[#04245C]">
                <option value="All">All Statuses</option>
                <option>Pending</option>
                <option>Confirmed</option>
                <option>Completed</option>
                <option>Rejected</option>
                <option>Cancelled</option>
              </select>
              <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} className="rounded-xl border border-sky-200 px-3 py-2 text-xs font-bold text-[#04245C]">
                <option value="All">All Services</option>
                {services.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
              <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="rounded-xl border border-sky-200 px-3 py-2 text-xs" />
            </div>

            <div className="overflow-x-auto rounded-3xl border border-sky-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-sky-100 bg-[#04245C] text-white uppercase">
                  <tr>
                    <th className="p-4">ID</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Service</th>
                    <th className="p-4">Date & Total</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-sky-50/50">
                      <td className="p-4 font-mono font-black text-[#04245C]">{b.booking_id}</td>
                      <td className="p-4">
                        <p className="font-bold text-[#04245C]">{b.customer_name}</p>
                        <p className="text-slate-500">+91 {b.mobile}</p>
                      </td>
                      <td className="p-4 font-bold">{b.service_name}</td>
                      <td className="p-4">
                        <p className="font-semibold">{b.travel_date}</p>
                        <p className="font-black text-[#D61F26]">{b.estimated_total > 0 ? `₹${b.estimated_total}` : 'On Call'}</p>
                      </td>
                      <td className="p-4"><StatusBadge status={b.status} /></td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {b.status === 'Pending' && (
                            <>
                              <button type="button" onClick={() => updateBooking(b.id, { status: 'Confirmed' })} className="rounded-lg bg-emerald-100 p-1.5 text-emerald-800" title="Confirm">
                                <Check className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => updateBooking(b.id, { status: 'Rejected' })} className="rounded-lg bg-rose-100 p-1.5 text-rose-800" title="Reject">
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button type="button" onClick={() => { setSelectedBooking(b); setNotesDraft(b.admin_notes || ''); }} className="rounded-lg border border-sky-200 p-1.5 text-[#04245C]">
                            <Eye className="h-4 w-4" />
                          </button>
                          <a href={`/api/admin/bookings/${b.id}/pdf${tokenQs}`} className="rounded-lg border border-sky-200 p-1.5 text-[#04245C]">
                            <Download className="h-4 w-4" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'enquiries' && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-black text-[#04245C]">Enquiries</h1>
            {enquiries.map((enq) => (
              <div key={enq.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-white p-5">
                <div>
                  <p className="font-extrabold text-[#04245C]">{enq.name} · +91 {enq.mobile}</p>
                  <p className="text-xs font-bold text-[#0284C7]">{enq.topic}</p>
                  <p className="mt-1 text-sm text-slate-600">{enq.message}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(`/api/admin/enquiries/${enq.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ status: enq.status === 'New' ? 'Resolved' : 'New' }),
                    });
                    loadEnquiries();
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                    enq.status === 'New' ? 'bg-[#D61F26] text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {enq.status}
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'gallery' && <AdminCmsPanel initialSection="gallery" />}
        {activeTab === 'cms' && <AdminCmsPanel initialSection="branding" />}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-black text-[#04245C]">Security & Login Protection</h1>

            <div className="rounded-3xl border border-sky-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-black text-[#04245C]">Change Admin Password</h2>
              {pwdMsg && <p className="text-xs font-bold text-emerald-700">{pwdMsg}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="password"
                  placeholder="Current Password"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm"
                />
                <input
                  type="password"
                  placeholder="New Password (min 8 chars)"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  setPwdMsg('');
                  const res = await adminFetch('/api/admin/change-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(pwdForm),
                  });
                  const d = await res.json();
                  if (!res.ok) return alert(d.error || 'Could not update password');
                  if (d.token) saveAdminToken(d.token);
                  setPwdForm({ currentPassword: '', newPassword: '' });
                  setPwdMsg('Password updated! All other devices have been logged out.');
                }}
                className="btn-gold rounded-full px-5 py-2.5 text-xs font-black uppercase"
              >
                Update Password
              </button>
            </div>

            <div className="rounded-3xl border border-sky-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-black text-[#04245C]">Active Lockouts</h2>
                {securityData.lockouts?.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch('/api/admin/security/unlock', { method: 'POST' });
                      loadSecurity();
                    }}
                    className="rounded-full bg-[#D61F26] px-3 py-1 text-xs font-bold text-white"
                  >
                    Clear All Lockouts
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {securityData.lockouts?.length > 0
                  ? `${securityData.lockouts.length} IP/device lockout(s) currently active.`
                  : 'No locked devices right now.'}
              </p>
            </div>

            <div className="overflow-x-auto rounded-3xl border border-sky-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#04245C] text-white uppercase">
                  <tr>
                    <th className="p-3">Time</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">IP</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {(securityData.logs || []).map((log) => (
                    <tr key={log.id}>
                      <td className="p-3 whitespace-nowrap">{log.created_at}</td>
                      <td className="p-3 font-semibold">{log.email}</td>
                      <td className="p-3 font-mono">{log.ip}</td>
                      <td className="p-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            log.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'LOCKED'
                              ? 'bg-sky-100 text-[#04245C]'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04245C]/60 p-4">
            <div className="w-full max-w-lg rounded-3xl border-2 border-[#0284C7] bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-sky-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-black text-[#D61F26]">{selectedBooking.booking_id}</span>
                  <h2 className="text-lg font-black text-[#04245C]">{selectedBooking.customer_name}</h2>
                </div>
                <button type="button" onClick={() => setSelectedBooking(null)}><X className="h-5 w-5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-400">Mobile</span><p className="font-bold">+91 {selectedBooking.mobile}</p></div>
                <div><span className="text-slate-400">Service</span><p className="font-bold">{selectedBooking.service_name}</p></div>
                <div><span className="text-slate-400">Date</span><p className="font-bold">{selectedBooking.travel_date} (Qty {selectedBooking.people_count})</p></div>
                <div><span className="text-slate-400">Total</span><p className="font-black text-[#D61F26]">{selectedBooking.estimated_total > 0 ? `₹${selectedBooking.estimated_total}` : 'On Call'}</p></div>
              </div>

              <div className="flex flex-wrap gap-2">
                {['Pending', 'Confirmed', 'Completed', 'Rejected', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateBooking(selectedBooking.id, { status: st })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                      selectedBooking.status === st
                        ? 'bg-[#04245C] text-white border-[#04245C]'
                        : 'border-sky-200 text-[#04245C]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Admin note..."
                  className="w-full rounded-xl border border-sky-200 px-3 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateBooking(selectedBooking.id, { admin_notes: notesDraft })}
                  className="btn-gold mt-2 rounded-full px-4 py-2 text-xs font-black uppercase"
                >
                  Save Note
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
