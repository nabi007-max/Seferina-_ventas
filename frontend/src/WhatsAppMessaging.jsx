import React, { useEffect, useMemo, useState } from 'react';
import { getJSON, postJSON } from './api';

const arr = value => Array.isArray(value) ? value : [];

const defaultMessage = [
  'Hola {nombre}, te saluda Serafina.',
  'Tenemos novedades y promociones disponibles para ti.',
  'Visitanos en nuestra tienda. Gracias por tu preferencia.'
].join('\n');

const normalizeSearch = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const cleanPhone = value => String(value || '').replace(/[^\d]/g, '');

const normalizeWhatsAppPhone = value => {
  let digits = cleanPhone(value);
  if (!digits) return '';
  if (/^(\d)\1+$/.test(digits)) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 9) digits = digits.slice(1);
  if (digits.length === 8) {
    if (!/^[67]\d{7}$/.test(digits)) return '';
    digits = `591${digits}`;
  }
  if (digits.startsWith('591') && digits.length === 11 && !/^591[67]\d{7}$/.test(digits)) return '';
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
};

const renderMessage = (template, client) => {
  const values = {
    nombre: client.nombre || 'cliente',
    telefono: client.telefono || '',
    nit_ci: client.nit_ci || '',
    correo: client.correo || '',
    tienda: 'Serafina',
    fecha: new Intl.DateTimeFormat('es-BO').format(new Date())
  };

  return String(template || '').replace(/\{(nombre|telefono|nit_ci|correo|tienda|fecha)\}/g, (_, key) => values[key]);
};

const buildWhatsAppUrl = (recipient, template) => {
  const text = renderMessage(template, recipient);
  return `https://wa.me/${recipient.whatsapp}?text=${encodeURIComponent(text)}`;
};

function WhatsAppIcon({ name, size = 22 }) {
  const icons = {
    send: <><path d="M22 2 11 13" /><path d="m22 2-7 20-4-9-9-4 20-7Z" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20c.5-4 2.3-6 5.5-6s5 2 5.5 6M16 5.5a3 3 0 0 1 0 5.8M16.5 14c2.4.4 3.7 2.4 4 5" /></>,
    phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6.1 6.1l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />,
    copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17h.01" /></>
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name] || icons.send}
    </svg>
  );
}

