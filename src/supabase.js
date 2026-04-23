import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('⚠️ Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env')
}

export const supabase = createClient(supabaseUrl, supabaseKey)

// ─── Helpers de almacenamiento ───────────────────────────────────

export async function loadDatasets() {
  const { data, error } = await supabase
    .from('datasets')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) { console.error('Error cargando datasets:', error); return [] }
  return data.map(d => ({
    id: d.id,
    name: d.name,
    sheet: d.sheet_name,
    rows: d.row_count,
    columns: d.columns || [],
    created: d.created_at,
  }))
}

export async function saveDataset(meta, rows) {
  const { error: e1 } = await supabase.from('datasets').upsert({
    id: meta.id,
    name: meta.name,
    sheet_name: meta.sheet,
    row_count: meta.rows,
    columns: meta.columns,
    created_at: meta.created,
  })
  if (e1) { console.error('Error guardando metadata:', e1); return false }

  const { error: e2 } = await supabase.from('dataset_data').upsert({
    dataset_id: meta.id,
    rows: rows,
  })
  if (e2) { console.error('Error guardando datos:', e2); return false }
  return true
}

export async function loadDatasetData(datasetId) {
  const { data, error } = await supabase
    .from('dataset_data')
    .select('rows')
    .eq('dataset_id', datasetId)
    .single()
  if (error) { console.error('Error cargando datos:', error); return null }
  return data?.rows || null
}

export async function deleteDataset(datasetId) {
  // cascade borra dataset_data y chart_configs automáticamente
  const { error } = await supabase.from('datasets').delete().eq('id', datasetId)
  if (error) { console.error('Error eliminando dataset:', error); return false }
  return true
}

export async function loadCharts(datasetId) {
  const { data, error } = await supabase
    .from('chart_configs')
    .select('*')
    .eq('dataset_id', datasetId)
    .order('created_at')
  if (error) { console.error('Error cargando charts:', error); return [] }
  return data.map(d => d.config)
}

export async function saveCharts(datasetId, charts) {
  // Reemplaza todos los charts del dataset
  await supabase.from('chart_configs').delete().eq('dataset_id', datasetId)
  if (charts.length === 0) return true
  const rows = charts.map(config => ({ dataset_id: datasetId, config }))
  const { error } = await supabase.from('chart_configs').insert(rows)
  if (error) { console.error('Error guardando charts:', error); return false }
  return true
}
