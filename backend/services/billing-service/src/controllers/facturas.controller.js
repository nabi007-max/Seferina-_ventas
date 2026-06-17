const pool = require('../config/db');
const { isEmailConfigured, sendMail } = require('../services/email.service');

const generarNumeroFactura = () => {
  const fecha = new Date();
  const yyyy = fecha.getFullYear();
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  const hh = String(fecha.getHours()).padStart(2, '0');
  const mi = String(fecha.getMinutes()).padStart(2, '0');
  const ss = String(fecha.getSeconds()).padStart(2, '0');
  const rand = Math.floor(Math.random() * 900 + 100);
  return `FAC-${yyyy}${mm}${dd}-${hh}${mi}${ss}-${rand}`;
};

const normalizarErrorCorreo = (error) => {
  const message = String(error?.message || error || '');
  if (/Application-specific password required|InvalidSecondFactor|534-5\.7\.9/i.test(message)) {
    return 'Gmail requiere una contraseña de aplicación. Active la verificación en dos pasos y use una App Password en SMTP_PASS.';
  }
  return message.replace(/"[^"]{20,}"/g, '"[dato SMTP oculto]"');
};

const obtenerFacturas = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        f.id,
        f.venta_id,
        v.codigo AS codigo_venta,
        COALESCE(c.nombre, 'Sin cliente') AS cliente,
        v.total AS total_venta,
        f.numero_factura,
        f.nit_cliente,
        f.razon_social,
        f.url_pdf,
        f.fecha_emision,
        f.estado
      FROM facturas f
      INNER JOIN ventas v ON f.venta_id = v.id
      LEFT JOIN clientes c ON v.cliente_id = c.id
      WHERE f.estado = 1
      ORDER BY f.fecha_emision DESC
    `);

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al obtener facturas',
      error: error.message
    });
  }
};

const obtenerFacturaPorId = async (req, res) => {
  try {
    const { id } = req.params;

    const [facturaRows] = await pool.query(`
      SELECT 
        f.id,
        f.venta_id,
        v.codigo AS codigo_venta,
        COALESCE(c.nombre, 'Sin cliente') AS cliente,
        v.total AS total_venta,
        f.numero_factura,
        f.nit_cliente,
        f.razon_social,
        f.url_pdf,
        f.fecha_emision,
        f.estado
      FROM facturas f
      INNER JOIN ventas v ON f.venta_id = v.id
      LEFT JOIN clientes c ON v.cliente_id = c.id
      WHERE f.id = ? AND f.estado = 1
    `, [id]);

    if (facturaRows.length === 0) {
      return res.status(404).json({
        mensaje: 'Factura no encontrada'
      });
    }

    const [detalles] = await pool.query(`
      SELECT
        dv.id,
        p.sku,
        p.nombre AS producto,
        dv.cantidad,
        dv.precio_unitario,
        dv.descuento,
        dv.subtotal
      FROM detalles_venta dv
      INNER JOIN productos p ON dv.producto_id = p.id
      WHERE dv.venta_id = ? AND dv.estado = 1
    `, [facturaRows[0].venta_id]);

    res.json({
      ...facturaRows[0],
      detalles
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al obtener factura',
      error: error.message
    });
  }
};

const obtenerVentasSinFactura = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        v.id,
        v.codigo,
        COALESCE(c.nombre, 'Sin cliente') AS cliente,
        c.nit_ci,
        v.total,
        v.fecha,
        v.estado_pago
      FROM ventas v
      LEFT JOIN clientes c ON v.cliente_id = c.id
      LEFT JOIN facturas f ON f.venta_id = v.id AND f.estado = 1
      WHERE v.estado = 1
        AND v.estado_venta = 'COMPLETADA'
        AND f.id IS NULL
      ORDER BY v.fecha DESC
    `);

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al obtener ventas sin factura',
      error: error.message
    });
  }
};

