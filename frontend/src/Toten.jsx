import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getJSON } from './api';

const letters = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G',
  'H', 'I', 'J', 'K', 'L', 'M', 'N',
  'Ñ', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z'
];

const arr = value => Array.isArray(value) ? value : [];
const num = value => Number(value || 0);
const money = value => `Bs ${num(value).toFixed(2)}`;
const normalize = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

function TotenIcon({ name, size = 24 }) {
  const icons = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    backspace: <><path d="M21 6H9l-6 6 6 6h12V6Z" /><path d="m12 10 4 4M16 10l-4 4" /></>,
    clear: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></>,
    box: <><path d="m4 7 8-4 8 4-8 4-8-4Z" /><path d="m4 7 8 4 8-4v10l-8 4-8-4V7ZM12 11v10" /></>,
    tag: <><path d="M3 11V4h7l11 11-7 7L3 11Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
    stock: <><path d="M4 5h16v14H4z" /><path d="M8 5v14M16 5v14M4 10h16M4 15h16" /></>
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name] || icons.search}
    </svg>
  );
}

export default function Toten() {
  const [productos, setProductos] = useState([]);
  const [stock, setStock] = useState([]);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const kioskRef = useRef(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [productosData, stockData] = await Promise.all([
        getJSON('/api/catalog/productos'),
        getJSON('/api/inventory/stock')
      ]);
      setProductos(arr(productosData));
      setStock(arr(stockData));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    kioskRef.current?.focus();
  }, []);

  const stockByProduct = useMemo(() => {
    const values = new Map();
    stock.forEach(item => {
      const id = String(item.producto_id);
      values.set(id, num(values.get(id)) + num(item.cantidad));
    });
    return values;
  }, [stock]);

  const productsWithStock = useMemo(() => productos.map(product => ({
    ...product,
    cantidad_disponible: num(stockByProduct.get(String(product.id)))
  })), [productos, stockByProduct]);

  const results = useMemo(() => {
    const term = normalize(submittedQuery);
    if (!term) return [];
    return productsWithStock
      .filter(product => normalize(product.nombre).includes(term))
      .sort((a, b) => {
        const aName = normalize(a.nombre);
        const bName = normalize(b.nombre);
        const aStarts = aName.startsWith(term) ? 0 : 1;
        const bStarts = bName.startsWith(term) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return aName.localeCompare(bName);
      });
  }, [productsWithStock, submittedQuery]);

  const appendLetter = letter => {
    setQuery(current => `${current}${letter}`);
    setHasSearched(false);
  };

  const clearSearch = () => {
    setQuery('');
    setSubmittedQuery('');
    setHasSearched(false);
    kioskRef.current?.focus();
  };

  const deleteLast = () => {
    setQuery(current => current.slice(0, -1));
    setHasSearched(false);
    kioskRef.current?.focus();
  };

  const submitSearch = () => {
    const nextQuery = query.trim();
    setSubmittedQuery(nextQuery);
    setHasSearched(true);
    kioskRef.current?.focus();
  };

  const onKeyDown = event => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      deleteLast();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      submitSearch();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      clearSearch();
      return;
    }
    if (/^[a-zA-ZñÑ]$/.test(event.key)) {
      event.preventDefault();
      appendLetter(event.key.toUpperCase());
    }
  };

  return (
    <section className="toten-module" ref={kioskRef} tabIndex={0} onKeyDown={onKeyDown}>
      <header className="toten-hero">
        <div>
          <span>Toten de consulta</span>
          <h2>Busca productos por nombre</h2>
          <p>Usa el teclado alfabético para consultar descripción, cantidad disponible y precio de venta.</p>
        </div>
        <div className="toten-status">
          <strong>{productos.length}</strong>
          <span>productos cargados</span>
        </div>
      </header>

      <div className="toten-search-panel">
        <div className="toten-display">
          <span>Nombre del producto</span>
          <strong>{query || 'TOCA LAS LETRAS PARA BUSCAR'}</strong>
        </div>
        <div className="toten-actions">
          <button type="button" className="toten-action clear" onClick={clearSearch}>
            <TotenIcon name="clear" size={22} />
            Limpiar
          </button>
          <button type="button" className="toten-action delete" onClick={deleteLast} disabled={!query}>
            <TotenIcon name="backspace" size={22} />
            Borrar
          </button>
          <button type="button" className="toten-action search" onClick={submitSearch} disabled={!query.trim()}>
            <TotenIcon name="search" size={22} />
            Buscar
          </button>
        </div>
      </div>

      <div className="toten-keyboard" aria-label="Teclado alfabético">
        {letters.map(letter => (
          <button key={letter} type="button" onClick={() => appendLetter(letter)}>{letter}</button>
        ))}
      </div>

      <div className="toten-results">
        {loading && (
          <div className="toten-state">
            <TotenIcon name="stock" size={42} />
            <h3>Cargando productos...</h3>
            <p>Se está consultando el catálogo y el inventario.</p>
          </div>
        )}

        {error && (
          <div className="toten-state error">
            <TotenIcon name="clear" size={42} />
            <h3>No se pudo cargar el Toten</h3>
            <p>{error}</p>
            <button type="button" onClick={loadData}>Reintentar</button>
          </div>
        )}

        {!loading && !error && !hasSearched && (
          <div className="toten-state">
            <TotenIcon name="search" size={42} />
            <h3>Esperando búsqueda</h3>
            <p>Escribe el nombre con el teclado y presiona Buscar.</p>
          </div>
        )}

        {!loading && !error && hasSearched && !submittedQuery && (
          <div className="toten-state">
            <TotenIcon name="search" size={42} />
            <h3>Ingrese un nombre</h3>
            <p>La búsqueda debe contener al menos una letra.</p>
          </div>
        )}

        {!loading && !error && hasSearched && submittedQuery && results.length === 0 && (
          <div className="toten-state">
            <TotenIcon name="box" size={42} />
            <h3>Producto no encontrado</h3>
            <p>No hay productos cuyo nombre contenga "{submittedQuery}".</p>
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <>
            <div className="toten-results-heading">
              <span>Resultados para</span>
              <strong>{submittedQuery}</strong>
              <small>{results.length} coincidencia{results.length === 1 ? '' : 's'}</small>
            </div>
            <div className="toten-product-grid">
              {results.map(product => (
                <article key={product.id} className="toten-product-card">
                  <div className="toten-product-icon"><TotenIcon name="box" size={38} /></div>
                  <div className="toten-product-body">
                    <span>{product.categoria || 'Producto'}</span>
                    <h3>{product.nombre}</h3>
                    <p>{product.descripcion || 'Sin descripción registrada.'}</p>
                    <dl>
                      <div>
                        <dt>Cantidad</dt>
                        <dd>{product.cantidad_disponible.toFixed(2)} {product.unidad_medida || 'UNIDAD'}</dd>
                      </div>
                      <div>
                        <dt>Precio</dt>
                        <dd>{money(product.precio_venta)}</dd>
                      </div>
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
