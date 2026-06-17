import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { API_URL, getJSON, postJSON, putJSON, deleteJSON } from './api';
import OnlineStore from './OnlineStore';
import Toten from './Toten';
import WhatsAppMessaging from './WhatsAppMessaging';

const pages = [
  ['dashboard', 'Dashboard'],
  ['clientes', 'Clientes'],
  ['proveedores', 'Proveedores'],
  ['catalogo', 'Catálogo'],
  ['toten', 'Toten'],
  ['sucursales', 'Sucursales / Almacenes'],
  ['inventario', 'Inventario'],
  ['ventas', 'Ventas'],
  ['reportes', 'Reportes'],
  ['tienda', 'Tienda en línea'],
  ['mensajeria', 'Mensajería WhatsApp'],
  ['compras', 'Compras'],
  ['finanzas', 'Finanzas'],
  ['facturacion', 'Facturación'],
  ['operaciones', 'Operaciones'],
  ['usuarios', 'Usuarios']
];

const sidebarSections = [
  { items: [['dashboard', 'Dashboard', 'dashboard']] },
  { label: 'Seguridad', icon: 'shield', items: [['usuarios', 'Usuarios', 'users']] },
  { label: 'Catálogo', icon: 'tag', items: [['catalogo', 'Productos y categorías', 'box'], ['toten', 'Toten de productos', 'search']] },
  { label: 'Organización', icon: 'building', items: [['sucursales', 'Sucursales y almacenes', 'store']] },
  { label: 'Inventario', icon: 'inventory', items: [['inventario', 'Stock y movimientos', 'inventory']] },
  { label: 'Ventas', icon: 'cart', items: [['clientes', 'Clientes', 'users'], ['ventas', 'Punto de venta', 'receipt'], ['reportes', 'Reportes de ventas', 'trend'], ['tienda', 'Tienda en línea', 'store'], ['mensajeria', 'Mensajería WhatsApp', 'message']] },
  { label: 'Compras', icon: 'bag', items: [['proveedores', 'Proveedores', 'truck'], ['compras', 'Compras', 'bag']] },
  { label: 'Finanzas', icon: 'money', items: [['finanzas', 'Pagos y cuentas', 'money']] },
  { label: 'Facturación', icon: 'document', items: [['facturacion', 'Facturas', 'document']] },
  { label: 'Operaciones', icon: 'settings', items: [['operaciones', 'Ajustes y procesos', 'settings']] }
];

const money = (value) => `Bs ${Number(value || 0).toFixed(2)}`;
const arr = (value) => Array.isArray(value) ? value : [];
const num = (value) => Number(value || 0);
const normalizeDocument = (value) => String(value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
const shortMoney = (value) => new Intl.NumberFormat('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(num(value));
const dashboardMoney = (value) => `Bs ${shortMoney(value)}`;
const dateInputValue = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const matchesDate = (date, selectedDate) => !selectedDate || (date && dateInputValue(date) === selectedDate);

function UiIcon({ name, size = 20 }) {
  const paths = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    shield: <path d="M12 3 4.5 6v5.5c0 4.7 3 7.8 7.5 9.5 4.5-1.7 7.5-4.8 7.5-9.5V6L12 3Z" />,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20c.5-4 2.3-6 5.5-6s5 2 5.5 6M16 5.5a3 3 0 0 1 0 5.8M16.5 14c2.4.4 3.7 2.4 4 5" /></>,
    tag: <><path d="M3 11V4h7l11 11-7 7L3 11Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    box: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4V7ZM12 11v10" /></>,
    building: <><path d="M4 21V6l8-3v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2M2 21h20" /></>,
    store: <><path d="M4 10v10h16V10M3 4h18l-1 6H4L3 4Z" /><path d="M8 14h3v6M15 14h2" /></>,
    inventory: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4V7Z" /></>,
    cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="19" cy="20" r="1.5" /><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 8H7" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    truck: <><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
    money: <><circle cx="12" cy="12" r="9" /><path d="M15 8.5c-.7-.6-1.7-1-3-1-1.7 0-3 .8-3 2s1.2 1.8 3 2.2 3 1 3 2.3-1.3 2-3 2c-1.3 0-2.5-.4-3.3-1.2M12 5.5v13" /></>,
    document: <><path d="M6 3h8l4 4v14H6V3Z" /><path d="M14 3v5h5M9 12h6M9 16h6" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.8 8.8 0 0 1-3.8-.9L3 21l1.6-5A8.3 8.3 0 0 1 3.3 11.5a8.4 8.4 0 1 1 17.7 0Z" /><path d="M8 10h8M8 14h5" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.5 3.5-7 8-7s7.2 2.5 8 7" /></>,
    trend: <><path d="M4 18V6M4 18h16M7 15l4-5 3 3 5-7" /></>,
    alert: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17h.01" /></>,
    check: <path d="m5 12 4 4L19 6" />
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.dashboard}
    </svg>
  );
}


const emptyCliente = { nombre: '', nit_ci: '', direccion: '', telefono: '', correo: '' };
const emptyProveedor = { nombre: '', nit_rut: '', direccion: '', telefono: '', correo: '' };
const emptySucursal = { nombre: '', direccion: '', telefono: '' };
const emptyAlmacen = { sucursal_id: '', nombre: '', descripcion: '' };
const emptyCategoria = { nombre: '', descripcion: '' };
const emptyProducto = { categoria_id: '', sku: '', nombre: '', descripcion: '', unidad_medida: 'UNIDAD', precio_compra_referencia: 0, precio_venta: 0, stock_minimo: 0 };
const emptyUsuario = { rol_id: '', nombre: '', email: '', password: '', telefono: '' };

