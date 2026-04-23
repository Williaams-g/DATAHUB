-- ============================================================
-- DATAHUB — Setup de tablas en Supabase
-- Ejecutar en: Supabase Dashboard > SQL Editor > New Query
-- ============================================================

-- 1. Tabla de metadatos de datasets
CREATE TABLE IF NOT EXISTS datasets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sheet_name TEXT,
  row_count INTEGER DEFAULT 0,
  columns JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabla de datos (cada dataset almacena sus filas como JSONB)
CREATE TABLE IF NOT EXISTS dataset_data (
  dataset_id TEXT PRIMARY KEY REFERENCES datasets(id) ON DELETE CASCADE,
  rows JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 3. Tabla de configuraciones de gráficos
CREATE TABLE IF NOT EXISTS chart_configs (
  id SERIAL PRIMARY KEY,
  dataset_id TEXT REFERENCES datasets(id) ON DELETE CASCADE,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Políticas de acceso público (para que cualquiera pueda ver)
--    Si quieres restringir, cambia estas políticas después.

ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE chart_configs ENABLE ROW LEVEL SECURITY;

-- Acceso público de lectura y escritura (sin auth)
CREATE POLICY "public_all_datasets" ON datasets FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_all_dataset_data" ON dataset_data FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_all_chart_configs" ON chart_configs FOR ALL USING (true) WITH CHECK (true);

-- ============================================================
-- LISTO! Ahora puedes usar la app.
-- ============================================================