const crearFactura = async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const {
      venta_id,
      numero_factura,
      nit_cliente,
      razon_social,
      url_pdf
    } = req.body;

    if (!venta_id) {
      return res.status(400).json({
        mensaje: 'venta_id es obligatorio'
      });
    }

    await connection.beginTransaction();

    const [ventaRows] = await connection.query(`
      SELECT 
        v.id,
        v.codigo,
        v.cliente_id,
        v.total,
        COALESCE(c.nombre, 'Sin cliente') AS cliente,
        c.nit_ci
      FROM ventas v
      LEFT JOIN clientes c ON v.cliente_id = c.id
      WHERE v.id = ? AND v.estado = 1 AND v.estado_venta = 'COMPLETADA'
      FOR UPDATE
    `, [venta_id]);

    if (ventaRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        mensaje: 'Venta no encontrada o no está completada'
      });
    }

    const [facturaExistente] = await connection.query(`
      SELECT id
      FROM facturas
      WHERE venta_id = ? AND estado = 1
    `, [venta_id]);

    if (facturaExistente.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        mensaje: 'La venta ya tiene una factura registrada'
      });
    }

    const venta = ventaRows[0];
    const numeroFinal = numero_factura || generarNumeroFactura();

    const [result] = await connection.query(`
      INSERT INTO facturas (
        venta_id,
        numero_factura,
        nit_cliente,
        razon_social,
        url_pdf
      )
      VALUES (?, ?, ?, ?, ?)
    `, [
      venta_id,
      numeroFinal,
      nit_cliente || venta.nit_ci || '0',
      razon_social || venta.cliente || 'Consumidor Final',
      url_pdf || null
    ]);

    await connection.commit();

    res.status(201).json({
      mensaje: 'Factura creada correctamente',
      factura_id: result.insertId,
      venta_id,
      numero_factura: numeroFinal
    });
  } catch (error) {
    await connection.rollback();

    res.status(500).json({
      mensaje: 'Error al crear factura',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

const anularFactura = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(`
      UPDATE facturas
      SET estado = 0
      WHERE id = ?
    `, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        mensaje: 'Factura no encontrada'
      });
    }

    res.json({
      mensaje: 'Factura anulada correctamente'
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al anular factura',
      error: error.message
    });
  }
};

const enviarFacturaPorCorreo = async (req, res) => {
  try {
    const { id } = req.params;
    const { correo_cliente, pdf_base64, pdf_filename } = req.body;

    const [facturaRows] = await pool.query(`
      SELECT
        f.id,
        f.venta_id,
        f.numero_factura,
        f.nit_cliente,
        f.razon_social,
        f.fecha_emision,
        v.codigo AS codigo_venta,
        v.total AS total_venta,
        COALESCE(c.nombre, f.razon_social, 'Consumidor Final') AS cliente,
        c.correo AS correo_cliente
      FROM facturas f
      INNER JOIN ventas v ON f.venta_id = v.id
      LEFT JOIN clientes c ON v.cliente_id = c.id
      WHERE f.id = ? AND f.estado = 1
    `, [id]);

    if (facturaRows.length === 0) {
      return res.status(404).json({ mensaje: 'Factura no encontrada' });
    }

    const factura = facturaRows[0];
    const destino = String(correo_cliente || '').trim();

    if (!destino) {
      return res.status(400).json({
        mensaje: 'Debe ingresar un correo electrónico en la plantilla de cobro',
        correo_enviado: false
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) {
      return res.status(400).json({
        mensaje: 'Correo electrónico del cliente inválido',
        correo_enviado: false
      });
    }

    if (!pdf_base64) {
      return res.status(400).json({
        mensaje: 'Debe enviar el PDF de la factura en base64',
        correo_enviado: false
      });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        mensaje: 'SMTP no configurado para enviar correos',
        correo_enviado: false
      });
    }

    await sendMail({
      to: destino,
      subject: `Factura ${factura.numero_factura} - Serafina`,
      text: [
        `Estimado/a ${factura.cliente},`,
        '',
        `Adjuntamos su factura ${factura.numero_factura} correspondiente a la venta ${factura.codigo_venta}.`,
        `Total: Bs ${Number(factura.total_venta || 0).toFixed(2)}`,
        '',
        'Gracias por comprar en Serafina, la tienda de la abuela.'
      ].join('\n'),
      html: `
        <p>Estimado/a <strong>${factura.cliente}</strong>,</p>
        <p>Adjuntamos su factura <strong>${factura.numero_factura}</strong> correspondiente a la venta <strong>${factura.codigo_venta}</strong>.</p>
        <p>Total: <strong>Bs ${Number(factura.total_venta || 0).toFixed(2)}</strong></p>
        <p>Gracias por comprar en <strong>Serafina, la tienda de la abuela</strong>.</p>
      `,
      attachments: [{
        filename: pdf_filename || `factura-${factura.numero_factura}.pdf`,
        contentType: 'application/pdf',
        contentBase64: pdf_base64
      }]
    });

    res.json({
      mensaje: 'Factura enviada por correo correctamente',
      correo_enviado: true,
      correo_cliente: destino,
      factura_id: factura.id,
      numero_factura: factura.numero_factura
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al enviar factura por correo',
      correo_enviado: false,
      error: normalizarErrorCorreo(error)
    });
  }
};

module.exports = {
  obtenerFacturas,
  obtenerFacturaPorId,
  obtenerVentasSinFactura,
  crearFactura,
  anularFactura,
  enviarFacturaPorCorreo
};
