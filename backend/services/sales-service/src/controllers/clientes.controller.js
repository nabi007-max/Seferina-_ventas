const pool = require('../config/db');
const { isWhatsAppConfigured, sendMessage } = require('../services/whatsapp.service');
const {
  clientesTienePuntos,
  obtenerExpresionPuntosCliente
} = require('../helpers/clientes.helpers');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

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

const renderWhatsAppMessage = (template, client) => {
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

const obtenerClientes = async (req, res) => {
  try {
    const tienePuntos = await clientesTienePuntos(pool);
    const puntosSql = obtenerExpresionPuntosCliente(tienePuntos);

    const [rows] = await pool.query(`
      SELECT id, nombre, nit_ci, direccion, telefono, correo, ${puntosSql} AS puntos, estado, creado_en, actualizado_en
      FROM clientes
      WHERE estado = 1
      ORDER BY id DESC
    `);

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al obtener clientes',
      error: error.message
    });
  }
};

const obtenerClientePorId = async (req, res) => {
  try {
    const { id } = req.params;
    const tienePuntos = await clientesTienePuntos(pool);
    const puntosSql = obtenerExpresionPuntosCliente(tienePuntos);

    const [rows] = await pool.query(`
      SELECT id, nombre, nit_ci, direccion, telefono, correo, ${puntosSql} AS puntos, estado, creado_en, actualizado_en
      FROM clientes
      WHERE id = ? AND estado = 1
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Cliente no encontrado' });
    }

    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al obtener cliente',
      error: error.message
    });
  }
};

const crearCliente = async (req, res) => {
  try {
    const { nombre, nit_ci, direccion, telefono, correo } = req.body;

    if (!nombre) {
      return res.status(400).json({
        mensaje: 'El nombre del cliente es obligatorio'
      });
    }

    const [result] = await pool.query(`
      INSERT INTO clientes (nombre, nit_ci, direccion, telefono, correo)
      VALUES (?, ?, ?, ?, ?)
    `, [
      nombre,
      nit_ci || null,
      direccion || null,
      telefono || null,
      correo || null
    ]);

    res.status(201).json({
      mensaje: 'Cliente creado correctamente',
      id: result.insertId
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al crear cliente',
      error: error.message
    });
  }
};

const actualizarCliente = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, nit_ci, direccion, telefono, correo } = req.body;

    if (!nombre) {
      return res.status(400).json({
        mensaje: 'El nombre del cliente es obligatorio'
      });
    }

    const [result] = await pool.query(`
      UPDATE clientes
      SET nombre = ?, nit_ci = ?, direccion = ?, telefono = ?, correo = ?
      WHERE id = ? AND estado = 1
    `, [
      nombre,
      nit_ci || null,
      direccion || null,
      telefono || null,
      correo || null,
      id
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Cliente no encontrado' });
    }

    res.json({ mensaje: 'Cliente actualizado correctamente' });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al actualizar cliente',
      error: error.message
    });
  }
};

const eliminarCliente = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(`
      UPDATE clientes
      SET estado = 0
      WHERE id = ?
    `, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Cliente no encontrado' });
    }

    res.json({ mensaje: 'Cliente eliminado correctamente' });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al eliminar cliente',
      error: error.message
    });
  }
};

const enviarWhatsAppMasivo = async (req, res) => {
  try {
    const { mensaje, cliente_ids } = req.body;
    const texto = String(mensaje || '').trim();

    if (!texto) {
      return res.status(400).json({
        mensaje: 'El mensaje de WhatsApp es obligatorio'
      });
    }

    const ids = Array.isArray(cliente_ids)
      ? [...new Set(cliente_ids.map(id => Number(id)).filter(id => Number.isInteger(id) && id > 0))]
      : [];
    const tienePuntos = await clientesTienePuntos(pool);
    const puntosSql = obtenerExpresionPuntosCliente(tienePuntos);

    const where = ids.length ? `AND id IN (${ids.map(() => '?').join(',')})` : '';
    const [clientes] = await pool.query(`
      SELECT id, nombre, nit_ci, direccion, telefono, correo, ${puntosSql} AS puntos, estado, creado_en, actualizado_en
      FROM clientes
      WHERE estado = 1 ${where}
      ORDER BY id DESC
    `, ids);

    const destinatarios = clientes
      .map(cliente => ({ ...cliente, whatsapp: normalizeWhatsAppPhone(cliente.telefono) }))
      .filter(cliente => cliente.whatsapp);

    const noIncluidos = clientes
      .filter(cliente => !normalizeWhatsAppPhone(cliente.telefono))
      .map(cliente => ({
        cliente_id: cliente.id,
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        motivo: 'Número de celular inválido o no registrado'
      }));

    if (!destinatarios.length) {
      return res.status(400).json({
        mensaje: 'No hay clientes seleccionados con número de WhatsApp válido',
        total_clientes: clientes.length,
        destinatarios_validos: 0,
        no_incluidos: noIncluidos
      });
    }

    if (!isWhatsAppConfigured()) {
      return res.status(503).json({
        mensaje: 'WhatsApp no configurado',
        error: 'Defina WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en backend/services/sales-service/.env',
        total_clientes: clientes.length,
        destinatarios_validos: destinatarios.length,
        no_incluidos: noIncluidos
      });
    }

    const delayMs = Math.max(Number(process.env.WHATSAPP_SEND_DELAY_MS || 300), 0);
    const resultados = [];

    for (const cliente of destinatarios) {
      const mensajePersonalizado = renderWhatsAppMessage(texto, cliente);
      try {
        const response = await sendMessage({
          to: cliente.whatsapp,
          text: mensajePersonalizado
        });

        resultados.push({
          cliente_id: cliente.id,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          whatsapp: cliente.whatsapp,
          estado: 'ENVIADO',
          message_id: response?.messages?.[0]?.id || null
        });
      } catch (error) {
        resultados.push({
          cliente_id: cliente.id,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          whatsapp: cliente.whatsapp,
          estado: 'ERROR',
          error: error.message
        });
      }

      if (delayMs > 0) await sleep(delayMs);
    }

    const enviados = resultados.filter(item => item.estado === 'ENVIADO').length;
    const errores = resultados.length - enviados;

    res.json({
      mensaje: errores
        ? 'Proceso de WhatsApp finalizado con errores'
        : 'Mensajes de WhatsApp enviados correctamente',
      total_clientes: clientes.length,
      destinatarios_validos: destinatarios.length,
      enviados,
      errores,
      no_incluidos: noIncluidos,
      resultados
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error al enviar mensajes de WhatsApp',
      error: error.message
    });
  }
};

module.exports = {
  obtenerClientes,
  obtenerClientePorId,
  crearCliente,
  actualizarCliente,
  eliminarCliente,
  enviarWhatsAppMasivo
};
