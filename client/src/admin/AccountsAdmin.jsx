import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { Field, useToast } from './ui.jsx';

export default function AccountsAdmin() {
  const { admin } = useAdmin();
  const notify = useToast();
  const [admins, setAdmins] = useState([]);
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    api('/admin/admins').then(setAdmins).catch(err => notify(err.message, 'error'));
  }, [notify]);

  const create = async event => {
    event.preventDefault();
    try {
      setAdmins(await api('/admin/admins', { method: 'POST', body: newAdmin }));
      setNewAdmin({ name: '', email: '', password: '' });
      notify('Administrador creado.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const remove = async target => {
    if (!window.confirm(`¿Quitar el acceso de ${target.email}?`)) return;
    try {
      setAdmins(await api(`/admin/admins/${target.id}`, { method: 'DELETE' }));
      notify('Acceso eliminado.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const changePassword = async event => {
    event.preventDefault();
    try {
      await api('/admin/account/password', { method: 'PUT', body: passwords });
      setPasswords({ currentPassword: '', newPassword: '' });
      notify('Contraseña actualizada.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Administradores</h1>
          <p>Personas con acceso a este panel.</p>
        </div>
      </div>

      <div className="card">
        <h2>Accesos</h2>
        <p className="hint">Todos los administradores pueden editar todo.</p>
        {admins.map(a => (
          <div key={a.id} className="list-item">
            <div className="grow">
              <strong>
                {a.name || a.email} {a.id === admin.id && <span className="badge pink">Tú</span>}
              </strong>
              <small>{a.email}</small>
            </div>
            {a.id !== admin.id && (
              <button className="btn btn-sm btn-danger" onClick={() => remove(a)}>
                Quitar acceso
              </button>
            )}
          </div>
        ))}

        <form className="form-grid form-grid-3" style={{ marginTop: 18 }} onSubmit={create}>
          <Field label="Nombre">
            <input value={newAdmin.name} onChange={e => setNewAdmin(v => ({ ...v, name: e.target.value }))} />
          </Field>
          <Field label="Correo *">
            <input
              type="email"
              required
              value={newAdmin.email}
              onChange={e => setNewAdmin(v => ({ ...v, email: e.target.value }))}
            />
          </Field>
          <Field label="Contraseña * (mín. 8)">
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newAdmin.password}
              onChange={e => setNewAdmin(v => ({ ...v, password: e.target.value }))}
            />
          </Field>
          <div className="full">
            <button className="btn btn-dark">+ Agregar administrador</button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Cambiar mi contraseña</h2>
        <p className="hint">{admin.email}</p>
        <form className="form-grid" onSubmit={changePassword}>
          <Field label="Contraseña actual">
            <input
              type="password"
              required
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={e => setPasswords(v => ({ ...v, currentPassword: e.target.value }))}
            />
          </Field>
          <Field label="Nueva contraseña (mín. 8)">
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={e => setPasswords(v => ({ ...v, newPassword: e.target.value }))}
            />
          </Field>
          <div className="full">
            <button className="btn btn-primary">Actualizar contraseña</button>
          </div>
        </form>
      </div>
    </>
  );
}
