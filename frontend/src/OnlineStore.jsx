import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getJSON, postJSON } from './api';
import { blobToBase64, createRollInvoicePdfBlob, getRollInvoicePdfFileName } from './invoicePdf';

const asArray = value => Array.isArray(value) ? value : [];
const asNumber = value => Number(value || 0);
const normalizeDocument = value => String(value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
const storeMoney = value => `Bs ${asNumber(value).toFixed(2)}`;

function StoreIcon({ name, size = 24 }) {
  const icons = {
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.5 3.5-7 8-7s7.2 2.5 8 7" /></>,
    cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="19" cy="20" r="1.5" /><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 8H7" /></>,
    arrow: <path d="m9 18 6-6-6-6" />,
    truck: <><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
    shield: <><path d="M12 3 4.5 6v5.5c0 4.7 3 7.8 7.5 9.5 4.5-1.7 7.8-4.8 7.8-9.5V6L12 3Z" /><path d="m9 12 2 2 4-5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    heart: <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z" />,
    minus: <path d="M5 12h14" />,
    plus: <path d="M12 5v14M5 12h14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m5 12 4 4L19 6" />,
    box: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4V7ZM12 11v10" /></>,
    bottle: <><path d="M10 3h4v4l2 3v10H8V10l2-3V3Z" /><path d="M10 6h4M8 13h8" /></>,
    sparkle: <><path d="m12 3 1.4 4.1L17.5 9l-4.1 1.4L12 14.5l-1.4-4.1L6.5 9l4.1-1.9L12 3Z" /><path d="m18.5 14 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></>,
    bread: <><path d="M5 19h14a2 2 0 0 0 2-2v-5c0-4-3.7-7-9-7s-9 3-9 7v5a2 2 0 0 0 2 2Z" /><path d="m9 8 1 3M14 7l1 3" /></>,
    back: <path d="m15 18-6-6 6-6" />
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name] || icons.box}
    </svg>
  );
}

const categoryIcon = name => {
  const value = String(name || '').toLowerCase();
  if (value.includes('bebida')) return 'bottle';
  if (value.includes('limpieza')) return 'sparkle';
  if (value.includes('pan')) return 'bread';
  return 'box';
};

const productTone = name => {
  const value = String(name || '').toLowerCase();
  if (value.includes('bebida')) return 'berry';
  if (value.includes('limpieza')) return 'blue';
  if (value.includes('pan')) return 'gold';
  return 'green';
};

