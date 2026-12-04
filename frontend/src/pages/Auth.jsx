import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../services/api.js';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try { await login(values); navigate('/'); } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  }
  return <AuthFrame title="Chào mừng trở lại" subtitle="Đăng nhập để tiếp tục hành trình học tập."><form onSubmit={submit} className="space-y-4">
    {error && <p className="notice-error">{error}</p>}
    <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="email" required placeholder="ban@email.com" /></label>
    <PasswordField label="Mật khẩu" name="password" autoComplete="current-password" required placeholder="Nhập mật khẩu" />
    <div className="text-right"><Link to="/forgot-password" className="text-sm font-bold text-brand-600">Quên mật khẩu?</Link></div>
    <button className="button-primary w-full" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    <p className="pt-1 text-center text-sm text-muted">Chưa có tài khoản? <Link to="/register" className="font-bold text-brand-600">Đăng ký ngay</Link></p>
  </form></AuthFrame>;
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.password !== values.confirmPassword) { setBusy(false); setError('Mật khẩu xác nhận chưa khớp'); return; }
    delete values.confirmPassword;
    try { await register(values); navigate('/'); } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  }
  return <AuthFrame title="Tạo tài khoản mới" subtitle="Tham gia cộng đồng chia sẻ tri thức."><form onSubmit={submit} className="space-y-4">
    {error && <p className="notice-error">{error}</p>}
    <label className="block"><span className="label">Họ và tên</span><input className="field" name="name" required maxLength="80" placeholder="Nguyễn Minh Anh" /></label>
    <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="email" required placeholder="ban@email.com" /></label>
    <PasswordField label="Mật khẩu" name="password" autoComplete="new-password" minLength="8" required placeholder="Tối thiểu 8 ký tự" />
    <PasswordField label="Nhập lại mật khẩu" name="confirmPassword" autoComplete="new-password" minLength="8" required placeholder="Nhập lại mật khẩu" />
    <button className="button-primary w-full" disabled={busy}>{busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}</button>
    <p className="pt-1 text-center text-sm text-muted">Đã có tài khoản? <Link to="/login" className="font-bold text-brand-600">Đăng nhập</Link></p>
  </form></AuthFrame>;
}

export function ForgotPassword() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const { data } = await api.post('/auth/forgot-password', Object.fromEntries(new FormData(event.currentTarget)));
      setMessage(data.demoResetUrl ? `Demo reset: ${data.demoResetUrl}` : data.message);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setBusy(false); }
  }
  return <AuthFrame title="Quên mật khẩu" subtitle="Nhập email để nhận liên kết đặt lại mật khẩu."><form onSubmit={submit} className="space-y-4">
    {error && <p className="notice-error">{error}</p>}
    {message && <p className="notice-success break-all">{message}</p>}
    <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" required /></label>
    <button className="button-primary w-full" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}</button>
    <p className="text-center text-sm"><Link to="/login" className="font-bold text-brand-600">Quay lại đăng nhập</Link></p>
  </form></AuthFrame>;
}

export function ResetPassword() {
  const { token } = useParams();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.password !== values.confirmPassword) {
      setBusy(false); setError('Mật khẩu xác nhận chưa khớp'); return;
    }
    try {
      const { data } = await api.post('/auth/reset-password', { token, password: values.password });
      setMessage(data.message);
      event.currentTarget.reset();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setBusy(false); }
  }
  return <AuthFrame title="Đặt lại mật khẩu" subtitle="Tạo mật khẩu mới cho tài khoản của bạn."><form onSubmit={submit} className="space-y-4">
    {error && <p className="notice-error">{error}</p>}
    {message && <p className="notice-success">{message}</p>}
    <PasswordField label="Mật khẩu mới" name="password" minLength="8" required />
    <PasswordField label="Xác nhận mật khẩu" name="confirmPassword" minLength="8" required />
    <button className="button-primary w-full" disabled={busy}>{busy ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}</button>
  </form></AuthFrame>;
}

function PasswordField({ label, name, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  return <label className="block">
    <span className="label">{label}</span>
    <span className="relative block">
      <input className="field pr-16" name={name} type={visible ? 'text' : 'password'} {...inputProps} />
      <button
        type="button"
        className="absolute inset-y-0 right-3 my-auto h-8 text-xs font-bold text-brand-600 hover:text-brand-700"
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? 'Ẩn' : 'Hiện'}
      </button>
    </span>
  </label>;
}

function AuthFrame({ title, subtitle, children }) {
  return <div className="page-wrap grid min-h-[70vh] place-items-center py-12"><div className="w-full max-w-[460px] rounded-3xl border border-blue-100 bg-white p-7 shadow-card sm:p-9">
    <div className="mb-7 text-center"><span className="relative mx-auto mb-4 grid h-14 w-14 place-items-center overflow-hidden rounded-2xl bg-white"><img src="/logo.png" alt="StudyShare" className="absolute h-24 w-24 max-w-none object-cover" /></span><h1 className="text-2xl font-extrabold text-ink">{title}</h1><p className="mt-2 text-sm text-muted">{subtitle}</p></div>
    {children}
  </div></div>;
}
