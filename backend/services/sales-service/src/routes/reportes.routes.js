const express = require('express');
const router = express.Router();

const {
  obtenerReporteVentas
} = require('../controllers/reportes.controller');

router.get('/ventas', obtenerReporteVentas);

module.exports = router;
