import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

const demos = [
  { label: 'Admin (Hotel Approval Portal)', email: 'admin@ghurbodesh.com', password: 'admin123' },
  { label: 'Traveler (Wishlist)', email: 'traveler@ghurbodesh.com', password: 'traveler123' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/explore', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB] p-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-white p-8">
        <Logo subtitle="SIGN IN" />
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="field-label">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" />
          </div>
          <div>
            <label className="field-label">Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" />
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
          <button className="btn-primary w-full !py-2.5" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <div className="mt-6 border-t border-line pt-4">
          <p className="mb-2 text-[11px] text-gray-500">Demo accounts (click to fill)</p>
          {demos.map((d) => (
            <button key={d.email} type="button" className="mb-2 block w-full rounded-md border border-line px-3 py-2 text-left text-xs hover:bg-surface"
              onClick={() => { setEmail(d.email); setPassword(d.password); }}>
              <span className="font-medium">{d.label}</span>
              <span className="block text-[10px] text-gray-500">{d.email}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