function ProductVisual({ category }) {
  const icon = categoryIcon(category);
  return (
    <div className={`store-product-visual ${productTone(category)}`}>
      <span className="store-product-glow" />
      <StoreIcon name={icon} size={76} />
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  const hasStock = product.stock_available > 0;
  return (
    <article className="store-product-card">
      <button className="store-favorite" aria-label={`Agregar ${product.nombre} a favoritos`}>
        <StoreIcon name="heart" size={18} />
      </button>
      <ProductVisual category={product.categoria} />
      <div className="store-product-info">
        <span className="store-product-category">{product.categoria || 'Productos'}</span>
        <h3>{product.nombre}</h3>
        <p>{product.descripcion || `Presentación por ${String(product.unidad_medida || 'unidad').toLowerCase()}.`}</p>
        <small>{hasStock ? `${product.stock_available} disponibles` : 'Sin stock en esta sucursal'}</small>
        <div className="store-product-buy">
          <strong>{storeMoney(product.precio_venta)}</strong>
          <button onClick={() => onAdd(product)} disabled={!hasStock}>
            <StoreIcon name="cart" size={18} />
            Agregar
          </button>
        </div>
      </div>
    </article>
  );
}

export default function OnlineStore({ onOpenAdmin }) {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clientNit, setClientNit] = useState('');
  const [fulfillment, setFulfillment] = useState('DELIVERY');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('QR');
  const [checkoutError, setCheckoutError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const productsRef = useRef(null);

  const loadStore = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const [categorias, productos, stock, sucursales, almacenes, clientes, usuarios] = await Promise.all([
        getJSON('/api/catalog/categorias'),
        getJSON('/api/catalog/productos'),
        getJSON('/api/inventory/stock'),
        getJSON('/api/inventory/sucursales'),
        getJSON('/api/inventory/almacenes'),
        getJSON('/api/sales/clientes'),
        getJSON('/api/users/usuarios')
      ]);
      setData({ categorias, productos, stock, sucursales, almacenes, clientes, usuarios });
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStore();
  }, []);

  const categorias = asArray(data.categorias);
  const productos = asArray(data.productos);
  const stock = asArray(data.stock);
  const sucursales = asArray(data.sucursales);
  const almacenes = asArray(data.almacenes);
  const clientes = asArray(data.clientes);
  const usuarios = asArray(data.usuarios);
  const selectedClient = useMemo(() => {
    const target = normalizeDocument(clientNit);
    if (!target) return null;
    return clientes.find(client => normalizeDocument(client.nit_ci) === target) || null;
  }, [clientes, clientNit]);

  useEffect(() => {
    if (!selectedBranchId && sucursales[0]) {
      setSelectedBranchId(String(sucursales[0].id));
    }
  }, [sucursales, selectedBranchId]);

  useEffect(() => {
    setCart([]);
    setCheckoutError('');
  }, [selectedBranchId]);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = event => {
      if (event.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', close);
    };
  }, [cartOpen]);

  const selectedBranch = sucursales.find(branch => String(branch.id) === String(selectedBranchId));
  const branchWarehouseIds = useMemo(
    () => new Set(almacenes.filter(item => String(item.sucursal_id) === String(selectedBranchId)).map(item => String(item.id))),
    [almacenes, selectedBranchId]
  );

  const productInventory = productId => stock
    .filter(item => String(item.producto_id) === String(productId) && branchWarehouseIds.has(String(item.almacen_id)))
    .sort((a, b) => asNumber(b.cantidad) - asNumber(a.cantidad))[0];

  const storeProducts = useMemo(() => productos.map(product => {
    const inventory = productInventory(product.id);
    return {
      ...product,
      stock_available: asNumber(inventory?.cantidad),
      warehouse_id: inventory?.almacen_id || null
    };
  }), [productos, stock, branchWarehouseIds]);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return storeProducts.filter(product => {
      const matchesCategory = !selectedCategoryId || String(product.categoria_id) === String(selectedCategoryId);
      const matchesSearch = !term || `${product.nombre} ${product.descripcion || ''} ${product.categoria || ''} ${product.sku || ''}`.toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [storeProducts, selectedCategoryId, search]);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * asNumber(item.precio_venta), 0);
  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const addToCart = product => {
    if (!product.warehouse_id || product.stock_available <= 0) return;
    setCart(current => {
      const existing = current.find(item => String(item.id) === String(product.id));
      if (existing) {
        if (existing.quantity >= product.stock_available) return current;
        return current.map(item => String(item.id) === String(product.id) ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...current, { ...product, quantity: 1 }];
    });
    setSuccess('');
    setCartOpen(true);
  };

  const updateQuantity = (id, delta) => {
    setCart(current => current.flatMap(item => {
      if (String(item.id) !== String(id)) return [item];
      const next = item.quantity + delta;
      if (next <= 0) return [];
      if (next > item.stock_available) return [item];
      return [{ ...item, quantity: next }];
    }));
  };

  const chooseCategory = id => {
    setSelectedCategoryId(String(id || ''));
    setMobileMenuOpen(false);
    productsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submitOrder = async () => {
    if (!cart.length) return setCheckoutError('Agrega productos antes de finalizar el pedido.');
    if (!selectedBranchId) return setCheckoutError('Selecciona una sucursal.');
    if (!usuarios[0]?.id) return setCheckoutError('No existe un usuario habilitado para registrar la venta.');
    if (!clientNit.trim()) return setCheckoutError('Ingresa el NIT/CI del cliente para emitir y enviar la factura.');
    if (!selectedClient) return setCheckoutError('No existe un cliente registrado con ese NIT/CI.');
    if (!selectedClient?.correo) return setCheckoutError('El cliente seleccionado no tiene correo electrónico registrado.');
    if (fulfillment === 'DELIVERY' && !address.trim()) return setCheckoutError('Ingresa la dirección de entrega.');

    try {
      setSubmitting(true);
      setCheckoutError('');
      const reference = paymentMethod === 'EFECTIVO'
        ? null
        : `WEB-${Date.now().toString(36).toUpperCase()}`;
      const cashier = usuarios[0];
      const invoiceSnapshot = {
        items: cart.map(item => ({
          nombre: item.nombre,
          cantidad: item.quantity,
          precio_unitario: asNumber(item.precio_venta),
          descuento: 0
        })),
        subtotal,
        descuento: 0,
        total,
        cliente: selectedClient?.nombre || 'Consumidor final',
        nit: selectedClient?.nit_ci || '0',
        correo: selectedClient?.correo || '',
        sucursal: selectedBranch?.nombre || '',
        cajero: cashier?.nombre || '',
        metodoPago: paymentMethod,
        numeroOperacion: reference || '',
        efectivoRecibido: paymentMethod === 'EFECTIVO' ? total : 0,
        cambio: 0,
        fecha: new Date()
      };
      const result = await postJSON('/api/sales/ventas', {
        cliente_id: asNumber(selectedClient.id),
        cliente_nit_ci: clientNit,
        usuario_id: asNumber(cashier.id),
        sucursal_id: asNumber(selectedBranchId),
        condicion_pago: 'CONTADO',
        metodo_pago: paymentMethod,
        monto_pagado: 0,
        monto_recibido: total,
        numero_operacion: reference,
        descuento: 0,
        canal_venta: 'EN_LINEA',
        observacion: `Pedido tienda en línea. Modalidad: ${fulfillment}. ${address.trim() ? `Dirección: ${address.trim()}` : 'Retiro en tienda.'}`,
        detalles: cart.map(item => ({
          producto_id: item.id,
          almacen_id: asNumber(item.warehouse_id),
          cantidad: item.quantity,
          precio_unitario: asNumber(item.precio_venta),
          descuento: 0
        }))
      });

      let invoiceMessage = '';
      try {
        const invoice = await postJSON('/api/billing/facturas', {
          venta_id: result.venta_id,
          nit_cliente: selectedClient?.nit_ci || '0',
          razon_social: selectedClient?.nombre || 'Consumidor Final',
          url_pdf: null
        });

        invoiceSnapshot.codigo = result.codigo;
        invoiceSnapshot.ventaId = result.venta_id;
        invoiceSnapshot.numeroFactura = invoice.numero_factura;
        invoiceSnapshot.facturaId = invoice.factura_id;

        if (selectedClient?.correo) {
          const pdfBlob = createRollInvoicePdfBlob(invoiceSnapshot);
          const pdfBase64 = await blobToBase64(pdfBlob);
          const emailResult = await postJSON(`/api/billing/facturas/${invoice.factura_id}/enviar-correo`, {
            correo_cliente: selectedClient.correo,
            pdf_base64: pdfBase64,
            pdf_filename: getRollInvoicePdfFileName(invoiceSnapshot)
          });
          invoiceMessage = ` Factura ${invoice.numero_factura} enviada a ${emailResult.correo_cliente}.`;
        } else {
          invoiceMessage = ` Factura ${invoice.numero_factura} emitida. Selecciona un cliente con correo para envío automático.`;
        }
      } catch (invoiceError) {
        invoiceMessage = ` Pedido registrado, pero no se pudo emitir o enviar la factura: ${invoiceError.message}.`;
      }

      setCart([]);
      setCartOpen(false);
      setAddress('');
      const pointsMessage = result.puntos_sumados
        ? ' Se sumó 1 punto al cliente.'
        : ' No se sumaron puntos; verifique que la columna clientes.puntos exista y que sales-service esté reiniciado.';
      setSuccess(`Pedido ${result.codigo} registrado correctamente.${pointsMessage}${invoiceMessage}`);
      await loadStore();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setCheckoutError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="online-store">
      <div className="store-announcement">
        <div className="store-container">
          <span>Compra en línea fácil, rápido y seguro</span>
          <div>
            <span><StoreIcon name="truck" size={16} /> Entregas y retiro en tienda</span>
            <button onClick={onOpenAdmin}><StoreIcon name="back" size={15} /> Volver al sistema</button>
          </div>
        </div>
      </div>

      <header className="store-header">
        <div className="store-container store-header-main">
          <button className="store-mobile-menu" onClick={() => setMobileMenuOpen(open => !open)} aria-label="Abrir categorías">
            <StoreIcon name="menu" />
          </button>
          <button className="store-logo-button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Ir al inicio">
            <img src="/serafina-logo.png" alt="Serafina, la tienda de la abuela" />
          </button>
          <label className="store-location">
            <StoreIcon name="pin" size={23} />
            <span>
              <small>Estás comprando en</small>
              <select value={selectedBranchId} onChange={event => setSelectedBranchId(event.target.value)}>
                {sucursales.map(branch => <option key={branch.id} value={branch.id}>{branch.nombre}</option>)}
              </select>
            </span>
          </label>
          <label className="store-search">
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="¿Qué estás buscando?" />
            <StoreIcon name="search" size={21} />
          </label>
          <button className="store-account">
            <StoreIcon name="user" size={23} />
            <span><small>Bienvenido</small><strong>Mi cuenta</strong></span>
          </button>
          <button className="store-cart-button" onClick={() => setCartOpen(true)}>
            <span><StoreIcon name="cart" size={24} /><b>{totalItems}</b></span>
            <div><small>Mi carrito</small><strong>{storeMoney(total)}</strong></div>
          </button>
        </div>

        <nav className={`store-category-nav ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="store-container">
            <button className={!selectedCategoryId ? 'active' : ''} onClick={() => chooseCategory('')}>Todos los productos</button>
            {categorias.map(category => (
              <button key={category.id} className={String(selectedCategoryId) === String(category.id) ? 'active' : ''} onClick={() => chooseCategory(category.id)}>
                {category.nombre}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main>
        {success && (
          <div className="store-container">
            <div className="store-success"><StoreIcon name="check" size={20} /> {success}</div>
          </div>
        )}

        <section className="store-hero">
          <div className="store-container store-hero-content">
            <div>
              <span className="store-eyebrow">La tienda de la abuela, ahora en línea</span>
              <h1>Todo lo que necesitas, <em>sin salir de casa</em></h1>
              <p>Elige tus productos favoritos, compra con stock actualizado y recibe tu pedido desde {selectedBranch?.nombre || 'tu sucursal'}.</p>
              <button onClick={() => productsRef.current?.scrollIntoView({ behavior: 'smooth' })}>
                Comprar ahora <StoreIcon name="arrow" size={18} />
              </button>
            </div>
          </div>
        </section>

        <section className="store-benefits">
          <div className="store-container">
            <article><span><StoreIcon name="truck" /></span><div><strong>Entrega conveniente</strong><small>Recibe o recoge tu pedido</small></div></article>
            <article><span><StoreIcon name="shield" /></span><div><strong>Compra segura</strong><small>Pagos registrados y protegidos</small></div></article>
            <article><span><StoreIcon name="clock" /></span><div><strong>Stock actualizado</strong><small>Disponibilidad real por sucursal</small></div></article>
            <article><span><StoreIcon name="heart" /></span><div><strong>Calidad Serafina</strong><small>Productos elegidos para tu hogar</small></div></article>
          </div>
        </section>

        <section className="store-section store-categories">
          <div className="store-container">
            <div className="store-section-title">
              <div><span>Navega fácilmente</span><h2>Compra por categorías</h2></div>
              <button onClick={() => chooseCategory('')}>Ver todo <StoreIcon name="arrow" size={17} /></button>
            </div>
            <div className="store-category-grid">
              {categorias.map(category => (
                <button key={category.id} onClick={() => chooseCategory(category.id)}>
                  <span className={`store-category-icon ${productTone(category.nombre)}`}><StoreIcon name={categoryIcon(category.nombre)} size={36} /></span>
                  <strong>{category.nombre}</strong>
                  <small>{storeProducts.filter(product => String(product.categoria_id) === String(category.id)).length} productos</small>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="store-section store-products-section" ref={productsRef}>
          <div className="store-container">
            <div className="store-section-title">
              <div>
                <span>{selectedCategoryId ? 'Categoría seleccionada' : 'Selección de la abuela'}</span>
                <h2>{selectedCategoryId ? categorias.find(item => String(item.id) === String(selectedCategoryId))?.nombre : 'Productos destacados'}</h2>
              </div>
              <small>{visibleProducts.length} resultados en {selectedBranch?.nombre || 'la sucursal'}</small>
            </div>

            {loading && <div className="store-loading">Cargando productos y disponibilidad...</div>}
            {loadError && (
              <div className="store-error">
                <strong>No pudimos cargar la tienda.</strong>
                <span>{loadError}</span>
                <button onClick={loadStore}>Volver a intentar</button>
              </div>
            )}
            {!loading && !loadError && visibleProducts.length === 0 && (
              <div className="store-empty-search">
                <StoreIcon name="search" size={40} />
                <h3>No encontramos productos</h3>
                <p>Prueba con otro término o selecciona otra categoría.</p>
                <button onClick={() => { setSearch(''); setSelectedCategoryId(''); }}>Ver todos</button>
              </div>
            )}
            <div className="store-product-grid">
              {visibleProducts.map(product => <ProductCard key={product.id} product={product} onAdd={addToCart} />)}
            </div>
          </div>
        </section>

        <section className="store-promo">
          <div className="store-container">
            <div>
              <span>Compra inteligente</span>
              <h2>Tu despensa completa en pocos clics</h2>
              <p>Consulta precios, existencias y categorías usando los mismos datos del sistema OmniCommerce.</p>
            </div>
            <button onClick={() => productsRef.current?.scrollIntoView({ behavior: 'smooth' })}>Explorar productos</button>
          </div>
        </section>
      </main>

      <footer className="store-footer">
        <div className="store-container store-footer-grid">
          <div><img src="/serafina-logo.png" alt="Serafina" /><p>Productos para el hogar con la atención cercana de siempre.</p></div>
          <div><strong>Compra en línea</strong><button onClick={() => chooseCategory('')}>Todos los productos</button>{categorias.slice(0, 3).map(item => <button key={item.id} onClick={() => chooseCategory(item.id)}>{item.nombre}</button>)}</div>
          <div><strong>Servicio</strong><span>Entrega a domicilio</span><span>Retiro en sucursal</span><span>Compra segura</span></div>
          <div><strong>Sucursal activa</strong><span>{selectedBranch?.nombre || 'Selecciona una sucursal'}</span><span>{selectedBranch?.direccion || 'Dirección no registrada'}</span><span>{selectedBranch?.telefono || ''}</span></div>
        </div>
        <div className="store-footer-bottom"><div className="store-container">© 2026 Serafina · Tienda en línea integrada con OmniCommerce</div></div>
      </footer>

      {cartOpen && (
        <div className="store-cart-overlay" onMouseDown={event => event.target === event.currentTarget && setCartOpen(false)}>
          <aside className="store-cart-drawer" aria-label="Carrito de compras">
            <header>
              <div><span>Tu pedido</span><h2>Mi carrito ({totalItems})</h2></div>
              <button onClick={() => setCartOpen(false)} aria-label="Cerrar carrito"><StoreIcon name="close" /></button>
            </header>

            <div className="store-cart-lines">
              {!cart.length && (
                <div className="store-cart-empty">
                  <span><StoreIcon name="cart" size={42} /></span>
                  <h3>Tu carrito está vacío</h3>
                  <p>Agrega productos para comenzar tu pedido.</p>
                  <button onClick={() => setCartOpen(false)}>Seguir comprando</button>
                </div>
              )}
              {cart.map(item => (
                <article key={item.id}>
                  <div className={`store-cart-thumb ${productTone(item.categoria)}`}><StoreIcon name={categoryIcon(item.categoria)} size={29} /></div>
                  <div className="store-cart-line-info">
                    <strong>{item.nombre}</strong>
                    <small>{storeMoney(item.precio_venta)} · máx. {item.stock_available}</small>
                    <div>
                      <button onClick={() => updateQuantity(item.id, -1)}><StoreIcon name="minus" size={15} /></button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, 1)} disabled={item.quantity >= item.stock_available}><StoreIcon name="plus" size={15} /></button>
                    </div>
                  </div>
                  <b>{storeMoney(item.quantity * asNumber(item.precio_venta))}</b>
                </article>
              ))}
            </div>

            {!!cart.length && (
              <div className="store-checkout">
                <div className="store-fulfillment">
                  <button className={fulfillment === 'DELIVERY' ? 'active' : ''} onClick={() => setFulfillment('DELIVERY')}>A domicilio</button>
                  <button className={fulfillment === 'RETIRO' ? 'active' : ''} onClick={() => setFulfillment('RETIRO')}>Retiro en tienda</button>
                </div>
                {fulfillment === 'DELIVERY' && (
                  <label><span>Dirección de entrega</span><input value={address} onChange={event => setAddress(event.target.value)} placeholder="Zona, calle y número" /></label>
                )}
                <label>
                  <span>NIT / CI del cliente</span>
                  <input value={clientNit} onChange={event => setClientNit(event.target.value)} placeholder="Ingresa NIT/CI registrado" />
                  {clientNit && (
                    <small className={`store-client-summary ${selectedClient ? 'match' : 'missing'}`}>
                      {selectedClient
                        ? `${selectedClient.nombre} · Puntos: ${asNumber(selectedClient.puntos)} · Factura al correo: ${selectedClient.correo || 'sin correo registrado'}`
                        : 'No existe un cliente registrado con ese NIT/CI'}
                    </small>
                  )}
                </label>
                <div className="store-payment">
                  <span>Forma de pago</span>
                  <div>
                    {[['QR', 'QR'], ['TARJETA', 'Tarjeta'], ['EFECTIVO', 'Al recibir']].map(([value, label]) => (
                      <button key={value} className={paymentMethod === value ? 'active' : ''} onClick={() => setPaymentMethod(value)}>{label}</button>
                    ))}
                  </div>
                </div>
                <div className="store-order-total">
                  <p><span>Subtotal</span><strong>{storeMoney(subtotal)}</strong></p>
                  <p><span>{fulfillment === 'DELIVERY' ? 'Envío' : 'Retiro'}</span><strong>{deliveryFee ? storeMoney(deliveryFee) : 'Gratis'}</strong></p>
                  <p className="grand"><span>Total</span><strong>{storeMoney(total)}</strong></p>
                </div>
                {checkoutError && <div className="store-checkout-error">{checkoutError}</div>}
                <button className="store-place-order" onClick={submitOrder} disabled={submitting}>
                  {submitting ? 'Registrando pedido...' : `Finalizar compra · ${storeMoney(total)}`}
                </button>
                <small className="store-checkout-note"><StoreIcon name="shield" size={15} /> Pedido registrado de forma segura en OmniCommerce.</small>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