export default function WhatsAppMessaging() {
  const [clientes, setClientes] = useState([]);
  const [message, setMessage] = useState(defaultMessage);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('info');
  const [lastResult, setLastResult] = useState(null);

  const loadClientes = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await getJSON('/api/sales/clientes');
      setClientes(arr(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClientes();
  }, []);

  const recipients = useMemo(() => {
    return clientes
      .map(client => ({ ...client, whatsapp: normalizeWhatsAppPhone(client.telefono) }))
      .filter(client => client.whatsapp);
  }, [clientes]);

  useEffect(() => {
    setSelectedIds(new Set(recipients.map(client => String(client.id))));
  }, [recipients]);

  const clientsWithoutPhone = useMemo(() => (
    clientes.filter(client => !normalizeWhatsAppPhone(client.telefono))
  ), [clientes]);

  const filteredRecipients = useMemo(() => {
    const term = normalizeSearch(search);
    if (!term) return recipients;
    return recipients.filter(client => (
      normalizeSearch(client.nombre).includes(term)
      || normalizeSearch(client.telefono).includes(term)
      || normalizeSearch(client.nit_ci).includes(term)
    ));
  }, [recipients, search]);

  const selectedRecipients = useMemo(() => (
    recipients.filter(client => selectedIds.has(String(client.id)))
  ), [recipients, selectedIds]);

  const previewRecipient = selectedRecipients[0] || recipients[0] || null;
  const previewText = previewRecipient ? renderMessage(message, previewRecipient) : message;

  const setStatusMessage = (text, type = 'info') => {
    setStatus(text);
    setStatusType(type);
  };

  const toggleClient = id => {
    setSelectedIds(current => {
      const next = new Set(current);
      const key = String(id);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(recipients.map(client => String(client.id))));
    setStatusMessage('Todos los clientes con WhatsApp quedaron seleccionados.');
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setStatusMessage('Selección limpiada.');
  };

  const copyLinks = async () => {
    if (!selectedRecipients.length) {
      setStatusMessage('Seleccione al menos un cliente con número de WhatsApp.', 'error');
      return;
    }

    const links = selectedRecipients
      .map(client => `${client.nombre || 'Cliente'}: ${buildWhatsAppUrl(client, message)}`)
      .join('\n');

    try {
      await navigator.clipboard.writeText(links);
      setStatusMessage(`Se copiaron ${selectedRecipients.length} enlaces de WhatsApp al portapapeles.`, 'success');
    } catch (err) {
      setStatusMessage('No se pudo copiar al portapapeles. Use los enlaces individuales de la tabla.', 'error');
    }
  };

  const sendBulkWhatsApp = async () => {
    if (!message.trim()) {
      setStatusMessage('Escriba el mensaje antes de enviar.', 'error');
      return;
    }

    if (!selectedRecipients.length) {
      setStatusMessage('Seleccione al menos un cliente con número de WhatsApp.', 'error');
      return;
    }

    const approved = confirm(`Se enviará este mensaje automáticamente a ${selectedRecipients.length} cliente(s) por WhatsApp. ¿Continuar?`);
    if (!approved) return;

    try {
      setSending(true);
      setLastResult(null);
      setStatusMessage('Enviando mensajes por WhatsApp...', 'info');

      const result = await postJSON('/api/sales/clientes/whatsapp/masivo', {
        mensaje: message,
        cliente_ids: selectedRecipients.map(client => client.id)
      });

      setLastResult(result);
      setStatusMessage(
        `${result.enviados || 0} mensaje(s) enviados. ${result.errores || 0} error(es).`,
        result.errores ? 'info' : 'success'
      );
    } catch (err) {
      setStatusMessage(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="whatsapp-module">
      <header className="page-header whatsapp-header">
        <div>
          <h2>Mensajería masiva WhatsApp</h2>
          <p>Envía campañas a clientes con número de celular registrado en el módulo de clientes.</p>
        </div>
        <button type="button" className="whatsapp-refresh" onClick={loadClientes} disabled={loading}>
          Recargar clientes
        </button>
      </header>

      {error && <div className="alert error">{error}</div>}
      {status && <div className={`alert ${statusType}`}>{status}</div>}

      <div className="cards whatsapp-cards">
        <article className="card">
          <span>Clientes registrados</span>
          <strong>{clientes.length}</strong>
        </article>
        <article className="card">
          <span>Con WhatsApp válido</span>
          <strong>{recipients.length}</strong>
        </article>
        <article className="card">
          <span>Seleccionados</span>
          <strong>{selectedRecipients.length}</strong>
        </article>
        <article className="card">
          <span>Sin celular válido</span>
          <strong>{clientsWithoutPhone.length}</strong>
        </article>
      </div>

      <div className="whatsapp-layout">
        <section className="panel whatsapp-composer">
          <h3>Plantilla del mensaje</h3>
          <p className="muted">Variables disponibles: {'{nombre}'}, {'{telefono}'}, {'{nit_ci}'}, {'{correo}'}, {'{tienda}'}, {'{fecha}'}.</p>
          <textarea
            value={message}
            onChange={event => setMessage(event.target.value)}
            rows={9}
            placeholder="Escriba el mensaje para enviar por WhatsApp"
          />

          <div className="whatsapp-preview">
            <span>Vista previa</span>
            <p>{previewText || 'La vista previa aparecerá aquí.'}</p>
          </div>
          <p className="muted whatsapp-api-note">
            El envío automático usa WhatsApp Business Cloud API configurado en el sales-service. Los enlaces son respaldo manual.
          </p>

          <div className="actions">
            <button type="button" onClick={sendBulkWhatsApp} disabled={loading || sending || !selectedRecipients.length}>
              <WhatsAppIcon name="send" size={18} />
              {sending ? 'Enviando...' : 'Enviar automático'}
            </button>
            <button type="button" className="secondary" onClick={copyLinks} disabled={!selectedRecipients.length}>
              <WhatsAppIcon name="copy" size={18} />
              Copiar enlaces de respaldo
            </button>
          </div>
        </section>

        <section className="panel whatsapp-recipients">
          <div className="whatsapp-recipients-head">
            <div>
              <h3>Clientes destinatarios</h3>
              <p className="muted">Se usa el campo Teléfono / WhatsApp del registro de clientes.</p>
            </div>
            <div className="actions">
              <button type="button" className="small secondary" onClick={selectAll}>Todos</button>
              <button type="button" className="small danger" onClick={clearSelection}>Limpiar</button>
            </div>
          </div>

          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar por nombre, NIT/CI o teléfono"
            className="whatsapp-search"
          />

          {loading && (
            <div className="whatsapp-state">
              <WhatsAppIcon name="users" size={42} />
              <h3>Cargando clientes...</h3>
            </div>
          )}

          {!loading && !recipients.length && (
            <div className="whatsapp-state">
              <WhatsAppIcon name="alert" size={42} />
              <h3>No hay clientes con celular registrado</h3>
              <p>Registre el número en Clientes usando el campo Teléfono / WhatsApp.</p>
            </div>
          )}

          {!loading && recipients.length > 0 && (
            <div className="whatsapp-client-list">
              {filteredRecipients.map(client => {
                const selected = selectedIds.has(String(client.id));
                return (
                  <article key={`${client.id}-${client.whatsapp}`} className={selected ? 'selected' : ''}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleClient(client.id)}
                      />
                      <span>
                        <strong>{client.nombre || 'Cliente sin nombre'}</strong>
                        <small>{client.nit_ci || 'Sin NIT/CI'} · +{client.whatsapp}</small>
                      </span>
                    </label>
                    <a href={buildWhatsAppUrl(client, message)} target="_blank" rel="noreferrer">
                      <WhatsAppIcon name="phone" size={17} />
                      Abrir
                    </a>
                  </article>
                );
              })}
              {filteredRecipients.length === 0 && <p className="empty">No hay clientes que coincidan con la búsqueda.</p>}
            </div>
          )}
        </section>
      </div>

      {lastResult && (
        <section className="panel whatsapp-result">
          <h3>Resultado del envío</h3>
          <div className="whatsapp-result-summary">
            <span>Total clientes: <strong>{lastResult.total_clientes}</strong></span>
            <span>Destinatarios válidos: <strong>{lastResult.destinatarios_validos}</strong></span>
            <span>Enviados: <strong>{lastResult.enviados}</strong></span>
            <span>Errores: <strong>{lastResult.errores}</strong></span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Cliente</th><th>WhatsApp</th><th>Estado</th><th>Detalle</th></tr>
              </thead>
              <tbody>
                {arr(lastResult.resultados).map(item => (
                  <tr key={`${item.cliente_id}-${item.whatsapp}`}>
                    <td>{item.nombre}</td>
                    <td>+{item.whatsapp}</td>
                    <td><b className={item.estado === 'ENVIADO' ? 'status-ok' : 'status-danger'}>{item.estado}</b></td>
                    <td>{item.message_id || item.error || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {clientsWithoutPhone.length > 0 && (
        <section className="panel whatsapp-invalid">
          <h3>Clientes no incluidos</h3>
          <p className="muted">Estos clientes no tienen celular registrado o el formato no se pudo convertir a WhatsApp.</p>
          <div>
            {clientsWithoutPhone.slice(0, 12).map(client => (
              <span key={client.id}>{client.nombre || 'Cliente sin nombre'} · {client.telefono || 'Sin teléfono'}</span>
            ))}
            {clientsWithoutPhone.length > 12 && <span>+{clientsWithoutPhone.length - 12} más</span>}
          </div>
        </section>
      )}
    </section>
  );
}
