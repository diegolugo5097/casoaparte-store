import { useState } from 'react';
import { api } from '../lib/api.js';
import { imageUrl, whatsappLink } from '../lib/format.js';
import { useAdmin } from './AdminApp.jsx';
import { SaveBar } from './ContentAdmin.jsx';
import { Drawer, Field, ImageField, Switch, useToast } from './ui.jsx';
import { useSiteForm } from './useSiteForm.js';

function FaqEditor({ faq, onClose }) {
  const { setData } = useAdmin();
  const notify = useToast();
  const isNew = !faq.id;
  const [form, setForm] = useState({ question: '', answer: '', keywords: '', active: true, ...faq });
  const [error, setError] = useState('');
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const save = async () => {
    setError('');
    try {
      const faqs = await api(isNew ? '/admin/faqs' : `/admin/faqs/${faq.id}`, {
        method: isNew ? 'POST' : 'PUT',
        body: form
      });
      setData(d => ({ ...d, faqs }));
      notify('Pregunta guardada.');
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Drawer
      title={isNew ? 'Nueva pregunta' : 'Editar pregunta'}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={save}>
            Guardar
          </button>
        </>
      }
    >
      <div className="stack">
        {error && <div className="error-box">{error}</div>}
        <Field label="Pregunta *" hint="Las 4 primeras aparecen como botones al abrir el chat.">
          <input value={form.question} onChange={e => set('question', e.target.value)} />
        </Field>
        <Field label="Respuesta *">
          <textarea rows={5} value={form.answer} onChange={e => set('answer', e.target.value)} />
        </Field>
        <Field
          label="Palabras clave"
          hint="Separadas por comas. Si el cliente escribe alguna, el bot responde con esta pregunta. Ej: envio, domicilio, ciudad"
        >
          <input value={form.keywords || ''} onChange={e => set('keywords', e.target.value)} />
        </Field>
        <Field label="Orden">
          <input type="number" value={form.sortOrder ?? ''} onChange={e => set('sortOrder', e.target.value)} />
        </Field>
        <Switch checked={form.active} onChange={v => set('active', v)} label="Activa" />
      </div>
    </Drawer>
  );
}

export default function BotAdmin() {
  const { data, setData } = useAdmin();
  const notify = useToast();
  const { form, set, setBot, save, busy, dirty } = useSiteForm();
  const [editing, setEditing] = useState(null);
  const bot = form.bot;

  const removeFaq = async faq => {
    if (!window.confirm(`¿Eliminar la pregunta "${faq.question}"?`)) return;
    try {
      const faqs = await api(`/admin/faqs/${faq.id}`, { method: 'DELETE' });
      setData(d => ({ ...d, faqs }));
      notify('Pregunta eliminada.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Bot y WhatsApp</h1>
          <p>El asistente de la tienda y el número al que llegan las consultas.</p>
        </div>
        <SaveBar dirty={dirty} busy={busy} onSave={save} />
      </div>

      <div className="card">
        <h2>WhatsApp</h2>
        <p className="hint">Todos los botones de la tienda (productos, bot y botón flotante) abren este chat.</p>
        <div className="form-grid">
          <Field label="Número con indicativo" hint="Solo números. Colombia: 57 + celular. Ej: 573237478096">
            <input
              inputMode="numeric"
              value={form.whatsappNumber}
              onChange={e => set('whatsappNumber', e.target.value.replace(/\D/g, ''))}
            />
          </Field>
          <Field label="Mensaje inicial" hint="Texto que llega pre-escrito al abrir el chat general.">
            <input value={form.whatsappGreeting} onChange={e => set('whatsappGreeting', e.target.value)} />
          </Field>
        </div>
        <a
          className="btn btn-sm"
          style={{ marginTop: 14 }}
          href={whatsappLink(form.whatsappNumber, form.whatsappGreeting)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Probar enlace ↗
        </a>
      </div>

      <div className="card">
        <div className="row">
          <div>
            <h2>Asistente</h2>
            <p className="hint" style={{ marginBottom: 0 }}>
              Personaje, nombre y mensajes del bot.
            </p>
          </div>
          <span className="spacer" />
          <Switch checked={bot.enabled} onChange={v => setBot('enabled', v)} label="Bot activo" />
        </div>

        <div className="bot-preview" style={{ margin: '18px 0' }}>
          {imageUrl(bot.avatarImageId) && <img src={imageUrl(bot.avatarImageId)} alt="" />}
          <div>
            <strong>{bot.name}</strong>
            <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>{bot.tagline}</div>
            <p>{bot.greeting}</p>
          </div>
        </div>

        <div className="form-grid">
          <Field label="Nombre del bot">
            <input value={bot.name} onChange={e => setBot('name', e.target.value)} />
          </Field>
          <Field label="Subtítulo">
            <input value={bot.tagline} onChange={e => setBot('tagline', e.target.value)} />
          </Field>
          <Field label="Saludo" className="full">
            <textarea rows={3} value={bot.greeting} onChange={e => setBot('greeting', e.target.value)} />
          </Field>
          <Field label="Burbuja de invitación" hint="Aparece junto al bot a los 5 segundos.">
            <input value={bot.teaser} onChange={e => setBot('teaser', e.target.value)} />
          </Field>
          <Field label="Respuesta cuando no entiende" hint="Después ofrece pasar a WhatsApp.">
            <input value={bot.fallback} onChange={e => setBot('fallback', e.target.value)} />
          </Field>
          <Field label="Avatar (cara)" hint="Imagen cuadrada; se muestra en círculo.">
            <ImageField round value={bot.avatarImageId} onChange={id => setBot('avatarImageId', id)} maxSize={400} />
          </Field>
          <Field label="Ilustración completa" hint="Se usa si no hay avatar.">
            <ImageField value={bot.mascotImageId} onChange={id => setBot('mascotImageId', id)} maxSize={1000} />
          </Field>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 14 }}>
          <div>
            <h2>Preguntas frecuentes</h2>
            <p className="hint" style={{ marginBottom: 0 }}>
              El bot también busca productos por nombre automáticamente; aquí defines las respuestas a dudas comunes.
            </p>
          </div>
          <span className="spacer" />
          <button
            className="btn btn-dark btn-sm"
            onClick={() => setEditing({ sortOrder: (data.faqs.at(-1)?.sortOrder || 0) + 10 })}
          >
            + Nueva pregunta
          </button>
        </div>

        {data.faqs.map(faq => (
          <div key={faq.id} className="list-item">
            <div className="grow">
              <strong>
                {faq.question} {!faq.active && <span className="badge">Inactiva</span>}
              </strong>
              <small>{faq.answer}</small>
            </div>
            <button className="btn btn-sm" onClick={() => setEditing(faq)}>
              Editar
            </button>
            <button className="btn btn-sm btn-danger" onClick={() => removeFaq(faq)}>
              ✕
            </button>
          </div>
        ))}
      </div>

      {editing && <FaqEditor faq={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
