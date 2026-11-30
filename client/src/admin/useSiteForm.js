import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { useToast } from './ui.jsx';

/** Formulario sobre la configuración del sitio con guardado único. */
export function useSiteForm() {
  const { data, setData } = useAdmin();
  const notify = useToast();
  const [form, setForm] = useState(() => structuredClone(data.site));
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const set = (key, value) => {
    setForm(f => ({ ...f, [key]: value }));
    setDirty(true);
  };

  const setBot = (key, value) => {
    setForm(f => ({ ...f, bot: { ...f.bot, [key]: value } }));
    setDirty(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const site = await api('/admin/settings', { method: 'PUT', body: form });
      setData(d => ({ ...d, site }));
      setForm(structuredClone(site));
      setDirty(false);
      notify('Cambios publicados en la tienda.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return { form, set, setBot, save, busy, dirty };
}
