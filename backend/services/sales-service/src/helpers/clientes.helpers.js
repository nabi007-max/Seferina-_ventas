const clientesTienePuntos = async (connection) => {
  const [rows] = await connection.query(`
    SELECT COUNT(*) AS total
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'clientes'
      AND COLUMN_NAME = 'puntos'
  `);

  return Number(rows[0]?.total || 0) > 0;
};

const obtenerExpresionPuntosCliente = (tieneColumnaPuntos, alias = '') => {
  if (!tieneColumnaPuntos) return '0';
  return `${alias ? `${alias}.` : ''}puntos`;
};

module.exports = {
  clientesTienePuntos,
  obtenerExpresionPuntosCliente
};
