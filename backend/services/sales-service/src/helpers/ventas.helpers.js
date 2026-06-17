const normalizarCanalVenta = (value) => {
  const canal = String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (['EN_LINEA', 'ONLINE', 'WEB', 'TIENDA_EN_LINEA', 'COMPRA_EN_LINEA'].includes(canal)) {
    return 'EN_LINEA';
  }

  return 'PUNTO_VENTA';
};

const obtenerNombreCanalVenta = (value) => (
  normalizarCanalVenta(value) === 'EN_LINEA' ? 'Compra en línea' : 'Punto de venta'
);

const ventasTieneCanalVenta = async (connection) => {
  const [rows] = await connection.query(`
    SELECT COUNT(*) AS total
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'ventas'
      AND COLUMN_NAME = 'canal_venta'
  `);

  return Number(rows[0]?.total || 0) > 0;
};

const obtenerExpresionCanalVenta = (tieneColumnaCanal, alias = 'v') => {
  const observacion = `LOWER(COALESCE(${alias}.observacion, ''))`;
  const fallback = `
    CASE
      WHEN ${observacion} LIKE '%tienda en l%nea%'
        OR ${observacion} LIKE '%online%'
        OR ${observacion} LIKE '%web%'
        OR ${observacion} LIKE '%pedido tienda%'
      THEN 'EN_LINEA'
      ELSE 'PUNTO_VENTA'
    END
  `;

  if (!tieneColumnaCanal) return fallback;

  return `
    CASE
      WHEN ${alias}.canal_venta = 'EN_LINEA' THEN 'EN_LINEA'
      WHEN ${alias}.canal_venta = 'PUNTO_VENTA' THEN 'PUNTO_VENTA'
      ELSE ${fallback}
    END
  `;
};

module.exports = {
  normalizarCanalVenta,
  obtenerNombreCanalVenta,
  ventasTieneCanalVenta,
  obtenerExpresionCanalVenta
};
