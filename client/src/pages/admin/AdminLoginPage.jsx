import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft, ShieldCheck, AlertTriangle } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { adminFetch, saveAdminToken } from '../../utils/adminAuth';

function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  // Auto-skip login if already signed in on this device, and check lockout status
  useEffect(() => {
    (async () => {
      try {
        const res = await adminFetch('/api/admin/me');
        if (res.ok) {
          navigate('/admin', { replace: true });
          return;
        }
        const statusRes = await fetch('/api/admin/login-status', { credentials: 'include' });
        if (statusRes.ok) {
          const st = await statusRes.json();
          if (st.locked && st.remainingSeconds > 0) {
            setRemainingSec(st.remainingSeconds);
            setError(`Too many wrong attempts. Locked for ${Math.ceil(st.remainingSeconds / 60)} min.`);
          }
        }
      } catch {
        // stay on login
      }
    })();
  }, [navigate]);

  // Live ticking lockout countdown
  useEffect(() => {
    if (remainingSec <= 0) return;
    const t = setInterval(() => {
      setRemainingSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [remainingSec]);

  async function handleLogin(e) {
    e.preventDefault();
    if (remainingSec > 0) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.remainingSeconds > 0) {
          setRemainingSec(data.remainingSeconds);
        }
        throw new Error(data.error || 'Invalid email or password.');
      }
      if (data.token) saveAdminToken(data.token);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const isLocked = remainingSec > 0;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F8FD] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-sky-200 bg-white p-8 shadow-xl">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <div className="mt-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-extrabold text-[#04245C]">
            <Lock className="h-3.5 w-3.5 text-[#D61F26]" /> Secure Admin Login
          </span>
          <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> 1 Active Device Session · Escalating Lockout Protection
          </p>
        </div>

        {isLocked && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-[#D61F26] bg-rose-50 px-4 py-3 text-rose-900">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#D61F26]" />
            <div className="text-xs">
              <p className="font-black">Login Temporarily Locked</p>
              <p className="font-semibold">
                Try again in <span className="font-mono text-sm font-black">{formatCountdown(remainingSec)}</span>
              </p>
            </div>
          </div>
        )}

        {error && !isLocked && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#04245C] uppercase">Email</label>
            <input
              type="email"
              required
              disabled={isLocked}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter admin email"
              className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white disabled:opacity-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#04245C] uppercase">Password</label>
            <input
              type="password"
              required
              disabled={isLocked}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-4 py-3 text-sm font-semibold text-[#04245C] outline-none focus:border-[#04245C] focus:bg-white disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={loading || isLocked}
            className="btn-gold w-full rounded-full py-3.5 text-sm font-black uppercase disabled:opacity-50"
          >
            {isLocked ? `Locked (${formatCountdown(remainingSec)})` : loading ? 'Signing In...' : 'Login to Admin Panel'}
          </button>
        </form>

        <Link to="/" className="mt-6 flex items-center justify-center gap-1.5 text-xs font-bold text-[#0284C7] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Website
        </Link>
      </div>
    </div>
  );
}
