-- Actualizacion para bases ya importadas antes de reportes y puntos de clientes.
-- Ejecutar una sola vez en db_omnicommerce si ventas no tiene canal_venta o clientes no tiene puntos.

USE db_omnicommerce;

SET @puntos_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'clientes'
    AND COLUMN_NAME = 'puntos'
);

SET @add_puntos_column_sql = IF(
  @puntos_column_exists = 0,
  'ALTER TABLE clientes ADD COLUMN puntos INT NOT NULL DEFAULT 0 AFTER correo',
  'SELECT ''La columna clientes.puntos ya existe'' AS mensaje'
);

PREPARE add_puntos_column_stmt FROM @add_puntos_column_sql;
EXECUTE add_puntos_column_stmt;
DEALLOCATE PREPARE add_puntos_column_stmt;

SET @canal_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND COLUMN_NAME = 'canal_venta'
);

SET @add_canal_column_sql = IF(
  @canal_column_exists = 0,
  'ALTER TABLE ventas ADD COLUMN canal_venta ENUM(''PUNTO_VENTA'', ''EN_LINEA'') NOT NULL DEFAULT ''PUNTO_VENTA'' AFTER sucursal_id',
  'SELECT ''La columna ventas.canal_venta ya existe'' AS mensaje'
);

PREPARE add_canal_column_stmt FROM @add_canal_column_sql;
EXECUTE add_canal_column_stmt;
DEALLOCATE PREPARE add_canal_column_stmt;

SET @canal_index_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND INDEX_NAME = 'idx_ventas_canal_venta'
);

SET @add_canal_index_sql = IF(
  @canal_index_exists = 0,
  'CREATE INDEX idx_ventas_canal_venta ON ventas(canal_venta)',
  'SELECT ''El indice idx_ventas_canal_venta ya existe'' AS mensaje'
);

PREPARE add_canal_index_stmt FROM @add_canal_index_sql;
EXECUTE add_canal_index_stmt;
DEALLOCATE PREPARE add_canal_index_stmt;

UPDATE ventas
SET canal_venta = 'EN_LINEA'
WHERE LOWER(COALESCE(observacion, '')) LIKE '%tienda en l%nea%'
   OR LOWER(COALESCE(observacion, '')) LIKE '%online%'
   OR LOWER(COALESCE(observacion, '')) LIKE '%web%'
   OR LOWER(COALESCE(observacion, '')) LIKE '%pedido tienda%';
