import { imageUrl } from '../lib/format.js';
import { SaveBar } from './ContentAdmin.jsx';
import { Field, ImageField, Switch } from './ui.jsx';
import { useSiteForm } from './useSiteForm.js';

export default function PaymentsAdmin() {
  const { form, set, save, busy, dirty } = useSiteForm();
  const payment = form.payment;
  const setPay = (key, value) => set('payment', { ...payment, [key]: value });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Pagos</h1>
          <p>Datos que ve el cliente al pagar su pedido desde el carrito.</p>
        </div>
        <SaveBar dirty={dirty} busy={busy} onSave={save} />
      </div>

      <div className="card">
        <div className="row">
          <div>
            <h2>Carrito y pago en línea</h2>
            <p className="hint" style={{ marginBottom: 0 }}>
              Si lo desactivas, desaparece el carrito y los productos vuelven a consultarse solo por WhatsApp.
            </p>
          </div>
          <span className="spacer" />
          <Switch checked={payment.enabled} onChange={v => setPay('enabled', v)} label="Carrito activo" />
        </div>
      </div>

      <div className="card">
        <h2>Cuenta para recibir pagos</h2>
        <p className="hint">Revisa que la llave y el QR sean de la cuenta correcta: es a donde llega el dinero.</p>
        <div className="form-grid">
          <Field label="Método" hint="Ej: Bre-B, Nequi, Bancolombia">
            <input value={payment.methodName} onChange={e => setPay('methodName', e.target.value)} />
          </Field>
          <Field label="Nombre de la cuenta / negocio">
            <input value={payment.accountName} onChange={e => setPay('accountName', e.target.value)} />
          </Field>
          <Field label="Llave o número de cuenta">
            <input value={payment.key} onChange={e => setPay('key', e.target.value)} />
          </Field>
          <Field label="Tipo de llave" hint="Ej: Llave Nequi Negocios">
            <input value={payment.keyLabel} onChange={e => setPay('keyLabel', e.target.value)} />
          </Field>
          <Field label="Titular" className="full">
            <input value={payment.holderName} onChange={e => setPay('holderName', e.target.value)} />
          </Field>
          <Field
            label="Código QR"
            className="full"
            hint="Sube la captura del QR de tu app (se guarda sin pérdida para que siempre se pueda escanear)."
          >
            <QrField value={payment.qrImageId} onChange={id => setPay('qrImageId', id)} />
          </Field>
        </div>
      </div>

      <div className="card">
        <h2>Textos para el cliente</h2>
        <div className="form-grid">
          <Field label="Instrucciones de pago" className="full">
            <textarea rows={3} value={payment.instructions} onChange={e => setPay('instructions', e.target.value)} />
          </Field>
          <Field label="Nota sobre el envío" className="full" hint="Aparece en el carrito y en la pantalla de pago.">
            <input value={payment.shippingNote} onChange={e => setPay('shippingNote', e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="card">
        <h2>Vista previa</h2>
        <div className="pay-preview">
          <b>{payment.methodName}</b>
          <span>{payment.accountName}</span>
          {payment.qrImageId && <img src={imageUrl(payment.qrImageId)} alt="QR" />}
          <small>{payment.holderName}</small>
          <code>🔑 {payment.key}</code>
          <small>{payment.keyLabel}</small>
        </div>
      </div>
    </>
  );
}

function QrField({ value, onChange }) {
  return <ImageField value={value} onChange={onChange} maxSize={900} lossless label="Subir QR" />;
}
