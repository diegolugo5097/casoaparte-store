import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './admin.css';
import { api, getToken, setToken } from '../lib/api.js';
import { imageUrl } from '../lib/format.js';
import { Field, ToastProvider } from './ui.jsx';
import Dashboard from './Dashboard.jsx';
import ProductsAdmin from './ProductsAdmin.jsx';
import CategoriesAdmin from './CategoriesAdmin.jsx';
import ContentAdmin from './ContentAdmin.jsx';
import BotAdmin from './BotAdmin.jsx';
import AccountsAdmin from './AccountsAdmin.jsx';
import OrdersAdmin from './OrdersAdmin.jsx';
import PaymentsAdmin from './PaymentsAdmin.jsx';
import ReviewsAdmin from './ReviewsAdmin.jsx';

const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token, admin } = await api('/admin/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false
      });
      setToken(token);
      onLogin(admin);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card stack" onSubmit={submit}>
        <div>
          <img src="/favicon.png" alt="" />
          <h1>Panel de CasoAparte</h1>
          <p>Ingresa para administrar la tienda.</p>
        </div>
        <Field label="Correo">
          <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
        </Field>
        <Field label="Contraseña">
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
        </Field>
        {error && <div className="error-box">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Ingresando…' : 'Ingresar'}
        </button>
        <a href="/" style={{ textAlign: 'center', fontSize: '0.8rem', color: '#667085' }}>
          ← Volver a la tienda
        </a>
      </form>
    </div>
  );
}

const NAV = [
  ['', 'Resumen', '◧'],
  ['pedidos', 'Pedidos', '🧾'],
  ['productos', 'Productos', '▦'],
  ['categorias', 'Categorías', '◈'],
  ['resenas', 'Reseñas', '★'],
  ['contenido', 'Contenido del sitio', '✎'],
  ['pagos', 'Pagos', '$'],
  ['bot', 'Bot y WhatsApp', '☺'],
  ['cuentas', 'Administradores', '⚿']
];

function Shell({ admin, onLogout }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  const reload = useCallback(async () => {
    try {
      setData(await api('/admin/overview'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const logo = imageUrl(data?.site?.logoImageId);
  const pendingCount = (data?.orders || []).filter(o => ['pendiente', 'comprobante'].includes(o.status)).length;
  const pendingReviews = (data?.reviews || []).filter(r => r.status === 'pending').length;

  return (
    <AdminContext.Provider value={{ data, setData, reload, admin }}>
      <div className={`admin-shell${menuOpen ? ' menu-open' : ''}`}>
        <aside className="admin-sidebar">
          <a className="admin-brand" href="/admin">
            {logo && <img src={logo} alt="" />}
            <div>
              CasoAparte
              <small>Panel de administrador</small>
            </div>
          </a>

          {NAV.map(([path, label, icon]) => (
            <NavLink
              key={path}
              to={`/admin/${path}`}
              end={path === ''}
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              <span>{icon}</span>
              {label}
              {path === 'pedidos' && pendingCount > 0 && <span className="nav-count">{pendingCount}</span>}
              {path === 'resenas' && pendingReviews > 0 && <span className="nav-count">{pendingReviews}</span>}
            </NavLink>
          ))}

          <div className="admin-sidebar-footer">
            <div className="who">{admin?.email}</div>
            <a className="admin-nav-link" href="/" target="_blank" rel="noopener noreferrer">
              ↗ Ver tienda
            </a>
            <button className="admin-nav-link" onClick={onLogout}>
              ⎋ Cerrar sesión
            </button>
          </div>
        </aside>

        <div>
          <div className="admin-topbar">
            <button onClick={() => setMenuOpen(v => !v)} aria-label="Menú">
              ☰
            </button>
            CasoAparte · Admin
          </div>

          <main className="admin-main" onClick={() => menuOpen && setMenuOpen(false)}>
            {error && <div className="error-box">{error}</div>}
            {!data ? (
              <div className="admin-loading" style={{ minHeight: 300 }}>
                Cargando datos…
              </div>
            ) : (
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="pedidos" element={<OrdersAdmin />} />
                <Route path="pagos" element={<PaymentsAdmin />} />
                <Route path="resenas" element={<ReviewsAdmin />} />
                <Route path="productos" element={<ProductsAdmin />} />
                <Route path="categorias" element={<CategoriesAdmin />} />
                <Route path="contenido" element={<ContentAdmin />} />
                <Route path="bot" element={<BotAdmin />} />
                <Route path="cuentas" element={<AccountsAdmin />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            )}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}

export default function AdminApp() {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(!!getToken());

  useEffect(() => {
    document.title = 'Admin · CasoAparte Store';
    if (!getToken()) return;
    api('/admin/auth/me')
      .then(setAdmin)
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const onLogout = () => setAdmin(null);
    window.addEventListener('casoaparte:logout', onLogout);
    return () => window.removeEventListener('casoaparte:logout', onLogout);
  }, []);

  const logout = () => {
    setToken(null);
    setAdmin(null);
  };

  return (
    <ToastProvider>
      {checking ? (
        <div className="admin-loading">Verificando sesión…</div>
      ) : admin ? (
        <Shell admin={admin} onLogout={logout} />
      ) : (
        <Login onLogin={setAdmin} />
      )}
    </ToastProvider>
  );
}
