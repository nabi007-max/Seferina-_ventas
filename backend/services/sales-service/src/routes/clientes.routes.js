const express = require('express');
const router = express.Router();

const {
  obtenerClientes,
  obtenerClientePorId,
  crearCliente,
  actualizarCliente,
  eliminarCliente,
  enviarWhatsAppMasivo
} = require('../controllers/clientes.controller');

router.get('/', obtenerClientes);
router.post('/whatsapp/masivo', enviarWhatsAppMasivo);
router.get('/:id', obtenerClientePorId);
router.post('/', crearCliente);
router.put('/:id', actualizarCliente);
router.delete('/:id', eliminarCliente);

module.exports = router;
