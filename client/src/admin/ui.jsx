import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { uploadImages } from '../lib/api.js';
import { imageUrl } from '../lib/format.js';

/* ---------------- Toasts ---------------- */

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((message, type = 'ok') => {
    const id = Math.random();
    setToasts(list => [...list, { id, message, type }]);
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------------- Campos ---------------- */

export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Switch({ checked, onChange, label, pink = false }) {
  return (
    <label className={`switch${pink ? ' pink' : ''}`}>
      <input type="checkbox" checked={!!checked} onChange={event => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

export function Drawer({ title, onClose, footer, children }) {
  return (
    <div className="drawer-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <span className="spacer" />
          <button className="btn btn-sm" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------- Subida de imágenes ---------------- */

function Dropzone({ multiple, onFiles, busy, label }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);

  return (
    <label
      className={`dropzone${over ? ' over' : ''}`}
      onDragOver={event => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.jfif,.heic"
        multiple={multiple}
        onChange={event => {
          if (event.target.files.length) onFiles(event.target.files);
          event.target.value = '';
        }}
      />
      {busy ? 'Subiendo…' : label}
    </label>
  );
}

/** Una sola imagen (logo, hero, categoría, mascota). */
export function ImageField({ value, onChange, round = false, maxSize, lossless = false, label = 'Subir imagen' }) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  const upload = async files => {
    setBusy(true);
    try {
      const [id] = await uploadImages([files[0]], { maxSize, lossless });
      onChange(id);
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="image-field">
      {value ? (
        <img className={`preview${round ? ' round' : ''}`} src={imageUrl(value)} alt="" />
      ) : (
        <div className={`preview preview-empty${round ? ' round' : ''}`}>Sin imagen</div>
      )}
      <div className="stack" style={{ gap: 8 }}>
        <div style={{ width: 150 }}>
          <Dropzone onFiles={upload} busy={busy} label={value ? 'Cambiar imagen' : label} />
        </div>
        {value && (
          <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(null)}>
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}

/** Galería de un producto: subir varias, ordenar (arrastrar o flechas) y eliminar. */
export function GalleryEditor({ images, onChange }) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);

  const upload = async files => {
    setBusy(true);
    try {
      const ids = await uploadImages(files);
      onChange([...images, ...ids]);
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const move = (from, to) => {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="gallery">
      {images.map((id, index) => (
        <div
          key={id}
          className={`gallery-item${dragIndex === index ? ' dragging' : ''}`}
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragEnd={() => setDragIndex(null)}
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            if (dragIndex !== null) move(dragIndex, index);
            setDragIndex(null);
          }}
        >
          <img src={imageUrl(id)} alt={`Foto ${index + 1}`} />
          {index === 0 && <span className="tag">Principal</span>}
          <div className="gallery-actions">
            <button type="button" title="Mover a la izquierda" onClick={() => move(index, index - 1)}>
              ←
            </button>
            <button type="button" title="Mover a la derecha" onClick={() => move(index, index + 1)}>
              →
            </button>
            <button
              type="button"
              className="del"
              title="Eliminar foto"
              onClick={() => onChange(images.filter(i => i !== id))}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
      <Dropzone multiple onFiles={upload} busy={busy} label="+ Agregar fotos (puedes arrastrarlas aquí)" />
    </div>
  );
}