function App() {
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const [page, setPage] = useState(() => {
    const requestedPage = initialParams.get('page');
    return pages.some(([id]) => id === requestedPage) ? requestedPage : 'dashboard';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dashboardBranches, setDashboardBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(() => initialParams.get('sucursal') || '');
  const [selectedDate, setSelectedDate] = useState(() => initialParams.get('fecha') || dateInputValue());

  useEffect(() => {
    getJSON('/api/inventory/sucursales')
      .then((branches) => setDashboardBranches(arr(branches)))
      .catch(() => setDashboardBranches([]));
  }, []);

  const updateDashboardFilter = (key, value) => {
    if (key === 'sucursal') setSelectedBranchId(value);
    if (key === 'fecha') setSelectedDate(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    window.history.replaceState(null, '', url);
  };

  const selectPage = (id) => {
    setPage(id);
    setSidebarOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('page', id);
    window.history.replaceState(null, '', url);
  };

  const currentLabel = pages.find(([id]) => id === page)?.[1] || 'Dashboard';

  if (page === 'tienda') {
    return <OnlineStore onOpenAdmin={() => selectPage('dashboard')} />;
  }

  return (
    <div className={`layout ${sidebarOpen ? 'sidebar-is-open' : ''}`}>
      <aside className="sidebar" aria-label="Navegación principal">
        <div className="brand">
          <img className="brand-logo" src="/serafina-logo.png" alt="Serafina, la tienda de la abuela" />
        </div>

        <nav className="sidebar-nav">
          {sidebarSections.map((section, index) => (
            <div className="nav-section" key={section.label || index}>
              {section.label && (
                <div className="nav-section-title">
                  <UiIcon name={section.icon} size={19} />
                  <span>{section.label}</span>
                </div>
              )}
              {section.items.map(([id, label, icon]) => (
                <button key={id} className={page === id ? 'active' : ''} onClick={() => selectPage(id)}>
                  <UiIcon name={icon} size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="gateway">
          <span className="gateway-status"><i /> Sistema conectado</span>
          <strong>API Gateway</strong>
          <small>{API_URL}</small>
        </div>
      </aside>

      <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />

      <main className="app-main">
        <header className="topbar">
          <button className="topbar-menu" onClick={() => setSidebarOpen((open) => !open)} aria-label="Abrir menú">
            <UiIcon name="menu" size={25} />
          </button>
          <div className="topbar-heading">
            <h2>{page === 'dashboard' ? 'Dashboard Gerencial' : currentLabel}</h2>
            <p>{page === 'dashboard' ? 'Resumen general de la gestión del supermercado' : 'OmniCommerce · Tienda Serafina'}</p>
          </div>
          <div className="topbar-actions">
            {page === 'dashboard' && (
              <>
                <label className="topbar-control branch-control">
                  <UiIcon name="store" size={18} />
                  <select
                    value={selectedBranchId}
                    onChange={(event) => updateDashboardFilter('sucursal', event.target.value)}
                    aria-label="Filtrar dashboard por sucursal"
                  >
                    <option value="">Todas las sucursales</option>
                    {dashboardBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.nombre}</option>)}
                  </select>
                </label>
                <label className="topbar-control date-control">
                  <UiIcon name="calendar" size={18} />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(event) => updateDashboardFilter('fecha', event.target.value)}
                    aria-label="Filtrar dashboard por fecha"
                  />
                </label>
              </>
            )}
            <button className="notification-button" aria-label="Notificaciones"><UiIcon name="bell" size={20} /><b /></button>
            <div className="user-summary">
              <span className="user-avatar"><UiIcon name="user" size={21} /></span>
              <span><strong>Administrador</strong><small>Gestión general</small></span>
            </div>
          </div>
        </header>

        <div className={`content ${page === 'dashboard' ? 'dashboard-content' : ''}`}>
          {page === 'dashboard' && <Dashboard selectedBranchId={selectedBranchId} selectedDate={selectedDate} />}
          {page === 'clientes' && <Clientes />}
          {page === 'proveedores' && <Proveedores />}
          {page === 'catalogo' && <Catalogo />}
          {page === 'toten' && <Toten />}
          {page === 'sucursales' && <SucursalesAlmacenes />}
          {page === 'inventario' && <Inventario />}
          {page === 'ventas' && <Ventas />}
          {page === 'reportes' && <Reportes />}
          {page === 'mensajeria' && <WhatsAppMessaging />}
          {page === 'compras' && <Compras />}
          {page === 'finanzas' && <Finanzas />}
          {page === 'facturacion' && <Facturacion />}
          {page === 'operaciones' && <Operaciones />}
          {page === 'usuarios' && <Usuarios />}
        </div>
      </main>
    </div>
  );
}

function Page({ title, subtitle, children }) {
  return (
    <>
      <header className="page-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </header>
      {children}
    </>
  );
}

function Alert({ type = 'info', children }) {
  if (!children) return null;
  return <div className={`alert ${type}`}>{children}</div>;
}

function Card({ title, value }) {
  return (
    <div className="card">
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function PosIcon({ name, size = 28 }) {
  const paths = {
    cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="19" cy="20" r="1.5" /><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 8H7" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.5 3.5-7 8-7s7.2 2.5 8 7" /></>,
    tag: <><path d="M3 11V4h7l11 11-7 7L3 11Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
    cancel: <><circle cx="12" cy="12" r="9" /><path d="m8 8 8 8M16 8l-8 8" /></>,
    cash: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M7 9H5v2M17 15h2v-2" /></>,
    card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18M7 15h4" /></>,
    qr: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-2zM14 18h2v2h-2z" /></>,
    bank: <><path d="m3 9 9-5 9 5M5 10h14M6 10v8M10 10v8M14 10v8M18 10v8M4 20h16" /></>,
    minus: <path d="M6 12h12" />,
    plus: <path d="M12 6v12M6 12h12" />,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></>,
    print: <><path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M7 14h10v6H7z" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h4" /></>
  };

  return (
    <svg className="pos-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const pdfSafeText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\x20-\x7E]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const pdfEscape = (value) => pdfSafeText(value).replace(/[\\()]/g, '\\$&');

const wrapRollText = (value, maxLength = 40) => {
  const words = pdfSafeText(value).split(' ').filter(Boolean);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    if (word.length > maxLength) {
      if (current) lines.push(current);
      for (let index = 0; index < word.length; index += maxLength) {
        lines.push(word.slice(index, index + maxLength));
      }
      current = '';
      return;
    }

    const next = current ? `${current} ${word}` : word;
    if (next.length > maxLength) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  });

  if (current) lines.push(current);
  return lines.length ? lines : [''];
};

const rollMoney = (value) => `${Number(value || 0).toFixed(2)} Bs`;

const rollPairLine = (left, right, maxLength = 40) => {
  const safeLeft = pdfSafeText(left);
  const safeRight = pdfSafeText(right);
  const spaceCount = Math.max(maxLength - safeLeft.length - safeRight.length, 1);
  if (safeLeft.length + safeRight.length + 1 > maxLength) {
    return `${safeLeft.slice(0, Math.max(maxLength - safeRight.length - 1, 8))} ${safeRight}`;
  }
  return `${safeLeft}${' '.repeat(spaceCount)}${safeRight}`;
};

function createRollInvoicePdfBlob(invoice) {
  const width = 226.77; // 80 mm
  const margin = 13;
  const lineHeight = 11;
  const fontSize = 8.5;
  const maxChars = 40;
  const date = invoice.fecha ? new Date(invoice.fecha) : new Date();
  const formattedDate = date.toLocaleString('es-BO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  const lines = [
    { text: 'SERAFINA', align: 'center', bold: true, size: 13 },
    { text: 'La tienda de la abuela', align: 'center', size: 9 },
    { text: 'FACTURA', align: 'center', bold: true, size: 11 },
    { text: '----------------------------------------', align: 'center' },
    { text: `Factura: ${invoice.numeroFactura || '-'}` },
    { text: `Venta: ${invoice.codigo || '-'}` },
    { text: `Fecha: ${formattedDate}` },
    { text: `Sucursal: ${invoice.sucursal || '-'}` },
    { text: `Cajero: ${invoice.cajero || '-'}` },
    { text: `Cliente: ${invoice.cliente || 'Consumidor final'}` },
    { text: `NIT/CI: ${invoice.nit || '0'}` },
    { text: '----------------------------------------', align: 'center' }
  ];

  invoice.items.forEach((item) => {
    wrapRollText(item.nombre, maxChars).forEach((line) => lines.push({ text: line }));
    lines.push({
      text: rollPairLine(
        `${Number(item.cantidad || 0).toFixed(2)} x ${rollMoney(item.precio_unitario)}`,
        rollMoney((item.cantidad * item.precio_unitario) - item.descuento),
        maxChars
      )
    });
  });

  lines.push(
    { text: '----------------------------------------', align: 'center' },
    { text: rollPairLine('Subtotal', rollMoney(invoice.subtotal), maxChars) },
    { text: rollPairLine('Descuento', rollMoney(invoice.descuento), maxChars) },
    { text: rollPairLine('TOTAL', rollMoney(invoice.total), maxChars), bold: true, size: 10 },
    { text: `Pago: ${invoice.metodoPago || '-'}` }
  );

  if (invoice.numeroOperacion) lines.push({ text: `Operacion: ${invoice.numeroOperacion}` });
  if (invoice.metodoPago === 'EFECTIVO' && invoice.efectivoRecibido > 0) {
    lines.push({ text: rollPairLine('Recibido', rollMoney(invoice.efectivoRecibido), maxChars) });
    lines.push({ text: rollPairLine('Cambio', rollMoney(invoice.cambio), maxChars) });
  }

  lines.push(
    { text: '----------------------------------------', align: 'center' },
    { text: 'Gracias por su compra', align: 'center', bold: true },
    { text: 'Documento generado automaticamente', align: 'center', size: 7.5 }
  );

  const height = Math.max(360, (lines.length * lineHeight) + 32);
  const stream = lines.map((line, index) => {
    const text = pdfSafeText(line.text);
    const size = line.size || fontSize;
    const font = line.bold ? '/F2' : '/F1';
    const charWidth = size * 0.6;
    const textWidth = Math.min(text.length * charWidth, width - (margin * 2));
    const x = line.align === 'center'
      ? Math.max((width - textWidth) / 2, margin)
      : margin;
    const y = height - margin - (index * lineHeight);
    return `BT ${font} ${size.toFixed(2)} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`;
  }).join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width.toFixed(2)} ${height.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

function downloadRollInvoicePdf(invoice) {
  const blob = createRollInvoicePdfBlob(invoice);
  const url = URL.createObjectURL(blob);
  const fileName = `factura-rollo-${pdfSafeText(invoice.numeroFactura || invoice.codigo || Date.now()).replace(/[^a-zA-Z0-9-]/g, '-')}.pdf`;
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { blob, fileName };
}

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
  reader.onerror = () => reject(reader.error || new Error('No se pudo leer el PDF generado'));
  reader.readAsDataURL(blob);
});

function Table({ columns, rows }) {
  const data = arr(rows);
  if (data.length === 0) return <p className="empty">No hay datos para mostrar.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell ?? '-'}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function useLoad(loader, deps = []) {
  const [data, setData] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const result = await loader();
      setData(result || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, deps);

  return { data, error, loading, reload: load };
}

function Sparkline({ values, color }) {
  const source = values.length > 1 ? values : [0, values[0] || 0, 0];
  const max = Math.max(...source, 1);
  const min = Math.min(...source, 0);
  const range = max - min || 1;
  const points = source.map((value, index) => {
    const x = (index / Math.max(source.length - 1, 1)) * 100;
    const y = 29 - ((value - min) / range) * 23;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg className="dashboard-sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={`0,32 ${points} 100,32`} fill={`${color}18`} stroke="none" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Donut({ segments, label, value }) {
  const total = segments.reduce((sum, segment) => sum + num(segment.value), 0);
  let cursor = 0;
  const stops = segments.map((segment) => {
    const start = cursor;
    cursor += total ? (num(segment.value) / total) * 100 : 0;
    return `${segment.color} ${start}% ${cursor}%`;
  });
  const background = total ? `conic-gradient(${stops.join(',')})` : 'conic-gradient(#e5e7eb 0 100%)';

  return (
    <div className="dashboard-donut" style={{ background }}>
      <div><span>{label}</span><strong>{value}</strong></div>
    </div>
  );
}

function MetricCard({ title, value, detail, icon, color, spark }) {
  return (
    <article className="metric-card" style={{ '--metric-color': color }}>
      <div className="metric-card-top">
        <span className="metric-icon"><UiIcon name={icon} size={25} /></span>
        <div><small>{title}</small><strong>{value}</strong></div>
      </div>
      <p>{detail}</p>
      <Sparkline values={spark} color={color} />
    </article>
  );
}

const displayDate = (date) => {
  if (!date) return '-';
  return new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(date));
};

const displayReportDate = (date) => {
  if (!date) return '-';
  const match = String(date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return displayDate(date);
};

const displayDateTime = (date) => {
  if (!date) return '-';
  return new Intl.DateTimeFormat('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(date));
};

function Reportes() {
  const [desde, setDesde] = useState(dateInputValue());
  const [hasta, setHasta] = useState(dateInputValue());
  const [sucursalId, setSucursalId] = useState('');

  const { data, error, loading, reload } = useLoad(async () => {
    const params = new URLSearchParams({ desde, hasta });
    if (sucursalId) params.set('sucursal_id', sucursalId);

    const [reporte, sucursales] = await Promise.all([
      getJSON(`/api/sales/reportes/ventas?${params.toString()}`),
      getJSON('/api/inventory/sucursales')
    ]);

    return { reporte, sucursales };
  }, [desde, hasta, sucursalId]);

  const reporte = data.reporte || {};
  const resumen = reporte.resumen || {};
  const ventasPorDia = arr(reporte.ventas_por_dia);
  const ventasPorSucursal = arr(reporte.ventas_por_sucursal);
  const ventasPorCanal = arr(reporte.ventas_por_canal);
  const ventas = arr(reporte.ventas);
  const ventaOnline = ventasPorCanal.find((item) => item.canal_venta === 'EN_LINEA');
  const ventaPunto = ventasPorCanal.find((item) => item.canal_venta === 'PUNTO_VENTA');

  return (
    <Page title="Reportes de ventas" subtitle="Ventas diarias, por día, por sucursal y por canal de venta">
      <Alert type="error">{error}</Alert>
      <Alert type="info">{loading ? 'Cargando reportes de ventas...' : ''}</Alert>

      <section className="panel report-filters-panel">
        <div className="form-grid">
          <Field label="Desde">
            <input type="date" value={desde} onChange={(event) => setDesde(event.target.value)} />
          </Field>
          <Field label="Hasta">
            <input type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} />
          </Field>
          <Field label="Sucursal">
            <select value={sucursalId} onChange={(event) => setSucursalId(event.target.value)}>
              <option value="">Todas las sucursales</option>
              {arr(data.sucursales).map((sucursal) => (
                <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>
              ))}
            </select>
          </Field>
          <div className="actions end">
            <button type="button" onClick={reload}>Actualizar</button>
          </div>
        </div>
      </section>

      <section className="cards report-cards">
        <Card title="Ventas diarias totales" value={money(resumen.total_ventas)} />
        <Card title="Cantidad de ventas" value={shortMoney(resumen.cantidad_ventas)} />
        <Card title="Ticket promedio" value={money(resumen.ticket_promedio)} />
        <Card title="Compra en línea" value={money(ventaOnline?.total_ventas)} />
        <Card title="Punto de venta" value={money(ventaPunto?.total_ventas)} />
      </section>

      <section className="report-grid">
        <article className="panel">
          <h3>Ventas por día</h3>
          <Table
            columns={['Día', 'Ventas', 'Total', 'Ticket promedio']}
            rows={ventasPorDia.map((item) => [
              displayReportDate(item.fecha),
              shortMoney(item.cantidad_ventas),
              money(item.total_ventas),
              money(item.ticket_promedio)
            ])}
          />
        </article>

        <article className="panel">
          <h3>Ventas por sucursal</h3>
          <Table
            columns={['Sucursal', 'Ventas', 'Total', 'Ticket promedio']}
            rows={ventasPorSucursal.map((item) => [
              item.sucursal,
              shortMoney(item.cantidad_ventas),
              money(item.total_ventas),
              money(item.ticket_promedio)
            ])}
          />
        </article>
      </section>

      <section className="panel">
        <h3>Ventas por canal</h3>
        <Table
          columns={['Canal', 'Ventas', 'Total', 'Ticket promedio']}
          rows={ventasPorCanal.map((item) => [
            <span className={`report-channel-badge ${item.canal_venta === 'EN_LINEA' ? 'online' : 'pos'}`}>{item.canal_nombre}</span>,
            shortMoney(item.cantidad_ventas),
            money(item.total_ventas),
            money(item.ticket_promedio)
          ])}
        />
      </section>

      <section className="panel">
        <h3>Detalle de ventas</h3>
        <Table
          columns={['Código', 'Fecha', 'Sucursal', 'Cliente', 'Canal', 'Condición', 'Estado pago', 'Total']}
          rows={ventas.map((venta) => [
            venta.codigo,
            displayDateTime(venta.fecha),
            venta.sucursal,
            venta.cliente,
            <span className={`report-channel-badge ${venta.canal_venta === 'EN_LINEA' ? 'online' : 'pos'}`}>{venta.canal_nombre}</span>,
            venta.condicion_pago,
            venta.estado_pago,
            money(venta.total)
          ])}
        />
      </section>
    </Page>
  );
}

function Dashboard({ selectedBranchId, selectedDate }) {
  const { data, error, loading } = useLoad(async () => {
    const resources = {
      productos: '/api/catalog/productos',
      stock: '/api/inventory/stock',
      facturas: '/api/billing/facturas',
      usuarios: '/api/users/usuarios',
      ventas: '/api/sales/ventas',
      compras: '/api/purchases/compras',
      pagos: '/api/payments/pagos',
      cxc: '/api/payments/cuentas-cobrar',
      cxp: '/api/payments/cuentas-pagar',
      sucursales: '/api/inventory/sucursales',
      movimientos: '/api/inventory/stock/movimientos'
    };

    const results = await Promise.all(Object.entries(resources).map(async ([key, path]) => {
      try {
        return [key, await getJSON(path), ''];
      } catch (requestError) {
        return [key, [], requestError.message];
      }
    }));

    const loaded = {};
    const errors = [];
    results.forEach(([key, value, requestError]) => {
      loaded[key] = value;
      if (requestError) errors.push(requestError);
    });

    return {
      ...loaded,
      dashboardError: errors.length
        ? 'Algunos datos no pudieron cargarse. Verifique la conexión con los microservicios y la base de datos.'
        : ''
    };
  });

  const branchId = selectedBranchId ? num(selectedBranchId) : null;
  const allSales = arr(data.ventas);
  const allPurchases = arr(data.compras);
  const allPayments = arr(data.pagos);
  const allReceivables = arr(data.cxc);
  const allPayables = arr(data.cxp);

  const salesByBranch = allSales.filter((sale) => !branchId || num(sale.sucursal_id) === branchId);
  const purchasesByBranch = allPurchases.filter((purchase) => !branchId || num(purchase.sucursal_id) === branchId);
  const ventas = salesByBranch.filter((sale) => matchesDate(sale.fecha, selectedDate));
  const compras = purchasesByBranch.filter((purchase) => matchesDate(purchase.fecha, selectedDate));
  const ventaIds = new Set(salesByBranch.map((sale) => num(sale.id)));
  const compraIds = new Set(purchasesByBranch.map((purchase) => num(purchase.id)));
  const cxcById = new Map(allReceivables.map((account) => [num(account.id), account]));
  const cxpById = new Map(allPayables.map((account) => [num(account.id), account]));

  const belongsToBranch = (payment) => {
    if (!branchId) return true;
    if (payment.venta_id) return ventaIds.has(num(payment.venta_id));
    if (payment.compra_id) return compraIds.has(num(payment.compra_id));
    if (payment.cuenta_cobrar_id) return ventaIds.has(num(cxcById.get(num(payment.cuenta_cobrar_id))?.venta_id));
    if (payment.cuenta_pagar_id) return compraIds.has(num(cxpById.get(num(payment.cuenta_pagar_id))?.compra_id));
    return false;
  };

  const pagos = allPayments.filter((payment) => belongsToBranch(payment) && matchesDate(payment.fecha, selectedDate));
  const cuentasCobrar = allReceivables.filter((account) => {
    const branchMatches = !branchId || ventaIds.has(num(account.venta_id));
    return branchMatches && matchesDate(account.fecha_creacion, selectedDate);
  });
  const cuentasPagar = allPayables.filter((account) => {
    const branchMatches = !branchId || compraIds.has(num(account.compra_id));
    return branchMatches && matchesDate(account.fecha_creacion, selectedDate);
  });
  const stock = arr(data.stock).filter((item) => !branchId || num(item.sucursal_id) === branchId);
  const movimientos = arr(data.movimientos).filter((movement) => {
    const branchMatches = !branchId || String(movement.sucursal || '') === String(arr(data.sucursales).find((branch) => num(branch.id) === branchId)?.nombre || '');
    return branchMatches && matchesDate(movement.fecha, selectedDate);
  });
  const facturas = arr(data.facturas).filter((invoice) => {
    const sale = allSales.find((entry) => num(entry.id) === num(invoice.venta_id));
    const branchMatches = !branchId || num(sale?.sucursal_id) === branchId;
    return branchMatches && matchesDate(invoice.fecha_emision, selectedDate);
  });

  const totalVentas = ventas.reduce((sum, venta) => sum + num(venta.total), 0);
  const totalFacturado = facturas.reduce((sum, factura) => sum + num(factura.total_venta), 0);
  const stockCritico = stock.filter((item) => num(item.cantidad) <= num(item.stock_minimo));
  const cuentasPendientes = cuentasCobrar.filter((item) => !['PAGADO', 'COBRADO'].includes(String(item.estado_cobro).toUpperCase()));
  const comprasPendientes = cuentasPagar.filter((item) => String(item.estado_pago).toUpperCase() !== 'PAGADO');
  const totalIngresos = pagos.filter((payment) => String(payment.tipo_flujo).toUpperCase() === 'INGRESO').reduce((sum, payment) => sum + num(payment.monto_pagado), 0);
  const totalEgresos = pagos.filter((payment) => String(payment.tipo_flujo).toUpperCase() === 'EGRESO').reduce((sum, payment) => sum + num(payment.monto_pagado), 0);
  const totalPorCobrar = cuentasPendientes.reduce((sum, account) => sum + num(account.saldo_pendiente), 0);
  const totalPorPagar = comprasPendientes.reduce((sum, account) => sum + num(account.saldo_pendiente), 0);
  const utilidad = totalIngresos - totalEgresos;
  const selectedDateLabel = selectedDate
    ? new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${selectedDate}T12:00:00`))
    : 'Todas las fechas';
  const selectedBranchName = branchId
    ? arr(data.sucursales).find((branch) => num(branch.id) === branchId)?.nombre || 'Sucursal seleccionada'
    : 'Todas las sucursales';

  const hourly = Array.from({ length: 15 }, (_, index) => {
    const hour = index + 8;
    return ventas.filter((venta) => new Date(venta.fecha).getHours() === hour).reduce((sum, venta) => sum + num(venta.total), 0);
  });
  const maxHourly = Math.max(...hourly, 1);
  const salesSpark = ventas.slice(0, 10).reverse().map((venta) => num(venta.total));
  const invoiceSpark = facturas.slice(0, 10).reverse().map((factura) => num(factura.total_venta));

  const branchMap = ventas.reduce((map, venta) => {
    const name = venta.sucursal || 'Sin sucursal';
    map[name] = (map[name] || 0) + num(venta.total);
    return map;
  }, {});
  const palette = ['#3478ee', '#20a866', '#ffb20f', '#f25a16', '#7b3fbb', '#1498b8'];
  const branchSegments = Object.entries(branchMap).map(([name, value], index) => ({ name, value, color: palette[index % palette.length] }));

  const paymentMap = pagos.reduce((map, pago) => {
    if (String(pago.tipo_flujo).toUpperCase() !== 'INGRESO') return map;
    const name = pago.metodo_pago || 'OTRO';
    map[name] = (map[name] || 0) + num(pago.monto_pagado);
    return map;
  }, {});
  const paymentSegments = Object.entries(paymentMap).map(([name, value], index) => ({ name, value, color: palette[index % palette.length] }));

  const inventoryByProduct = Object.values(stock.reduce((map, item) => {
    const key = item.producto_id || item.producto;
    if (!map[key]) map[key] = { nombre: item.producto, cantidad: 0, minimo: 0, valor: 0 };
    map[key].cantidad += num(item.cantidad);
    map[key].minimo += num(item.stock_minimo);
    const product = arr(data.productos).find((entry) => entry.id === item.producto_id);
    map[key].valor += num(item.cantidad) * num(product?.precio_venta);
    return map;
  }, {})).sort((a, b) => b.cantidad - a.cantidad).slice(0, 8);

  const margin = totalIngresos
    ? Math.max(0, (utilidad / totalIngresos) * 100)
    : 0;
  const cashierUsers = arr(data.usuarios).filter((usuario) => String(usuario.rol || '').toLowerCase().includes('cajer'));
  const activeCashierIds = new Set(ventas.map((sale) => num(sale.usuario_id)));
  const activeCashiers = cashierUsers.filter((usuario) => activeCashierIds.has(num(usuario.id)));
  const uniqueClients = new Set(ventas.map((sale) => num(sale.cliente_id)).filter(Boolean));
  const uniqueProviders = new Set(compras.map((purchase) => num(purchase.proveedor_id)).filter(Boolean));

  return (
    <div className="manager-dashboard">
      <Alert type="error">{error || data.dashboardError}</Alert>
      <Alert type="info">{loading ? 'Cargando información del sistema...' : ''}</Alert>
      <div className="dashboard-filter-summary">
        <UiIcon name="store" size={15} />
        <strong>{selectedBranchName}</strong>
        <span>·</span>
        <UiIcon name="calendar" size={15} />
        <strong>{selectedDateLabel}</strong>
      </div>

      <section className="dashboard-metrics">
        <MetricCard title="VENTAS DEL DÍA" value={dashboardMoney(totalVentas)} detail={`${ventas.length} ventas registradas`} icon="cart" color="#28ad63" spark={salesSpark} />
        <MetricCard title="FACTURACIÓN" value={dashboardMoney(totalFacturado)} detail={`${facturas.length} facturas emitidas`} icon="document" color="#1465ef" spark={invoiceSpark} />
        <MetricCard title="UTILIDAD DE CAJA" value={dashboardMoney(utilidad)} detail={`${margin.toFixed(1)}% sobre ingresos`} icon="trend" color="#ff6514" spark={[totalEgresos, utilidad, totalIngresos]} />
        <MetricCard title="CLIENTES" value={shortMoney(uniqueClients.size)} detail={`${uniqueProviders.size} proveedores en el periodo`} icon="users" color="#7a3eb5" spark={[uniqueClients.size, uniqueProviders.size, ventas.length, compras.length]} />
        <MetricCard title="STOCK CRÍTICO" value={shortMoney(stockCritico.length)} detail={`${arr(data.productos).length} productos registrados`} icon="box" color="#ffb20f" spark={stockCritico.map((item) => num(item.cantidad))} />
        <MetricCard title="CAJAS ACTIVAS" value={`${activeCashiers.length} / ${cashierUsers.length}`} detail="cajeros con ventas" icon="receipt" color="#1598b8" spark={[cashierUsers.length, activeCashiers.length, ventas.length]} />
      </section>

      <section className="dashboard-grid dashboard-grid-main">
        <article className="dashboard-panel sales-hours-panel">
          <header><h3>Ventas por hora</h3><span>{selectedDateLabel}</span></header>
          <div className="bar-chart">
            <div className="bar-axis"><span>{dashboardMoney(maxHourly)}</span><span>{dashboardMoney(maxHourly / 2)}</span><span>Bs 0</span></div>
            <div className="bars">
              {hourly.map((value, index) => (
                <div className="bar-column" key={index}>
                  <i style={{ height: `${Math.max(4, (value / maxHourly) * 100)}%` }} title={dashboardMoney(value)} />
                  {(index % 2 === 0 || index === hourly.length - 1) && <span>{String(index + 8).padStart(2, '0')}:00</span>}
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="dashboard-panel branch-panel">
          <header><h3>Ventas por sucursal</h3><span>{selectedDateLabel}</span></header>
          <div className="donut-layout">
            <Donut segments={branchSegments} label="Total" value={dashboardMoney(totalVentas)} />
            <div className="chart-legend">
              {(branchSegments.length ? branchSegments : [{ name: 'Sin ventas registradas', value: 0, color: '#d9dee7' }]).map((segment) => (
                <div key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{dashboardMoney(segment.value)}</strong></div>
              ))}
            </div>
          </div>
        </article>

        <article className="dashboard-panel alerts-panel">
          <header><h3>Alertas del sistema</h3><UiIcon name="alert" size={18} /></header>
          <div className="system-alerts">
            <div className="system-alert critical"><UiIcon name="alert" size={18} /><span><strong>Stock crítico</strong><small>{stockCritico.length} registros bajo mínimo</small></span></div>
            <div className="system-alert"><UiIcon name="inventory" size={18} /><span><strong>Inventario</strong><small>{stock.filter((item) => num(item.cantidad) === 0).length} productos agotados</small></span></div>
            <div className="system-alert warning"><UiIcon name="money" size={18} /><span><strong>Cuentas por cobrar</strong><small>{cuentasPendientes.length} cuentas pendientes</small></span></div>
            <div className="system-alert warning"><UiIcon name="bag" size={18} /><span><strong>Cuentas por pagar</strong><small>{comprasPendientes.length} obligaciones pendientes</small></span></div>
            <div className="system-alert"><UiIcon name="document" size={18} /><span><strong>Facturación</strong><small>{facturas.length} facturas registradas</small></span></div>
          </div>
        </article>
      </section>

      <section className="dashboard-lower-layout">
        <div className="dashboard-lower-main">
          <section className="dashboard-grid dashboard-grid-secondary">
            <article className="dashboard-panel compact-table-panel inventory-ranking">
              <header><h3>Inventario por producto</h3><span>{inventoryByProduct.length} productos con stock</span></header>
              <div className="dashboard-table-wrap">
                <table><thead><tr><th>#</th><th>Producto</th><th>Stock</th><th>Valor estimado</th></tr></thead>
                  <tbody>{inventoryByProduct.map((item, index) => <tr key={item.nombre}><td>{index + 1}</td><td>{item.nombre}</td><td>{shortMoney(item.cantidad)}</td><td>{dashboardMoney(item.valor)}</td></tr>)}</tbody>
                </table>
                {!inventoryByProduct.length && <p className="dashboard-empty">Sin inventario registrado.</p>}
              </div>
            </article>

            <article className="dashboard-panel payment-panel">
              <header><h3>Métodos de pago</h3><span>Ingresos</span></header>
              <div className="donut-layout vertical">
                <Donut segments={paymentSegments} label="Total" value={dashboardMoney(totalIngresos)} />
                <div className="chart-legend">
                  {(paymentSegments.length ? paymentSegments : [{ name: 'Sin pagos registrados', value: 0, color: '#d9dee7' }]).map((segment) => (
                    <div key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{dashboardMoney(segment.value)}</strong></div>
                  ))}
                </div>
              </div>
            </article>

            <article className="dashboard-panel compact-table-panel cashiers-panel">
              <header><h3>Resumen de usuarios</h3><span>{arr(data.usuarios).length} activos</span></header>
              <div className="dashboard-table-wrap">
                <table><thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th></tr></thead>
                  <tbody>{arr(data.usuarios).slice(0, 7).map((usuario) => <tr key={usuario.id}><td>{usuario.nombre}</td><td>{usuario.rol || '-'}</td><td><b className="status-ok">Activo</b></td></tr>)}</tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="dashboard-grid dashboard-grid-tables">
            <article className="dashboard-panel compact-table-panel">
              <header><h3>Inventario crítico</h3><span>{stockCritico.length} alertas</span></header>
              <div className="dashboard-table-wrap">
                <table><thead><tr><th>Producto</th><th>Stock</th><th>Mínimo</th><th>Estado</th></tr></thead>
                  <tbody>{stockCritico.slice(0, 6).map((item) => <tr key={item.id}><td>{item.producto}</td><td>{shortMoney(item.cantidad)}</td><td>{shortMoney(item.stock_minimo)}</td><td><b className={num(item.cantidad) === 0 ? 'status-danger' : 'status-warning'}>{num(item.cantidad) === 0 ? 'Agotado' : 'Bajo'}</b></td></tr>)}</tbody>
                </table>
                {!stockCritico.length && <p className="dashboard-empty">Todo el inventario está sobre el mínimo.</p>}
              </div>
            </article>

            <article className="dashboard-panel compact-table-panel">
              <header><h3>Compras recientes</h3><span>{compras.length} registros</span></header>
              <div className="dashboard-table-wrap">
                <table><thead><tr><th>Proveedor</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead>
                  <tbody>{compras.slice(0, 6).map((compra) => <tr key={compra.id}><td>{compra.proveedor}</td><td>{displayDate(compra.fecha)}</td><td>{dashboardMoney(compra.total)}</td><td><b className={String(compra.estado_pago).toUpperCase() === 'PAGADO' ? 'status-ok' : 'status-warning'}>{compra.estado_pago}</b></td></tr>)}</tbody>
                </table>
                {!compras.length && <p className="dashboard-empty">Sin compras para los filtros seleccionados.</p>}
              </div>
            </article>

            <article className="dashboard-panel compact-table-panel">
              <header><h3>Cuentas por cobrar</h3><span>{dashboardMoney(totalPorCobrar)}</span></header>
              <div className="dashboard-table-wrap">
                <table><thead><tr><th>Cliente</th><th>Saldo</th><th>Estado</th></tr></thead>
                  <tbody>{cuentasCobrar.slice(0, 6).map((cuenta) => <tr key={cuenta.id}><td>{cuenta.cliente}</td><td>{dashboardMoney(cuenta.saldo_pendiente)}</td><td><b className={String(cuenta.estado_cobro).toUpperCase() === 'VENCIDO' ? 'status-danger' : 'status-warning'}>{cuenta.estado_cobro}</b></td></tr>)}</tbody>
                </table>
                {!cuentasCobrar.length && <p className="dashboard-empty">Sin cuentas por cobrar para los filtros.</p>}
              </div>
            </article>
          </section>
        </div>

        <aside className="dashboard-side-column">
          <article className="dashboard-panel service-status">
            <header><h3>Estado SIAT / SIN</h3></header>
            {['SIAT operativo', 'CUFD vigente', 'CUIS activo', 'Conexión estable'].map((item) => <div key={item}><span>{item}</span><b><UiIcon name="check" size={14} /> Activo</b></div>)}
          </article>

          <article className="dashboard-panel finance-summary">
            <header><h3>Resumen financiero</h3><span>{selectedDateLabel}</span></header>
            <p><span>Ingresos</span><strong className="positive">{dashboardMoney(totalIngresos)}</strong></p>
            <p><span>Egresos</span><strong className="negative">{dashboardMoney(totalEgresos)}</strong></p>
            <p><span>Utilidad</span><strong className="positive">{dashboardMoney(utilidad)}</strong></p>
            <p><span>Por pagar</span><strong className="negative">{dashboardMoney(totalPorPagar)}</strong></p>
            <p><span>Margen</span><strong>{margin.toFixed(1)}%</strong></p>
            <div className="margin-progress"><i style={{ width: `${Math.min(100, margin)}%` }} /></div>
          </article>

          <article className="dashboard-panel recent-movements">
            <header><h3>Movimientos de inventario</h3><span>Últimos</span></header>
            {movimientos.slice(0, 7).map((movement) => (
              <div key={movement.id}>
                <span><b>{String(movement.tipo_movimiento).replaceAll('_', ' ')}</b><small>{movement.producto} · {movement.almacen}</small></span>
                <strong className={String(movement.tipo_movimiento).includes('ENTRADA') ? 'positive' : 'negative'}>{String(movement.tipo_movimiento).includes('ENTRADA') ? '+' : '-'}{shortMoney(movement.cantidad)}</strong>
              </div>
            ))}
            {!movimientos.length && <p className="dashboard-empty">Sin movimientos para los filtros.</p>}
          </article>
        </aside>
      </section>

      <footer className="dashboard-footer">© {new Date().getFullYear()} Serafina · La tienda de la abuela</footer>
    </div>
  );
}

function CrudPanel({ title, subtitle, fields, form, setForm, editingId, setEditingId, onSubmit, onCancel }) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      {subtitle && <p className="muted">{subtitle}</p>}
      <form className="form-grid" onSubmit={onSubmit}>
        {fields.map((field) => (
          <Field key={field.name} label={field.label}>
            {field.type === 'select' ? (
              <select value={form[field.name] ?? ''} onChange={(e) => setForm({ ...form, [field.name]: e.target.value })} required={field.required}>
                <option value="">Seleccione...</option>
                {arr(field.options).map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
              </select>
            ) : (
              <input
                type={field.type || 'text'}
                placeholder={field.placeholder || field.label}
                value={form[field.name] ?? ''}
                onChange={(e) => setForm({ ...form, [field.name]: e.target.value })}
                required={field.required}
              />
            )}
          </Field>
        ))}
        <div className="actions end">
          <button>{editingId ? 'Actualizar' : 'Guardar'}</button>
          {editingId && <button type="button" className="secondary" onClick={onCancel}>Cancelar</button>}
        </div>
      </form>
    </section>
  );
}

function Clientes() {
  const { data, error, reload } = useLoad(async () => ({ clientes: await getJSON('/api/sales/clientes') }));
  const [form, setForm] = useState(emptyCliente);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState('');

  const save = async (e) => {
    e.preventDefault();
    try {
      setMsg('');
      if (editingId) await putJSON(`/api/sales/clientes/${editingId}`, form);
      else await postJSON('/api/sales/clientes', form);
      setForm(emptyCliente);
      setEditingId(null);
      setMsg(editingId ? 'Cliente actualizado correctamente' : 'Cliente registrado correctamente');
      reload();
    } catch (err) { setMsg(err.message); }
  };

  const edit = (c) => { setEditingId(c.id); setForm({ nombre: c.nombre || '', nit_ci: c.nit_ci || '', direccion: c.direccion || '', telefono: c.telefono || '', correo: c.correo || '' }); };
  const remove = async (id) => { if (!confirm('¿Eliminar cliente?')) return; await deleteJSON(`/api/sales/clientes/${id}`); reload(); };

  return (
    <Page title="Clientes" subtitle="Registro de clientes para ventas, fiados, WhatsApp, correo y alertas">
      <Alert type="error">{error}</Alert><Alert type={msg.includes('Error') ? 'error' : 'success'}>{msg}</Alert>
      <CrudPanel title="Formulario de cliente" form={form} setForm={setForm} editingId={editingId} setEditingId={setEditingId} onSubmit={save} onCancel={() => { setEditingId(null); setForm(emptyCliente); }} fields={[
        { name: 'nombre', label: 'Nombre completo', required: true },
        { name: 'nit_ci', label: 'NIT / CI' },
        { name: 'direccion', label: 'Dirección' },
        { name: 'telefono', label: 'Teléfono / WhatsApp' },
        { name: 'correo', label: 'Correo electrónico', type: 'email' }
      ]} />
      <section className="panel">
        <h3>Clientes registrados</h3>
        <Table columns={['ID', 'Nombre', 'NIT/CI', 'Dirección', 'Teléfono', 'Correo', 'Puntos', 'Acciones']} rows={arr(data.clientes).map(c => [c.id, c.nombre, c.nit_ci, c.direccion, c.telefono, c.correo, shortMoney(c.puntos), <div className="actions"><button className="small" onClick={() => edit(c)}>Editar</button><button className="small danger" onClick={() => remove(c.id)}>Eliminar</button></div>])} />
      </section>
    </Page>
  );
}

function Proveedores() {
  const { data, error, reload } = useLoad(async () => ({ proveedores: await getJSON('/api/purchases/proveedores') }));
  const [form, setForm] = useState(emptyProveedor);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState('');

  const save = async (e) => {
    e.preventDefault();
    try {
      setMsg('');
      if (editingId) await putJSON(`/api/purchases/proveedores/${editingId}`, form);
      else await postJSON('/api/purchases/proveedores', form);
      setForm(emptyProveedor);
      setEditingId(null);
      setMsg(editingId ? 'Proveedor actualizado correctamente' : 'Proveedor registrado correctamente');
      reload();
    } catch (err) { setMsg(err.message); }
  };

  const edit = (p) => { setEditingId(p.id); setForm({ nombre: p.nombre || '', nit_rut: p.nit_rut || '', direccion: p.direccion || '', telefono: p.telefono || '', correo: p.correo || '' }); };
  const remove = async (id) => { if (!confirm('¿Eliminar proveedor?')) return; await deleteJSON(`/api/purchases/proveedores/${id}`); reload(); };

  return (
    <Page title="Proveedores" subtitle="Registro de proveedores para compras, cuentas por pagar y abastecimiento">
      <Alert type="error">{error}</Alert><Alert type={msg.includes('Error') ? 'error' : 'success'}>{msg}</Alert>
      <CrudPanel title="Formulario de proveedor" form={form} setForm={setForm} editingId={editingId} setEditingId={setEditingId} onSubmit={save} onCancel={() => { setEditingId(null); setForm(emptyProveedor); }} fields={[
        { name: 'nombre', label: 'Nombre / Razón social', required: true },
        { name: 'nit_rut', label: 'NIT / RUT' },
        { name: 'direccion', label: 'Dirección' },
        { name: 'telefono', label: 'Teléfono' },
        { name: 'correo', label: 'Correo electrónico', type: 'email' }
      ]} />
      <section className="panel">
        <h3>Proveedores registrados</h3>
        <Table columns={['ID', 'Nombre', 'NIT/RUT', 'Dirección', 'Teléfono', 'Correo', 'Acciones']} rows={arr(data.proveedores).map(p => [p.id, p.nombre, p.nit_rut, p.direccion, p.telefono, p.correo, <div className="actions"><button className="small" onClick={() => edit(p)}>Editar</button><button className="small danger" onClick={() => remove(p.id)}>Eliminar</button></div>])} />
      </section>
    </Page>
  );
}

function Catalogo() {
  const { data, error, reload } = useLoad(async () => ({
    categorias: await getJSON('/api/catalog/categorias'),
    productos: await getJSON('/api/catalog/productos')
  }));
  const [catForm, setCatForm] = useState(emptyCategoria);
  const [prodForm, setProdForm] = useState(emptyProducto);
  const [editingCat, setEditingCat] = useState(null);
  const [editingProd, setEditingProd] = useState(null);
  const [msg, setMsg] = useState('');

  const categoriasOptions = useMemo(() => arr(data.categorias).map(c => ({ value: c.id, label: c.nombre })), [data.categorias]);

  const saveCategoria = async (e) => {
    e.preventDefault();
    try {
      if (editingCat) await putJSON(`/api/catalog/categorias/${editingCat}`, catForm);
      else await postJSON('/api/catalog/categorias', catForm);
      setMsg(editingCat ? 'Categoría actualizada' : 'Categoría creada');
      setEditingCat(null); setCatForm(emptyCategoria); reload();
    } catch (err) { setMsg(err.message); }
  };

  const saveProducto = async (e) => {
    e.preventDefault();
    try {
      const body = { ...prodForm, categoria_id: num(prodForm.categoria_id), precio_compra_referencia: num(prodForm.precio_compra_referencia), precio_venta: num(prodForm.precio_venta), stock_minimo: num(prodForm.stock_minimo) };
      if (editingProd) await putJSON(`/api/catalog/productos/${editingProd}`, body);
      else await postJSON('/api/catalog/productos', body);
      setMsg(editingProd ? 'Producto actualizado' : 'Producto creado');
      setEditingProd(null); setProdForm(emptyProducto); reload();
    } catch (err) { setMsg(err.message); }
  };

  return (
    <Page title="Catálogo" subtitle="CRUD de categorías, productos, precios y stock mínimo">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <CrudPanel title="Categoría" form={catForm} setForm={setCatForm} editingId={editingCat} setEditingId={setEditingCat} onSubmit={saveCategoria} onCancel={() => { setEditingCat(null); setCatForm(emptyCategoria); }} fields={[{ name: 'nombre', label: 'Nombre', required: true }, { name: 'descripcion', label: 'Descripción' }]} />
      <CrudPanel title="Producto" form={prodForm} setForm={setProdForm} editingId={editingProd} setEditingId={setEditingProd} onSubmit={saveProducto} onCancel={() => { setEditingProd(null); setProdForm(emptyProducto); }} fields={[
        { name: 'categoria_id', label: 'Categoría', type: 'select', options: categoriasOptions, required: true },
        { name: 'sku', label: 'SKU / Código', required: true },
        { name: 'nombre', label: 'Producto', required: true },
        { name: 'descripcion', label: 'Descripción' },
        { name: 'unidad_medida', label: 'Unidad' },
        { name: 'precio_compra_referencia', label: 'Precio compra ref.', type: 'number' },
        { name: 'precio_venta', label: 'Precio venta', type: 'number', required: true },
        { name: 'stock_minimo', label: 'Stock mínimo', type: 'number' }
      ]} />
      <section className="panel"><h3>Categorías</h3><Table columns={['ID', 'Nombre', 'Descripción', 'Acciones']} rows={arr(data.categorias).map(c => [c.id, c.nombre, c.descripcion, <div className="actions"><button className="small" onClick={() => { setEditingCat(c.id); setCatForm({ nombre: c.nombre || '', descripcion: c.descripcion || '' }); }}>Editar</button><button className="small danger" onClick={async () => { if(confirm('¿Eliminar categoría?')) { await deleteJSON(`/api/catalog/categorias/${c.id}`); reload(); } }}>Eliminar</button></div>])} /></section>
      <section className="panel"><h3>Productos</h3><Table columns={['ID', 'SKU', 'Producto', 'Categoría', 'Unidad', 'Compra ref.', 'Venta', 'Stock mín.', 'Acciones']} rows={arr(data.productos).map(p => [p.id, p.sku, p.nombre, p.categoria, p.unidad_medida, money(p.precio_compra_referencia), money(p.precio_venta), p.stock_minimo, <div className="actions"><button className="small" onClick={() => { setEditingProd(p.id); setProdForm({ categoria_id: p.categoria_id || '', sku: p.sku || '', nombre: p.nombre || '', descripcion: p.descripcion || '', unidad_medida: p.unidad_medida || 'UNIDAD', precio_compra_referencia: p.precio_compra_referencia || 0, precio_venta: p.precio_venta || 0, stock_minimo: p.stock_minimo || 0 }); }}>Editar</button><button className="small danger" onClick={async () => { if(confirm('¿Eliminar producto?')) { await deleteJSON(`/api/catalog/productos/${p.id}`); reload(); } }}>Eliminar</button></div>])} /></section>
    </Page>
  );
}

function SucursalesAlmacenes() {
  const { data, error, reload } = useLoad(async () => ({ sucursales: await getJSON('/api/inventory/sucursales'), almacenes: await getJSON('/api/inventory/almacenes') }));
  const [sucForm, setSucForm] = useState(emptySucursal);
  const [almForm, setAlmForm] = useState(emptyAlmacen);
  const [editingSuc, setEditingSuc] = useState(null);
  const [editingAlm, setEditingAlm] = useState(null);
  const [msg, setMsg] = useState('');
  const sucOptions = useMemo(() => arr(data.sucursales).map(s => ({ value: s.id, label: s.nombre })), [data.sucursales]);

  const saveSucursal = async (e) => { e.preventDefault(); try { if (editingSuc) await putJSON(`/api/inventory/sucursales/${editingSuc}`, sucForm); else await postJSON('/api/inventory/sucursales', sucForm); setMsg(editingSuc ? 'Sucursal actualizada' : 'Sucursal creada'); setEditingSuc(null); setSucForm(emptySucursal); reload(); } catch(err) { setMsg(err.message); } };
  const saveAlmacen = async (e) => { e.preventDefault(); try { const body = { ...almForm, sucursal_id: num(almForm.sucursal_id) }; if (editingAlm) await putJSON(`/api/inventory/almacenes/${editingAlm}`, body); else await postJSON('/api/inventory/almacenes', body); setMsg(editingAlm ? 'Almacén actualizado' : 'Almacén creado'); setEditingAlm(null); setAlmForm(emptyAlmacen); reload(); } catch(err) { setMsg(err.message); } };

  return (
    <Page title="Sucursales y almacenes" subtitle="Control multisucursal y stock por ubicación">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <CrudPanel title="Sucursal" form={sucForm} setForm={setSucForm} editingId={editingSuc} setEditingId={setEditingSuc} onSubmit={saveSucursal} onCancel={() => { setEditingSuc(null); setSucForm(emptySucursal); }} fields={[{ name: 'nombre', label: 'Nombre', required: true }, { name: 'direccion', label: 'Dirección' }, { name: 'telefono', label: 'Teléfono' }]} />
      <CrudPanel title="Almacén" form={almForm} setForm={setAlmForm} editingId={editingAlm} setEditingId={setEditingAlm} onSubmit={saveAlmacen} onCancel={() => { setEditingAlm(null); setAlmForm(emptyAlmacen); }} fields={[{ name: 'sucursal_id', label: 'Sucursal', type: 'select', options: sucOptions, required: true }, { name: 'nombre', label: 'Nombre almacén', required: true }, { name: 'descripcion', label: 'Descripción' }]} />
      <section className="panel"><h3>Sucursales</h3><Table columns={['ID', 'Nombre', 'Dirección', 'Teléfono', 'Acciones']} rows={arr(data.sucursales).map(s => [s.id, s.nombre, s.direccion, s.telefono, <div className="actions"><button className="small" onClick={() => { setEditingSuc(s.id); setSucForm({ nombre: s.nombre || '', direccion: s.direccion || '', telefono: s.telefono || '' }); }}>Editar</button><button className="small danger" onClick={async () => { if(confirm('¿Eliminar sucursal?')) { await deleteJSON(`/api/inventory/sucursales/${s.id}`); reload(); } }}>Eliminar</button></div>])} /></section>
      <section className="panel"><h3>Almacenes</h3><Table columns={['ID', 'Almacén', 'Sucursal', 'Descripción', 'Acciones']} rows={arr(data.almacenes).map(a => [a.id, a.nombre, a.sucursal, a.descripcion, <div className="actions"><button className="small" onClick={() => { setEditingAlm(a.id); setAlmForm({ sucursal_id: a.sucursal_id || '', nombre: a.nombre || '', descripcion: a.descripcion || '' }); }}>Editar</button><button className="small danger" onClick={async () => { if(confirm('¿Eliminar almacén?')) { await deleteJSON(`/api/inventory/almacenes/${a.id}`); reload(); } }}>Eliminar</button></div>])} /></section>
    </Page>
  );
}

function Inventario() {
  const { data, error, reload } = useLoad(async () => ({
    stock: await getJSON('/api/inventory/stock'),
    movimientos: await getJSON('/api/inventory/stock/movimientos'),
    productos: await getJSON('/api/catalog/productos'),
    sucursales: await getJSON('/api/inventory/sucursales'),
    almacenes: await getJSON('/api/inventory/almacenes')
  }));
  const [form, setForm] = useState({ producto_id: '', almacen_id: '', cantidad: 1, observacion: '' });
  const [transferForm, setTransferForm] = useState({ producto_id: '', sucursal_origen_id: '', almacen_origen_id: '', sucursal_destino_id: '', almacen_destino_id: '', cantidad: 1, observacion: '' });
  const [msg, setMsg] = useState('');

  const productos = arr(data.productos);
  const sucursales = arr(data.sucursales);
  const almacenes = arr(data.almacenes);
  const almacenesOrigen = almacenes.filter((almacen) => !transferForm.sucursal_origen_id || String(almacen.sucursal_id) === String(transferForm.sucursal_origen_id));
  const almacenesDestino = almacenes.filter((almacen) => !transferForm.sucursal_destino_id || String(almacen.sucursal_id) === String(transferForm.sucursal_destino_id));

  useEffect(() => {
    if (!form.producto_id && productos[0]) setForm((current) => ({ ...current, producto_id: String(productos[0].id) }));
    if (!form.almacen_id && almacenes[0]) setForm((current) => ({ ...current, almacen_id: String(almacenes[0].id) }));
  }, [productos, almacenes, form.producto_id, form.almacen_id]);

  useEffect(() => {
    setTransferForm((current) => {
      const next = { ...current };
      if (!next.producto_id && productos[0]) next.producto_id = String(productos[0].id);
      if (!next.sucursal_origen_id && sucursales[0]) next.sucursal_origen_id = String(sucursales[0].id);
      if (!next.sucursal_destino_id && sucursales[1]) next.sucursal_destino_id = String(sucursales[1].id);
      else if (!next.sucursal_destino_id && sucursales[0]) next.sucursal_destino_id = String(sucursales[0].id);
      return next;
    });
  }, [productos, sucursales]);

  useEffect(() => {
    if (!almacenesOrigen.some((almacen) => String(almacen.id) === String(transferForm.almacen_origen_id))) {
      setTransferForm((current) => ({ ...current, almacen_origen_id: almacenesOrigen[0] ? String(almacenesOrigen[0].id) : '' }));
    }
  }, [almacenesOrigen, transferForm.almacen_origen_id]);

  useEffect(() => {
    if (!almacenesDestino.some((almacen) => String(almacen.id) === String(transferForm.almacen_destino_id))) {
      setTransferForm((current) => ({ ...current, almacen_destino_id: almacenesDestino[0] ? String(almacenesDestino[0].id) : '' }));
    }
  }, [almacenesDestino, transferForm.almacen_destino_id]);

  const ajuste = async (tipo) => {
    try {
      setMsg('');
      await postJSON(`/api/inventory/stock/ajuste-${tipo}`, { producto_id: num(form.producto_id), almacen_id: num(form.almacen_id), cantidad: num(form.cantidad), usuario_id: 1, observacion: form.observacion });
      setMsg(tipo === 'entrada' ? 'Entrada registrada' : 'Salida registrada');
      reload();
    } catch (err) { setMsg(err.message); }
  };

  const transferir = async (event) => {
    event.preventDefault();
    try {
      setMsg('');
      const result = await postJSON('/api/inventory/stock/transferencia', {
        producto_id: num(transferForm.producto_id),
        almacen_origen_id: num(transferForm.almacen_origen_id),
        almacen_destino_id: num(transferForm.almacen_destino_id),
        cantidad: num(transferForm.cantidad),
        observacion: transferForm.observacion
      });
      setMsg(`${result.mensaje}: ${result.producto} (${result.cantidad})`);
      setTransferForm((current) => ({ ...current, cantidad: 1, observacion: '' }));
      reload();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const stockDisponibleOrigen = arr(data.stock).find((row) =>
    String(row.producto_id) === String(transferForm.producto_id) &&
    String(row.almacen_id) === String(transferForm.almacen_origen_id)
  );

  return (
    <Page title="Inventario" subtitle="Stock por almacén, entradas, salidas, transferencias y movimientos">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <section className="panel"><h3>Ajuste rápido de inventario</h3><div className="form-row">
        <select value={form.producto_id} onChange={e => setForm({ ...form, producto_id: e.target.value })}>
          <option value="">Seleccione producto...</option>
          {productos.map(producto => <option key={producto.id} value={producto.id}>{producto.nombre}</option>)}
        </select>
        <select value={form.almacen_id} onChange={e => setForm({ ...form, almacen_id: e.target.value })}>
          <option value="">Seleccione almacén...</option>
          {almacenes.map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.sucursal} · {almacen.nombre}</option>)}
        </select>
        <input type="number" min="0.01" step="0.01" placeholder="Cantidad" value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} />
        <input placeholder="Observación" value={form.observacion} onChange={e => setForm({ ...form, observacion: e.target.value })} />
        <button onClick={() => ajuste('entrada')}>Entrada</button>
        <button className="danger" onClick={() => ajuste('salida')}>Salida</button>
      </div></section>

      <section className="panel">
        <h3>Transferencia entre sucursales</h3>
        <p className="muted">Mueve stock desde un almacén origen hacia un almacén destino. El sistema registra salida y entrada en movimientos.</p>
        <form className="form-grid" onSubmit={transferir}>
          <Field label="Producto">
            <select value={transferForm.producto_id} onChange={e => setTransferForm({ ...transferForm, producto_id: e.target.value })} required>
              <option value="">Seleccione producto...</option>
              {productos.map(producto => <option key={producto.id} value={producto.id}>{producto.nombre}</option>)}
            </select>
          </Field>
          <Field label="Sucursal origen">
            <select value={transferForm.sucursal_origen_id} onChange={e => setTransferForm({ ...transferForm, sucursal_origen_id: e.target.value, almacen_origen_id: '' })} required>
              <option value="">Seleccione sucursal...</option>
              {sucursales.map(sucursal => <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>)}
            </select>
          </Field>
          <Field label="Almacén origen">
            <select value={transferForm.almacen_origen_id} onChange={e => setTransferForm({ ...transferForm, almacen_origen_id: e.target.value })} required>
              <option value="">Seleccione almacén...</option>
              {almacenesOrigen.map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.nombre}</option>)}
            </select>
          </Field>
          <Field label="Sucursal destino">
            <select value={transferForm.sucursal_destino_id} onChange={e => setTransferForm({ ...transferForm, sucursal_destino_id: e.target.value, almacen_destino_id: '' })} required>
              <option value="">Seleccione sucursal...</option>
              {sucursales.map(sucursal => <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>)}
            </select>
          </Field>
          <Field label="Almacén destino">
            <select value={transferForm.almacen_destino_id} onChange={e => setTransferForm({ ...transferForm, almacen_destino_id: e.target.value })} required>
              <option value="">Seleccione almacén...</option>
              {almacenesDestino.map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.nombre}</option>)}
            </select>
          </Field>
          <Field label={`Cantidad${stockDisponibleOrigen ? ` · disponible ${stockDisponibleOrigen.cantidad}` : ''}`}>
            <input type="number" min="0.01" step="0.01" value={transferForm.cantidad} onChange={e => setTransferForm({ ...transferForm, cantidad: e.target.value })} required />
          </Field>
          <Field label="Observación">
            <input value={transferForm.observacion} onChange={e => setTransferForm({ ...transferForm, observacion: e.target.value })} placeholder="Motivo de la transferencia" />
          </Field>
          <div className="actions end">
            <button>Transferir producto</button>
          </div>
        </form>
      </section>
      <section className="panel"><h3>Stock actual</h3><Table columns={['ID', 'Producto', 'SKU', 'Almacén', 'Sucursal', 'Cantidad', 'Stock mínimo']} rows={arr(data.stock).map(s => [s.id, s.producto, s.sku, s.almacen, s.sucursal, s.cantidad, s.stock_minimo])} /></section>
      <section className="panel"><h3>Últimos movimientos</h3><Table columns={['ID', 'Tipo', 'Producto', 'Almacén', 'Sucursal', 'Cantidad', 'Referencia', 'Observación', 'Fecha']} rows={arr(data.movimientos).slice(0, 20).map(m => [m.id, m.tipo_movimiento, m.producto, m.almacen, m.sucursal, m.cantidad, `${m.referencia_tipo || ''} ${m.referencia_id || ''}`, m.observacion, m.fecha])} /></section>
    </Page>
  );
}

function Ventas() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [clientes, productos, ventas, stock, sucursales, almacenes, usuarios] = await Promise.all([
      getJSON('/api/sales/clientes'),
      getJSON('/api/catalog/productos'),
      getJSON('/api/sales/ventas'),
      getJSON('/api/inventory/stock'),
      getJSON('/api/inventory/sucursales'),
      getJSON('/api/inventory/almacenes'),
      getJSON('/api/users/usuarios')
    ]);
    return { clientes, productos, ventas, stock, sucursales, almacenes, usuarios };
  });
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [nitCliente, setNitCliente] = useState('');
  const [correoCliente, setCorreoCliente] = useState('');
  const [sucursalId, setSucursalId] = useState('');
  const [almacenId, setAlmacenId] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [descuento, setDescuento] = useState(0);
  const [condicionPago, setCondicionPago] = useState('CONTADO');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [montoPagado, setMontoPagado] = useState('');
  const [efectivoRecibido, setEfectivoRecibido] = useState('');
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [qrImage, setQrImage] = useState('');
  const [qrError, setQrError] = useState('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [observacion, setObservacion] = useState('');
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(new Date());
  const [lastTransaction, setLastTransaction] = useState(null);
  const searchRef = useRef(null);
  const discountRef = useRef(null);
  const clientRef = useRef(null);

  const clientes = arr(data.clientes);
  const productos = arr(data.productos);
  const stock = arr(data.stock);
  const sucursales = arr(data.sucursales);
  const almacenes = arr(data.almacenes);
  const usuarios = arr(data.usuarios);
  const ventas = arr(data.ventas);

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!sucursalId && sucursales[0]) setSucursalId(String(sucursales[0].id));
    if (!usuarioId && usuarios[0]) setUsuarioId(String(usuarios[0].id));
  }, [sucursales, usuarios, sucursalId, usuarioId]);

  const almacenesSucursal = useMemo(
    () => almacenes.filter(a => !sucursalId || String(a.sucursal_id) === String(sucursalId)),
    [almacenes, sucursalId]
  );

  useEffect(() => {
    if (!almacenesSucursal.some(a => String(a.id) === String(almacenId))) {
      setAlmacenId(almacenesSucursal[0] ? String(almacenesSucursal[0].id) : '');
    }
  }, [almacenesSucursal, almacenId]);

  const selectedClient = clientes.find(c => String(c.id) === String(clienteId));
  const clientByNit = useMemo(() => {
    const target = normalizeDocument(nitCliente);
    if (!target) return null;
    return clientes.find(c => normalizeDocument(c.nit_ci) === target) || null;
  }, [clientes, nitCliente]);
  const resolvedClient = clientByNit || selectedClient || null;
  const selectedBranch = sucursales.find(s => String(s.id) === String(sucursalId));
  const selectedWarehouse = almacenes.find(a => String(a.id) === String(almacenId));
  const cashier = usuarios.find(u => String(u.id) === String(usuarioId));

  useEffect(() => {
    if (clientByNit) {
      if (String(clienteId) !== String(clientByNit.id)) setClienteId(String(clientByNit.id));
      if (correoCliente !== (clientByNit.correo || '')) setCorreoCliente(clientByNit.correo || '');
      return;
    }

    if (clienteId) setClienteId('');
    if (correoCliente) setCorreoCliente('');
  }, [clientByNit, clienteId, correoCliente]);

  const searchableProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return productos
      .filter(p => `${p.sku} ${p.nombre} ${p.categoria || ''}`.toLowerCase().includes(term))
      .map(product => {
        const stockRow = stock.find(s => String(s.producto_id) === String(product.id) && String(s.almacen_id) === String(almacenId));
        return { ...product, stock_disponible: num(stockRow?.cantidad) };
      })
      .slice(0, 8);
  }, [search, productos, stock, almacenId]);

  const subtotal = cart.reduce((sum, item) => sum + (item.cantidad * item.precio_unitario) - item.descuento, 0);
  const total = Math.max(subtotal - num(descuento), 0);
  const totalUnits = cart.reduce((sum, item) => sum + item.cantidad, 0);
  const montoCobrado = condicionPago === 'CREDITO'
    ? 0
    : condicionPago === 'PARCIAL'
      ? num(montoPagado)
      : total;
  const cambio = metodoPago === 'EFECTIVO'
    ? Math.max(num(efectivoRecibido) - montoCobrado, 0)
    : 0;
  const posMoney = value => `${Number(value || 0).toFixed(2)} Bs`;

  useEffect(() => {
    let active = true;

    if (metodoPago !== 'QR' || condicionPago === 'CREDITO' || montoCobrado <= 0 || !numeroOperacion) {
      setQrImage('');
      setQrError('');
      return undefined;
    }

    const paymentPayload = JSON.stringify({
      comercio: 'OmniCommerce',
      moneda: 'BOB',
      monto: Number(montoCobrado.toFixed(2)),
      operacion: numeroOperacion,
      sucursal: selectedBranch?.nombre || '',
      concepto: 'Pago de venta'
    });

    QRCode.toDataURL(paymentPayload, {
      width: 420,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#ffffff' }
    }).then(image => {
      if (active) {
        setQrImage(image);
        setQrError('');
      }
    }).catch(() => {
      if (active) {
        setQrImage('');
        setQrError('No se pudo generar el código QR.');
      }
    });

    return () => { active = false; };
  }, [metodoPago, condicionPago, montoCobrado, numeroOperacion, selectedBranch?.nombre]);

  useEffect(() => {
    if (!qrModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setQrModalOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [qrModalOpen]);

  const showMessage = (text, type = 'success') => {
    setMsg(text);
    setMsgType(type);
  };

  const clearSale = (focus = true) => {
    setCart([]);
    setSearch('');
    setClienteId('');
    setNitCliente('');
    setCorreoCliente('');
    setDescuento(0);
    setCondicionPago('CONTADO');
    setMetodoPago('EFECTIVO');
    setMontoPagado('');
    setEfectivoRecibido('');
    setNumeroOperacion('');
    setQrImage('');
    setQrError('');
    setQrModalOpen(false);
    setObservacion('');
    setMsg('');
    if (focus) setTimeout(() => searchRef.current?.focus(), 0);
  };

  const addProduct = product => {
    if (!almacenId) return showMessage('Seleccione un almacén antes de agregar productos.', 'error');
    const stockRow = stock.find(s => String(s.producto_id) === String(product.id) && String(s.almacen_id) === String(almacenId));
    const available = num(stockRow?.cantidad);
    if (available <= 0) return showMessage(`No existe stock de ${product.nombre} en el almacén seleccionado.`, 'error');

    setCart(current => {
      const index = current.findIndex(item => String(item.producto_id) === String(product.id) && String(item.almacen_id) === String(almacenId));
      if (index >= 0) {
        if (current[index].cantidad >= available) {
          showMessage(`Stock máximo disponible: ${available}.`, 'error');
          return current;
        }
        return current.map((item, i) => i === index ? { ...item, cantidad: item.cantidad + 1 } : item);
      }
      return [...current, {
        producto_id: product.id,
        almacen_id: num(almacenId),
        sku: product.sku,
        nombre: product.nombre,
        cantidad: 1,
        precio_unitario: num(product.precio_venta),
        descuento: 0,
        stock_disponible: available
      }];
    });
    setSearch('');
    showMessage(`${product.nombre} agregado a la venta.`);
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const updateQuantity = (index, delta) => {
    setCart(current => current.flatMap((item, i) => {
      if (i !== index) return [item];
      const next = item.cantidad + delta;
      if (next <= 0) return [];
      if (next > item.stock_disponible) {
        showMessage(`Stock máximo disponible: ${item.stock_disponible}.`, 'error');
        return [item];
      }
      return [{ ...item, cantidad: next }];
    }));
  };

  const selectPaymentMethod = method => {
    setMetodoPago(method);
    setEfectivoRecibido('');
    setNumeroOperacion(method === 'QR'
      ? `QR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
      : '');
    setQrModalOpen(method === 'QR');
  };

  const submitSale = async () => {
    if (!cart.length) return showMessage('Agregue al menos un producto a la venta.', 'error');
    if (!usuarioId || !sucursalId) return showMessage('Seleccione cajero y sucursal.', 'error');
    if ((condicionPago === 'CREDITO' || condicionPago === 'PARCIAL') && !resolvedClient) {
      return showMessage('Las ventas a crédito o parciales requieren un NIT/CI registrado.', 'error');
    }
    if (condicionPago === 'PARCIAL' && (num(montoPagado) <= 0 || num(montoPagado) >= total)) {
      return showMessage('Para pago parcial ingrese un monto mayor a 0 y menor al total.', 'error');
    }
    if (montoCobrado > 0 && metodoPago === 'EFECTIVO' && num(efectivoRecibido) < montoCobrado) {
      return showMessage(`El efectivo recibido debe cubrir ${posMoney(montoCobrado)}.`, 'error');
    }
    if (montoCobrado > 0 && ['TARJETA', 'QR'].includes(metodoPago) && !numeroOperacion.trim()) {
      return showMessage(`Ingrese la referencia de la operación de ${metodoPago === 'TARJETA' ? 'tarjeta' : 'QR'}.`, 'error');
    }

    const snapshot = {
      items: cart.map(item => ({ ...item })),
      subtotal,
      descuento: num(descuento),
      total,
      cliente: resolvedClient?.nombre || 'Consumidor final',
      nit: nitCliente || '0',
      correo: (resolvedClient?.correo || correoCliente).trim(),
      sucursal: selectedBranch?.nombre || '',
      cajero: cashier?.nombre || '',
      metodoPago,
      numeroOperacion: numeroOperacion.trim(),
      efectivoRecibido: num(efectivoRecibido),
      cambio,
      fecha: new Date()
    };

    try {
      setBusy(true);
      const result = await postJSON('/api/sales/ventas', {
        cliente_id: resolvedClient ? num(resolvedClient.id) : null,
        cliente_nit_ci: nitCliente || null,
        usuario_id: num(usuarioId),
        sucursal_id: num(sucursalId),
        condicion_pago: condicionPago,
        metodo_pago: metodoPago,
        monto_pagado: condicionPago === 'PARCIAL' ? num(montoPagado) : 0,
        monto_recibido: metodoPago === 'EFECTIVO' ? num(efectivoRecibido) : montoCobrado,
        numero_operacion: numeroOperacion.trim() || null,
        descuento: num(descuento),
        canal_venta: 'PUNTO_VENTA',
        observacion,
        detalles: cart.map(item => ({
          producto_id: item.producto_id,
          almacen_id: item.almacen_id,
          cantidad: item.cantidad,
          precio_unitario: item.precio_unitario,
          descuento: item.descuento
        }))
      });

      snapshot.codigo = result.codigo;
      snapshot.ventaId = result.venta_id;

      const invoice = await postJSON('/api/billing/facturas', {
        venta_id: result.venta_id,
        nit_cliente: nitCliente || '0',
        razon_social: resolvedClient?.nombre || 'Consumidor Final',
        url_pdf: null
      });
      snapshot.numeroFactura = invoice.numero_factura;
      snapshot.facturaId = invoice.factura_id;

      let pdfMessage = ' PDF de rollo descargado.';
      let emailMessage = '';
      let pdfFile = null;
      try {
        pdfFile = downloadRollInvoicePdf(snapshot);
      } catch (pdfError) {
        pdfMessage = ` No se pudo descargar el PDF: ${pdfError.message}.`;
      }

      if (pdfFile) {
        const saleEmail = snapshot.correo;
        if (saleEmail) {
          try {
            const pdfBase64 = await blobToBase64(pdfFile.blob);
            const emailResult = await postJSON(`/api/billing/facturas/${invoice.factura_id}/enviar-correo`, {
              correo_cliente: saleEmail,
              pdf_base64: pdfBase64,
              pdf_filename: pdfFile.fileName
            });
            snapshot.correoEnviado = Boolean(emailResult.correo_enviado);
            snapshot.correoCliente = emailResult.correo_cliente || saleEmail;
            emailMessage = ` Factura enviada a ${snapshot.correoCliente}.`;
          } catch (emailError) {
            snapshot.correoEnviado = false;
            snapshot.correoCliente = saleEmail;
            emailMessage = ` Correo no enviado: ${emailError.message}.`;
          }
        } else {
          emailMessage = ' Correo no enviado: el cliente no tiene correo registrado.';
        }
      } else {
        emailMessage = ' Correo no enviado porque no se pudo generar el PDF.';
      }

      setLastTransaction(snapshot);
      clearSale(false);
      const pointsMessage = result.puntos_sumados
        ? ' Se sumó 1 punto al cliente.'
        : resolvedClient
          ? ' No se sumaron puntos; verifique que la columna clientes.puntos exista y que sales-service esté reiniciado.'
          : '';
      showMessage(`Venta ${result.codigo} registrada correctamente. Factura ${invoice.numero_factura} generada.${pointsMessage}${pdfMessage}${emailMessage}`);
      await reload();
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = () => {
    if (!lastTransaction && !cart.length) return showMessage('No existe una venta para imprimir.', 'error');
    window.print();
  };

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'F9') { event.preventDefault(); submitSale(); }
      if (event.key === 'F10') { event.preventDefault(); submitSale(); }
      if (event.key === 'F11') { event.preventDefault(); handlePrint(); }
      if (event.key === 'F12') { event.preventDefault(); clearSale(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const printable = lastTransaction || {
    items: cart,
    subtotal,
    descuento: num(descuento),
    total,
    cliente: resolvedClient?.nombre || 'Consumidor final',
    nit: nitCliente || '0',
    correo: (resolvedClient?.correo || correoCliente).trim(),
    sucursal: selectedBranch?.nombre || '',
    cajero: cashier?.nombre || '',
    metodoPago,
    numeroOperacion: numeroOperacion.trim(),
    efectivoRecibido: num(efectivoRecibido),
    cambio,
    fecha: new Date()
  };

  return (
    <div className="pos-module">
      <header className="pos-header">
        <div className="pos-title">
          <span className="pos-title-mark">OS</span>
          <div><strong>OmniCommerce</strong><small>Tienda de la Abuela Serafina</small></div>
        </div>
        <div className="pos-register">Caja 01</div>
        <label className="pos-header-select">
          <span>Cajero</span>
          <select value={usuarioId} onChange={e => setUsuarioId(e.target.value)}>
            {usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
        <time className="pos-clock">{clock.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}</time>
      </header>

      {(error || loading || msg) && (
        <div className={`pos-message ${error || msgType === 'error' ? 'error' : loading ? 'info' : 'success'}`}>
          {error || (loading ? 'Cargando datos de caja...' : msg)}
        </div>
      )}

      <div className="pos-workspace">
        <aside className="pos-command-bar">
          <button className="pos-command green" onClick={() => clearSale()}><PosIcon name="cart" /><span>Nueva venta</span></button>
          <button className="pos-command blue" onClick={() => searchRef.current?.focus()}><PosIcon name="search" /><span>Buscar producto</span></button>
          <button className="pos-command purple" onClick={() => clientRef.current?.focus()}><PosIcon name="user" /><span>Clientes</span></button>
          <button className="pos-command orange" onClick={() => discountRef.current?.focus()}><PosIcon name="tag" /><span>Descuentos</span></button>
          <button className="pos-command red" onClick={() => clearSale()}><PosIcon name="cancel" /><span>Anular venta</span></button>
        </aside>

        <section className="pos-sale-area">
          <div className="pos-context-row">
            <label><span>Sucursal</span><select value={sucursalId} onChange={e => setSucursalId(e.target.value)}>{sucursales.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
            <label><span>Almacén</span><select value={almacenId} onChange={e => setAlmacenId(e.target.value)}>{almacenesSucursal.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
          </div>

          <div className="pos-search-box">
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && searchableProducts[0]) {
                  e.preventDefault();
                  addProduct(searchableProducts[0]);
                }
              }}
              placeholder="Escanear SKU o buscar producto por nombre..."
              autoComplete="off"
            />
            <button type="button" onClick={() => searchableProducts[0] && addProduct(searchableProducts[0])} aria-label="Agregar primer producto encontrado"><PosIcon name="search" size={24} /></button>
            {search && (
              <div className="pos-search-results">
                {searchableProducts.length ? searchableProducts.map(product => (
                  <button key={product.id} type="button" onClick={() => addProduct(product)}>
                    <span><strong>{product.nombre}</strong><small>{product.sku} · {product.categoria}</small></span>
                    <span><strong>{posMoney(product.precio_venta)}</strong><small>Stock: {product.stock_disponible}</small></span>
                  </button>
                )) : <p>No hay productos con stock para esta búsqueda.</p>}
              </div>
            )}
          </div>

          <div className="pos-cart">
            <table>
              <thead><tr><th>Producto</th><th>Cant.</th><th>Precio unit.</th><th>Subtotal</th><th></th></tr></thead>
              <tbody>
                {cart.length ? cart.map((item, index) => (
                  <tr key={`${item.producto_id}-${item.almacen_id}`}>
                    <td><strong>{item.nombre}</strong><small>{item.sku} · Stock {item.stock_disponible}</small></td>
                    <td>
                      <div className="pos-quantity">
                        <button type="button" onClick={() => updateQuantity(index, -1)}><PosIcon name="minus" size={16} /></button>
                        <span>{item.cantidad}</span>
                        <button type="button" onClick={() => updateQuantity(index, 1)}><PosIcon name="plus" size={16} /></button>
                      </div>
                    </td>
                    <td>{posMoney(item.precio_unitario)}</td>
                    <td><strong>{posMoney((item.cantidad * item.precio_unitario) - item.descuento)}</strong></td>
                    <td><button className="pos-remove" type="button" onClick={() => setCart(current => current.filter((_, i) => i !== index))}><PosIcon name="trash" size={18} /></button></td>
                  </tr>
                )) : (
                  <tr className="pos-empty-cart"><td colSpan="5"><PosIcon name="cart" size={38} /><strong>Venta lista para comenzar</strong><span>Busque o escanee un producto para agregarlo.</span></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="pos-cart-summary"><span>{cart.length} productos</span><span>{totalUnits} unidades</span><span>Almacén: {selectedWarehouse?.nombre || 'Sin seleccionar'}</span></div>
        </section>

        <aside className="pos-payment-panel">
          <div className="pos-totals">
            <div><span>Subtotal</span><strong>{posMoney(subtotal)}</strong></div>
            <div className="discount"><span>Descuento</span><strong>{posMoney(descuento)}</strong></div>
            <div className="grand-total"><span>Total</span><strong>{posMoney(total)}</strong></div>
          </div>

          <div className="pos-customer">
            <label>
              <span>NIT / CI Cliente</span>
              <input ref={clientRef} value={nitCliente} onChange={e => setNitCliente(e.target.value)} placeholder="Buscar por NIT/CI" />
              {nitCliente && (
                <small className={resolvedClient ? 'pos-client-match' : 'pos-client-missing'}>
                  {resolvedClient
                    ? `${resolvedClient.nombre} · Puntos: ${shortMoney(resolvedClient.puntos)}`
                    : 'Cliente no registrado para este NIT/CI'}
                </small>
              )}
            </label>
            <label><span>Correo electrónico</span><input type="email" value={correoCliente} onChange={e => setCorreoCliente(e.target.value)} placeholder="cliente@correo.com" readOnly={Boolean(resolvedClient)} /></label>
            <label><span>Descuento general</span><input ref={discountRef} type="number" min="0" max={subtotal} step="0.01" value={descuento} onChange={e => setDescuento(e.target.value)} /></label>
          </div>

          <div className="pos-payment-condition">
            <span>Condición de pago</span>
            <div>
              {['CONTADO', 'PARCIAL', 'CREDITO'].map(condition => (
                <button type="button" key={condition} className={condicionPago === condition ? 'active' : ''} onClick={() => {
                  setCondicionPago(condition);
                  setMontoPagado('');
                  setEfectivoRecibido('');
                  setNumeroOperacion('');
                  setQrModalOpen(false);
                }}>
                  {condition === 'CREDITO' ? 'CRÉDITO' : condition}
                </button>
              ))}
            </div>
            {condicionPago === 'PARCIAL' && <input type="number" min="0" step="0.01" value={montoPagado} onChange={e => setMontoPagado(e.target.value)} placeholder="Monto pagado ahora" />}
          </div>

          <div className="pos-payment-methods">
            <span>Método de pago</span>
            <div>
              {[
                ['EFECTIVO', 'cash', 'green'],
                ['TARJETA', 'card', 'blue'],
                ['QR', 'qr', 'purple']
              ].map(([method, icon, color]) => (
                <button type="button" key={method} className={`${color} ${metodoPago === method ? 'active' : ''}`} onClick={() => selectPaymentMethod(method)}>
                  <PosIcon name={icon} size={30} /><span>{method[0] + method.slice(1).toLowerCase()}</span>
                </button>
              ))}
            </div>
          </div>

          {condicionPago !== 'CREDITO' && (
            <div className={`pos-payment-detail ${metodoPago.toLowerCase()}`}>
              {metodoPago === 'EFECTIVO' ? (
                <>
                  <label>
                    <span>Efectivo recibido</span>
                    <input type="number" min="0" step="0.01" value={efectivoRecibido} onChange={e => setEfectivoRecibido(e.target.value)} placeholder={posMoney(montoCobrado)} />
                  </label>
                  <div><span>Cambio</span><strong>{posMoney(cambio)}</strong></div>
                </>
              ) : metodoPago === 'TARJETA' ? (
                <label>
                  <span>Autorización / referencia</span>
                  <input maxLength="100" value={numeroOperacion} onChange={e => setNumeroOperacion(e.target.value)} placeholder="Ej. AUT-458921" />
                </label>
              ) : (
                <div className="pos-qr-summary">
                  <div>
                    <PosIcon name="qr" size={28} />
                    <span><strong>Pago QR preparado</strong><small>{posMoney(montoCobrado)}</small></span>
                  </div>
                  <button type="button" onClick={() => setQrModalOpen(true)}>Mostrar QR</button>
                </div>
              )}
              <small>Monto a cobrar: <strong>{posMoney(montoCobrado)}</strong></small>
            </div>
          )}

          <label className="pos-observation"><span>Observación</span><textarea value={observacion} onChange={e => setObservacion(e.target.value)} placeholder="Nota opcional para la venta" /></label>
        </aside>
      </div>

      <div className="pos-actions">
        <button className="charge" disabled={busy} onClick={() => submitSale()}>Cobrar + PDF <kbd>F9</kbd></button>
        <button className="invoice" disabled={busy} onClick={() => submitSale()}>Facturar PDF <kbd>F10</kbd></button>
        <button className="print" onClick={handlePrint}><PosIcon name="print" size={22} /> Imprimir <kbd>F11</kbd></button>
        <button className="cancel" onClick={() => clearSale()}>Cancelar <kbd>F12</kbd></button>
      </div>

      <footer className="pos-status">
        <span><i></i> {error ? 'Sin conexión' : 'Conectado'}</span>
        <strong>Sucursal: {selectedBranch?.nombre || 'No seleccionada'}</strong>
        <span>Últimas ventas: {ventas.length} · v1.2.0</span>
      </footer>

      <section className="pos-recent-sales">
        <div><h3>Ventas recientes</h3><span>Últimos movimientos registrados</span></div>
        <div className="pos-recent-grid">
          {ventas.slice(0, 5).map(v => (
            <article key={v.id}><span>{v.codigo}</span><strong>{posMoney(v.total)}</strong><small>{v.cliente} · {v.condicion_pago}</small></article>
          ))}
        </div>
      </section>

      {qrModalOpen && (
        <div className="pos-qr-modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) setQrModalOpen(false);
        }}>
          <section className="pos-qr-modal" role="dialog" aria-modal="true" aria-labelledby="pos-qr-modal-title">
            <button className="pos-qr-modal-close" type="button" onClick={() => setQrModalOpen(false)} aria-label="Cerrar ventana QR">
              <PosIcon name="cancel" size={26} />
            </button>
            <header>
              <span className="pos-qr-modal-icon"><PosIcon name="qr" size={32} /></span>
              <div>
                <h2 id="pos-qr-modal-title">Pago mediante QR</h2>
                <p>Solicite al cliente escanear el código con su aplicación de pago.</p>
              </div>
            </header>
            {montoCobrado > 0 ? (
              <div className="pos-qr-modal-content">
                {qrImage
                  ? <img src={qrImage} alt={`Código QR para pagar ${posMoney(montoCobrado)}`} />
                  : <div className="pos-qr-modal-loading">{qrError || 'Generando código QR...'}</div>}
                <div className="pos-qr-modal-total">
                  <span>Total a pagar</span>
                  <strong>{posMoney(montoCobrado)}</strong>
                </div>
                <p><span>Comercio</span><strong>OmniCommerce</strong></p>
                <p><span>Sucursal</span><strong>{selectedBranch?.nombre || 'Sin sucursal'}</strong></p>
                <small>Operación: {numeroOperacion}</small>
              </div>
            ) : (
              <div className="pos-qr-modal-empty">
                <PosIcon name="cart" size={42} />
                <strong>Aún no existe un monto para cobrar</strong>
                <span>Agregue productos a la venta y vuelva a mostrar el QR.</span>
              </div>
            )}
            <button className="pos-qr-modal-ready" type="button" onClick={() => setQrModalOpen(false)}>
              Listo, continuar con la venta
            </button>
          </section>
        </div>
      )}

      <div className="pos-print-receipt">
        <h1>OmniCommerce</h1>
        <p>Tienda de la Abuela Serafina</p>
        <p>Sucursal: {printable.sucursal}</p>
        <p>Cajero: {printable.cajero}</p>
        <p>NIT/CI: {printable.nit}</p>
        {printable.codigo && <p>Venta: {printable.codigo}</p>}
        {printable.numeroFactura && <p>Factura: {printable.numeroFactura}</p>}
        <hr />
        {printable.items.map((item, index) => <p key={index}>{item.nombre} x{item.cantidad} <strong>{posMoney((item.cantidad * item.precio_unitario) - item.descuento)}</strong></p>)}
        <hr />
        <p>Subtotal <strong>{posMoney(printable.subtotal)}</strong></p>
        <p>Descuento <strong>{posMoney(printable.descuento)}</strong></p>
        <h2>Total <strong>{posMoney(printable.total)}</strong></h2>
        <p>Pago: {printable.metodoPago}</p>
        {printable.numeroOperacion && <p>Operación: {printable.numeroOperacion}</p>}
        {printable.metodoPago === 'EFECTIVO' && printable.efectivoRecibido > 0 && <p>Recibido: <strong>{posMoney(printable.efectivoRecibido)}</strong></p>}
        {printable.metodoPago === 'EFECTIVO' && printable.efectivoRecibido > 0 && <p>Cambio: <strong>{posMoney(printable.cambio)}</strong></p>}
        <p>Gracias por su compra.</p>
      </div>
    </div>
  );
}

function Compras() {
  const { data, error, reload } = useLoad(async () => ({ proveedores: await getJSON('/api/purchases/proveedores'), productos: await getJSON('/api/catalog/productos'), compras: await getJSON('/api/purchases/compras') }));
  const [form, setForm] = useState({ proveedor_id: 1, sucursal_id: 1, usuario_id: 1, producto_id: 1, almacen_id: 1, cantidad: 10, cantidad_bonificada: 0, precio_costo: 7.5, descuento: 0, numero_documento: 'FAC-001', condicion_pago: 'CONTADO', metodo_pago: 'EFECTIVO', monto_pagado: 0, observacion: '' });
  const [msg, setMsg] = useState('');
  const total = num(form.cantidad) * num(form.precio_costo) - num(form.descuento);

  const save = async (e) => { e.preventDefault(); try { await postJSON('/api/purchases/compras', { proveedor_id: num(form.proveedor_id), usuario_id: num(form.usuario_id), sucursal_id: num(form.sucursal_id), numero_documento: form.numero_documento, condicion_pago: form.condicion_pago, metodo_pago: form.metodo_pago, monto_pagado: num(form.monto_pagado), observacion: form.observacion, detalles: [{ producto_id: num(form.producto_id), almacen_id: num(form.almacen_id), cantidad: num(form.cantidad), cantidad_bonificada: num(form.cantidad_bonificada), precio_costo: num(form.precio_costo), descuento: num(form.descuento) }] }); setMsg('Compra registrada, stock aumentado y pago/deuda procesado'); reload(); } catch(err) { setMsg(err.message); } };

  return (
    <Page title="Compras" subtitle="Registra compras a proveedores y bonificaciones">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <section className="panel"><h3>Nueva compra rápida</h3><form className="form-grid" onSubmit={save}><Field label="Proveedor ID"><input type="number" value={form.proveedor_id} onChange={e => setForm({ ...form, proveedor_id: e.target.value })} /></Field><Field label="Documento"><input value={form.numero_documento} onChange={e => setForm({ ...form, numero_documento: e.target.value })} /></Field><Field label="Producto ID"><input type="number" value={form.producto_id} onChange={e => setForm({ ...form, producto_id: e.target.value })} /></Field><Field label="Almacén ID"><input type="number" value={form.almacen_id} onChange={e => setForm({ ...form, almacen_id: e.target.value })} /></Field><Field label="Cantidad comprada"><input type="number" value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} /></Field><Field label="Bonificación"><input type="number" value={form.cantidad_bonificada} onChange={e => setForm({ ...form, cantidad_bonificada: e.target.value })} /></Field><Field label="Costo unitario"><input type="number" value={form.precio_costo} onChange={e => setForm({ ...form, precio_costo: e.target.value })} /></Field><Field label="Descuento"><input type="number" value={form.descuento} onChange={e => setForm({ ...form, descuento: e.target.value })} /></Field><Field label="Condición"><select value={form.condicion_pago} onChange={e => setForm({ ...form, condicion_pago: e.target.value })}><option>CONTADO</option><option>CREDITO</option><option>PARCIAL</option></select></Field><Field label="Método pago"><select value={form.metodo_pago} onChange={e => setForm({ ...form, metodo_pago: e.target.value })}><option>EFECTIVO</option><option>TARJETA</option><option>TRANSFERENCIA</option><option>QR</option><option>OTRO</option></select></Field><div className="total-box">Total compra: <strong>{money(total)}</strong><br />Entrada real: <strong>{num(form.cantidad) + num(form.cantidad_bonificada)}</strong></div><button>Registrar compra</button></form></section>
      <section className="panel"><h3>Compras registradas</h3><Table columns={['ID', 'Proveedor', 'Documento', 'Total', 'Condición', 'Fecha']} rows={arr(data.compras).map(c => [c.id, c.proveedor, c.numero_documento, money(c.total), c.condicion_pago, c.fecha])} /></section>
    </Page>
  );
}

function Finanzas() {
  const { data, error, reload } = useLoad(async () => ({ pagos: await getJSON('/api/payments/pagos'), cxc: await getJSON('/api/payments/cuentas-cobrar'), cxp: await getJSON('/api/payments/cuentas-pagar'), resumen: await getJSON('/api/payments/resumen') }));
  const [pagoCxc, setPagoCxc] = useState({ id: '', monto_pagado: '', metodo_pago: 'EFECTIVO', observacion: '' });
  const [pagoCxp, setPagoCxp] = useState({ id: '', monto_pagado: '', metodo_pago: 'EFECTIVO', observacion: '' });
  const [msg, setMsg] = useState('');
  const pagar = async (tipo) => { try { const form = tipo === 'cxc' ? pagoCxc : pagoCxp; const url = tipo === 'cxc' ? `/api/payments/cuentas-cobrar/${form.id}/pagar` : `/api/payments/cuentas-pagar/${form.id}/pagar`; await postJSON(url, { monto_pagado: num(form.monto_pagado), metodo_pago: form.metodo_pago, observacion: form.observacion }); setMsg('Pago registrado correctamente'); reload(); } catch(err) { setMsg(err.message); } };

  return (
    <Page title="Finanzas" subtitle="Pagos, cuentas por cobrar, cuentas por pagar y amortizaciones">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <section className="cards"><Card title="Ingresos" value={money(data.resumen?.total_ingresos)} /><Card title="Egresos" value={money(data.resumen?.total_egresos)} /><Card title="Saldo por cobrar" value={money(data.resumen?.total_por_cobrar)} /><Card title="Saldo por pagar" value={money(data.resumen?.total_por_pagar)} /></section>
      <section className="panel"><h3>Amortizar cuenta por cobrar</h3><div className="form-row"><input placeholder="ID CxC" value={pagoCxc.id} onChange={e => setPagoCxc({ ...pagoCxc, id: e.target.value })} /><input placeholder="Monto" type="number" value={pagoCxc.monto_pagado} onChange={e => setPagoCxc({ ...pagoCxc, monto_pagado: e.target.value })} /><select value={pagoCxc.metodo_pago} onChange={e => setPagoCxc({ ...pagoCxc, metodo_pago: e.target.value })}><option>EFECTIVO</option><option>QR</option><option>TRANSFERENCIA</option></select><input placeholder="Observación" value={pagoCxc.observacion} onChange={e => setPagoCxc({ ...pagoCxc, observacion: e.target.value })} /><button onClick={() => pagar('cxc')}>Registrar abono</button></div></section>
      <section className="panel"><h3>Amortizar cuenta por pagar</h3><div className="form-row"><input placeholder="ID CxP" value={pagoCxp.id} onChange={e => setPagoCxp({ ...pagoCxp, id: e.target.value })} /><input placeholder="Monto" type="number" value={pagoCxp.monto_pagado} onChange={e => setPagoCxp({ ...pagoCxp, monto_pagado: e.target.value })} /><select value={pagoCxp.metodo_pago} onChange={e => setPagoCxp({ ...pagoCxp, metodo_pago: e.target.value })}><option>EFECTIVO</option><option>QR</option><option>TRANSFERENCIA</option></select><input placeholder="Observación" value={pagoCxp.observacion} onChange={e => setPagoCxp({ ...pagoCxp, observacion: e.target.value })} /><button onClick={() => pagar('cxp')}>Registrar pago</button></div></section>
      <section className="panel"><h3>Cuentas por cobrar</h3><Table columns={['ID', 'Cliente', 'Venta', 'Total', 'Saldo', 'Estado']} rows={arr(data.cxc).map(c => [c.id, c.cliente, c.venta_id, money(c.monto_total), money(c.saldo_pendiente), c.estado_cobro])} /></section>
      <section className="panel"><h3>Cuentas por pagar</h3><Table columns={['ID', 'Proveedor', 'Compra', 'Total', 'Saldo', 'Estado']} rows={arr(data.cxp).map(c => [c.id, c.proveedor, c.compra_id, money(c.monto_total), money(c.saldo_pendiente), c.estado_pago])} /></section>
      <section className="panel"><h3>Pagos registrados</h3><Table columns={['ID', 'Tipo', 'Monto', 'Método', 'Fecha']} rows={arr(data.pagos).map(p => [p.id, p.tipo_flujo, money(p.monto_pagado), p.metodo_pago, p.fecha])} /></section>
    </Page>
  );
}

function Facturacion() {
  const { data, error, reload } = useLoad(async () => ({ facturas: await getJSON('/api/billing/facturas'), ventasSinFactura: await getJSON('/api/billing/facturas/ventas-sin-factura') }));
  const [form, setForm] = useState({ venta_id: '', nit_cliente: '', razon_social: '', url_pdf: '' });
  const [msg, setMsg] = useState('');
  const save = async (e) => { e.preventDefault(); try { await postJSON('/api/billing/facturas', { venta_id: num(form.venta_id), nit_cliente: form.nit_cliente, razon_social: form.razon_social, url_pdf: form.url_pdf || null }); setMsg('Factura generada correctamente'); setForm({ venta_id: '', nit_cliente: '', razon_social: '', url_pdf: '' }); reload(); } catch(err) { setMsg(err.message); } };

  return (
    <Page title="Facturación" subtitle="Generación de factura o comprobante por venta">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <section className="panel"><h3>Nueva factura</h3><form className="form-row" onSubmit={save}><input placeholder="Venta ID" value={form.venta_id} onChange={e => setForm({ ...form, venta_id: e.target.value })} /><input placeholder="NIT cliente" value={form.nit_cliente} onChange={e => setForm({ ...form, nit_cliente: e.target.value })} /><input placeholder="Razón social" value={form.razon_social} onChange={e => setForm({ ...form, razon_social: e.target.value })} /><input placeholder="URL PDF opcional" value={form.url_pdf} onChange={e => setForm({ ...form, url_pdf: e.target.value })} /><button>Generar</button></form></section>
      <section className="panel"><h3>Ventas sin factura</h3><Table columns={['Venta ID', 'Cliente', 'Total', 'Fecha']} rows={arr(data.ventasSinFactura).map(v => [v.id, v.cliente, money(v.total), v.fecha])} /></section>
      <section className="panel"><h3>Facturas</h3><Table columns={['ID', 'Venta', 'NIT', 'Razón social', 'Número', 'Estado', 'Fecha']} rows={arr(data.facturas).map(f => [f.id, f.venta_id, f.nit_cliente, f.razon_social, f.numero_factura, f.estado, f.fecha_emision])} /></section>
    </Page>
  );
}

function Operaciones() {
  const { data, error, reload } = useLoad(async () => ({ devoluciones: await getJSON('/api/operations/devoluciones-bajas'), transformaciones: await getJSON('/api/operations/transformaciones') }));
  const [dev, setDev] = useState({ producto_id: 1, almacen_id: 1, usuario_id: 1, tipo_registro: 'DEVOLUCION_CLIENTE', cantidad: 1, motivo: '' });
  const [trf, setTrf] = useState({ insumo_producto_id: 1, insumo_almacen_id: 1, insumo_cantidad: 1, resultado_producto_id: 2, resultado_almacen_id: 1, resultado_cantidad: 1, observacion: '' });
  const [msg, setMsg] = useState('');
  const saveDev = async () => { try { await postJSON('/api/operations/devoluciones-bajas', { ...dev, producto_id: num(dev.producto_id), almacen_id: num(dev.almacen_id), usuario_id: num(dev.usuario_id), cantidad: num(dev.cantidad) }); setMsg('Operación registrada'); reload(); } catch(err) { setMsg(err.message); } };
  const saveTrf = async () => { try { await postJSON('/api/operations/transformaciones', { usuario_id: 1, sucursal_id: 1, observacion: trf.observacion, insumos: [{ producto_id: num(trf.insumo_producto_id), almacen_id: num(trf.insumo_almacen_id), cantidad: num(trf.insumo_cantidad), costo_unitario: 1 }], resultados: [{ producto_id: num(trf.resultado_producto_id), almacen_id: num(trf.resultado_almacen_id), cantidad: num(trf.resultado_cantidad), costo_estimado: 1 }] }); setMsg('Transformación registrada'); reload(); } catch(err) { setMsg(err.message); } };

  return (
    <Page title="Operaciones" subtitle="Devoluciones, bajas, pérdidas, vencimientos y transformaciones">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <section className="panel"><h3>Devolución o baja</h3><div className="form-row"><input type="number" placeholder="Producto ID" value={dev.producto_id} onChange={e => setDev({ ...dev, producto_id: e.target.value })} /><input type="number" placeholder="Almacén ID" value={dev.almacen_id} onChange={e => setDev({ ...dev, almacen_id: e.target.value })} /><select value={dev.tipo_registro} onChange={e => setDev({ ...dev, tipo_registro: e.target.value })}><option>DEVOLUCION_CLIENTE</option><option>BAJA_VENCIMIENTO</option><option>BAJA_PERDIDA</option><option>BAJA_ROBO</option></select><input type="number" placeholder="Cantidad" value={dev.cantidad} onChange={e => setDev({ ...dev, cantidad: e.target.value })} /><input placeholder="Motivo" value={dev.motivo} onChange={e => setDev({ ...dev, motivo: e.target.value })} /><button onClick={saveDev}>Registrar</button></div></section>
      <section className="panel"><h3>Transformación rápida</h3><div className="form-row"><input type="number" placeholder="Insumo producto ID" value={trf.insumo_producto_id} onChange={e => setTrf({ ...trf, insumo_producto_id: e.target.value })} /><input type="number" placeholder="Cantidad insumo" value={trf.insumo_cantidad} onChange={e => setTrf({ ...trf, insumo_cantidad: e.target.value })} /><input type="number" placeholder="Resultado producto ID" value={trf.resultado_producto_id} onChange={e => setTrf({ ...trf, resultado_producto_id: e.target.value })} /><input type="number" placeholder="Cantidad resultado" value={trf.resultado_cantidad} onChange={e => setTrf({ ...trf, resultado_cantidad: e.target.value })} /><input placeholder="Observación" value={trf.observacion} onChange={e => setTrf({ ...trf, observacion: e.target.value })} /><button onClick={saveTrf}>Transformar</button></div></section>
      <section className="panel"><h3>Devoluciones y bajas</h3><Table columns={['ID', 'Tipo', 'Producto', 'Almacén', 'Cantidad', 'Motivo', 'Fecha']} rows={arr(data.devoluciones).map(d => [d.id, d.tipo_registro, d.producto, d.almacen, d.cantidad, d.motivo, d.fecha])} /></section>
      <section className="panel"><h3>Transformaciones</h3><Table columns={['ID', 'Código', 'Sucursal', 'Usuario', 'Estado', 'Fecha']} rows={arr(data.transformaciones).map(t => [t.id, t.codigo, t.sucursal, t.usuario, t.estado_transformacion, t.fecha])} /></section>
    </Page>
  );
}

function Usuarios() {
  const { data, error, reload } = useLoad(async () => ({ roles: await getJSON('/api/users/roles'), usuarios: await getJSON('/api/users/usuarios') }));
  const [form, setForm] = useState(emptyUsuario);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState('');
  const rolesOptions = useMemo(() => arr(data.roles).map(r => ({ value: r.id, label: r.nombre })), [data.roles]);
  const save = async (e) => { e.preventDefault(); try { const body = { ...form, rol_id: num(form.rol_id) }; if (editingId) await putJSON(`/api/users/usuarios/${editingId}`, body); else await postJSON('/api/users/usuarios', body); setMsg(editingId ? 'Usuario actualizado' : 'Usuario creado'); setEditingId(null); setForm(emptyUsuario); reload(); } catch(err) { setMsg(err.message); } };
  return (
    <Page title="Usuarios" subtitle="Usuarios, roles y acceso administrativo básico">
      <Alert type="error">{error}</Alert><Alert type="success">{msg}</Alert>
      <CrudPanel title="Usuario" form={form} setForm={setForm} editingId={editingId} setEditingId={setEditingId} onSubmit={save} onCancel={() => { setEditingId(null); setForm(emptyUsuario); }} fields={[{ name: 'rol_id', label: 'Rol', type: 'select', options: rolesOptions, required: true }, { name: 'nombre', label: 'Nombre', required: true }, { name: 'email', label: 'Correo', type: 'email', required: true }, { name: 'password', label: editingId ? 'Nueva contraseña opcional' : 'Contraseña', type: 'password' }, { name: 'telefono', label: 'Teléfono' }]} />
      <section className="panel"><h3>Usuarios registrados</h3><Table columns={['ID', 'Nombre', 'Correo', 'Rol', 'Teléfono', 'Acciones']} rows={arr(data.usuarios).map(u => [u.id, u.nombre, u.email, u.rol, u.telefono, <div className="actions"><button className="small" onClick={() => { setEditingId(u.id); setForm({ rol_id: u.rol_id || '', nombre: u.nombre || '', email: u.email || '', password: '', telefono: u.telefono || '' }); }}>Editar</button><button className="small danger" onClick={async () => { if(confirm('¿Eliminar usuario?')) { await deleteJSON(`/api/users/usuarios/${u.id}`); reload(); } }}>Eliminar</button></div>])} /></section>
      <section className="panel"><h3>Roles</h3><Table columns={['ID', 'Rol', 'Descripción']} rows={arr(data.roles).map(r => [r.id, r.nombre, r.descripcion])} /></section>
    </Page>
  );
}

export default App;
