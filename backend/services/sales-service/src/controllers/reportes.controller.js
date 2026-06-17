const pool = require('../config/db');
const {
  obtenerNombreCanalVenta,
  ventasTieneCanalVenta,
  obtenerExpresionCanalVenta
} = require('../helpers/ventas.helpers');

const fechaActualLocal = () => {
  const fecha = new Date();
  const yyyy = fecha.getFullYear();
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const validarFecha = (value, fieldName) => {
  const fecha = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const error = new Error(`${fieldName} debe tener formato YYYY-MM-DD`);
    error.statusCode = 400;
    throw error;
  }
  return fecha;
};

const obtenerFiltrosVentas = (query) => {
  const hoy = fechaActualLocal();
  const fecha = query.fecha ? validarFecha(query.fecha, 'fecha') : '';
  const desde = validarFecha(query.desde || fecha || hoy, 'desde');
  const hasta = validarFecha(query.hasta || fecha || desde, 'hasta');

  if (desde > hasta) {
    const error = new Error('desde no puede ser mayor que hasta');
    error.statusCode = 400;
    throw error;
  }

  const sucursalId = query.sucursal_id ? Number(query.sucursal_id) : null;
  if (query.sucursal_id && (!Number.isInteger(sucursalId) || sucursalId <= 0)) {
    const error = new Error('sucursal_id debe ser un entero positivo');
    error.statusCode = 400;
    throw error;
  }

  return { desde, hasta, sucursalId };
};

const obtenerWhereVentas = ({ desde, hasta, sucursalId }) => {
  const where = [
    'v.estado = 1',
    "v.estado_venta <> 'ANULADA'",
    'DATE(v.fecha) BETWEEN ? AND ?'
  ];
  const params = [desde, hasta];

  if (sucursalId) {
    where.push('v.sucursal_id = ?');
    params.push(sucursalId);
  }

  return {
    whereSql: where.join(' AND '),
    params
  };
};

const mapCanal = (row) => ({
  ...row,
  canal_nombre: obtenerNombreCanalVenta(row.canal_venta)
});

const obtenerReporteVentas = async (req, res) => {
  try {
    const filtros = obtenerFiltrosVentas(req.query);
    const { whereSql, params } = obtenerWhereVentas(filtros);
    const tieneColumnaCanal = await ventasTieneCanalVenta(pool);
    const canalVentaSql = obtenerExpresionCanalVenta(tieneColumnaCanal);

    const [resumenRows] = await pool.query(`
      SELECT
        COUNT(*) AS cantidad_ventas,
        COALESCE(SUM(v.subtotal), 0) AS subtotal_ventas,
        COALESCE(SUM(v.descuento), 0) AS descuento_ventas,
        COALESCE(SUM(v.total), 0) AS total_ventas,
        COALESCE(AVG(v.total), 0) AS ticket_promedio
      FROM ventas v
      INNER JOIN sucursales s ON v.sucursal_id = s.id
      WHERE ${whereSql}
    `, params);

    const [porDiaRows] = await pool.query(`
      SELECT
        DATE(v.fecha) AS fecha,
        COUNT(*) AS cantidad_ventas,
        COALESCE(SUM(v.total), 0) AS total_ventas,
        COALESCE(AVG(v.total), 0) AS ticket_promedio
      FROM ventas v
      INNER JOIN sucursales s ON v.sucursal_id = s.id
      WHERE ${whereSql}
      GROUP BY DATE(v.fecha)
      ORDER BY fecha ASC
    `, params);

    const [porSucursalRows] = await pool.query(`
      SELECT
        v.sucursal_id,
        s.nombre AS sucursal,
        COUNT(*) AS cantidad_ventas,
        COALESCE(SUM(v.total), 0) AS total_ventas,
        COALESCE(AVG(v.total), 0) AS ticket_promedio
      FROM ventas v
      INNER JOIN sucursales s ON v.sucursal_id = s.id
      WHERE ${whereSql}
      GROUP BY v.sucursal_id, s.nombre
      ORDER BY total_ventas DESC, sucursal ASC
    `, params);

    const [porCanalRows] = await pool.query(`
      SELECT
        ${canalVentaSql} AS canal_venta,
        COUNT(*) AS cantidad_ventas,
        COALESCE(SUM(v.total), 0) AS total_ventas,
        COALESCE(AVG(v.total), 0) AS ticket_promedio
      FROM ventas v
      INNER JOIN sucursales s ON v.sucursal_id = s.id
      WHERE ${whereSql}
      GROUP BY canal_venta
      ORDER BY total_ventas DESC, canal_venta ASC
    `, params);

    const [detalleRows] = await pool.query(`
      SELECT
        v.id,
        v.codigo,
        v.fecha,
        v.cliente_id,
        COALESCE(c.nombre, 'Sin cliente') AS cliente,
        v.usuario_id,
        u.nombre AS usuario,
        v.sucursal_id,
        s.nombre AS sucursal,
        v.condicion_pago,
        v.estado_pago,
        v.estado_venta,
        ${canalVentaSql} AS canal_venta,
        v.total
      FROM ventas v
      LEFT JOIN clientes c ON v.cliente_id = c.id
      INNER JOIN usuarios u ON v.usuario_id = u.id
      INNER JOIN sucursales s ON v.sucursal_id = s.id
      WHERE ${whereSql}
      ORDER BY v.fecha DESC, v.id DESC
      LIMIT 500
    `, params);

    res.json({
      filtros: {
        desde: filtros.desde,
        hasta: filtros.hasta,
        sucursal_id: filtros.sucursalId
      },
      resumen: resumenRows[0] || {
        cantidad_ventas: 0,
        subtotal_ventas: 0,
        descuento_ventas: 0,
        total_ventas: 0,
        ticket_promedio: 0
      },
      ventas_por_dia: porDiaRows,
      ventas_por_sucursal: porSucursalRows,
      ventas_por_canal: porCanalRows.map(mapCanal),
      ventas: detalleRows.map(mapCanal)
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      mensaje: 'Error al obtener reporte de ventas',
      error: error.message
    });
  }
};

module.exports = {
  obtenerReporteVentas
};
