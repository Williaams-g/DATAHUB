import { useState, useEffect, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, AreaChart, Area
} from "recharts";
import _ from "lodash";
import {
  loadDatasets, saveDataset, loadDatasetData, deleteDataset as deleteDatasetDB,
  loadCharts, saveCharts
} from "./supabase";

// ─── Constants ───────────────────────────────────────────────────
const COLORS = ["#0ea5e9","#f59e0b","#10b981","#ef4444","#8b5cf6","#ec4899","#06b6d4","#f97316"];
const CHART_TYPES = [
  { id: "bar", label: "Barras" },
  { id: "line", label: "Líneas" },
  { id: "area", label: "Área" },
  { id: "pie", label: "Torta" },
  { id: "scatter", label: "Dispersión" },
];

const S = {
  bg: "#0c1117", surface: "#151d28", surfaceAlt: "#1a2433",
  border: "#253040", borderLight: "#2d3d50",
  text: "#e2e8f0", textMuted: "#8899aa", textDim: "#5a6a7a",
  accent: "#0ea5e9", accentDark: "#0284c7",
  success: "#10b981", warning: "#f59e0b", danger: "#ef4444", purple: "#8b5cf6",
};

// ─── Utilities ───────────────────────────────────────────────────
const detectColumnTypes = (rows, columns) => {
  const types = {};
  columns.forEach((col) => {
    const sample = rows.slice(0, 50).map((r) => r[col]).filter((v) => v != null && v !== "");
    const numCount = sample.filter((v) => !isNaN(Number(v))).length;
    types[col] = numCount > sample.length * 0.7 ? "number" : "text";
  });
  return types;
};

const formatNumber = (n) => {
  if (n == null || isNaN(n)) return "—";
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return Number.isInteger(n) ? n.toString() : n.toFixed(2);
};

const useIsMobile = () => {
  const [mobile, setMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const h = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  return mobile;
};

// ─── Icon Component ──────────────────────────────────────────────
function Icon({ name, size = 18 }) {
  const icons = {
    upload: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
    table: <><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18" /></>,
    chart: <><path d="M18 20V10M12 20V4M6 20v-6" /></>,
    db: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></>,
    x: <path d="M18 6 6 18M6 6l12 12" />,
    plus: <path d="M12 5v14M5 12h14" />,
    trash: <><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
    filter: <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />,
    menu: <><path d="M3 12h18M3 6h18M3 18h18" /></>,
    back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

// ─── Button ──────────────────────────────────────────────────────
function Btn({ children, onClick, variant = "default", size = "md", icon, style, disabled }) {
  const base = {
    display: "inline-flex", alignItems: "center", gap: 6, border: "none",
    cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit", fontWeight: 600,
    borderRadius: 8, transition: "all .15s", opacity: disabled ? 0.5 : 1,
    padding: size === "sm" ? "6px 12px" : size === "lg" ? "12px 24px" : "8px 16px",
    fontSize: size === "sm" ? 12 : size === "lg" ? 15 : 13,
  };
  const variants = {
    default: { background: S.surfaceAlt, color: S.text, border: `1px solid ${S.border}` },
    primary: { background: S.accent, color: "#fff" },
    danger: { background: "transparent", color: S.danger, border: `1px solid ${S.danger}40` },
    ghost: { background: "transparent", color: S.textMuted },
  };
  return (
    <button onClick={onClick} disabled={disabled} style={{ ...base, ...variants[variant], ...style }}>
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
      {children}
    </button>
  );
}

// ─── Loading ─────────────────────────────────────────────────────
function LoadingDots({ text }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center", justifyContent: "center", padding: 40 }}>
      <div style={{ display: "flex", gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{
            width: 8, height: 8, borderRadius: "50%", background: S.accent,
            animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
      {text && <span style={{ fontSize: 12, color: S.textDim }}>{text}</span>}
    </div>
  );
}

// ─── KPI Card ────────────────────────────────────────────────────
function KPICard({ label, value, sub, color = S.accent, isMobile }) {
  return (
    <div style={{
      background: S.surface, border: `1px solid ${S.border}`, borderRadius: 12,
      padding: isMobile ? "14px 16px" : "20px 24px",
      flex: isMobile ? "1 1 calc(50% - 8px)" : "1 1 200px",
      minWidth: isMobile ? 140 : 180,
      borderTop: `3px solid ${color}`,
    }}>
      <div style={{
        fontSize: isMobile ? 10 : 12, color: S.textMuted, fontWeight: 600,
        textTransform: "uppercase", letterSpacing: 1, marginBottom: 6,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>{label}</div>
      <div style={{
        fontSize: isMobile ? 22 : 28, fontWeight: 800, color: S.text,
        fontFamily: "'JetBrains Mono', monospace",
      }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: S.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ─── Chart Widget ────────────────────────────────────────────────
function ChartWidget({ config, data, colTypes, onRemove, isMobile }) {
  const { type, xCol, yCol, title } = config;

  const chartData = useMemo(() => {
    if (!data || !xCol) return [];
    if (type === "pie") {
      const grouped = _.countBy(data, xCol);
      return Object.entries(grouped).slice(0, 12).map(([name, value]) => ({ name, value }));
    }
    if (type === "scatter") {
      return data.slice(0, 500).map((r) => ({ x: Number(r[xCol]) || 0, y: Number(r[yCol]) || 0 }));
    }
    const grouped = _.groupBy(data, xCol);
    return Object.entries(grouped).slice(0, 30).map(([key, rows]) => ({
      name: key.length > 15 ? key.slice(0, 13) + "…" : key,
      value: yCol ? _.sumBy(rows, (r) => Number(r[yCol]) || 0) : rows.length,
    }));
  }, [data, xCol, yCol, type]);

  const ttStyle = { background: S.surfaceAlt, border: `1px solid ${S.border}`, borderRadius: 8, fontSize: 12 };
  const tickStyle = { fontSize: 10, fill: S.textMuted };
  const h = isMobile ? 220 : 280;

  const renderChart = () => {
    const common = { data: chartData, margin: { top: 10, right: 10, left: 0, bottom: 5 } };
    switch (type) {
      case "bar": return (
        <ResponsiveContainer width="100%" height={h}>
          <BarChart {...common}>
            <CartesianGrid strokeDasharray="3 3" stroke={S.border} />
            <XAxis dataKey="name" tick={tickStyle} angle={-35} textAnchor="end" height={60} />
            <YAxis tick={tickStyle} width={45} />
            <Tooltip contentStyle={ttStyle} />
            <Bar dataKey="value" fill={S.accent} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      );
      case "line": return (
        <ResponsiveContainer width="100%" height={h}>
          <LineChart {...common}>
            <CartesianGrid strokeDasharray="3 3" stroke={S.border} />
            <XAxis dataKey="name" tick={tickStyle} angle={-35} textAnchor="end" height={60} />
            <YAxis tick={tickStyle} width={45} />
            <Tooltip contentStyle={ttStyle} />
            <Line type="monotone" dataKey="value" stroke={S.accent} strokeWidth={2} dot={{ r: 3, fill: S.accent }} />
          </LineChart>
        </ResponsiveContainer>
      );
      case "area": return (
        <ResponsiveContainer width="100%" height={h}>
          <AreaChart {...common}>
            <CartesianGrid strokeDasharray="3 3" stroke={S.border} />
            <XAxis dataKey="name" tick={tickStyle} angle={-35} textAnchor="end" height={60} />
            <YAxis tick={tickStyle} width={45} />
            <Tooltip contentStyle={ttStyle} />
            <Area type="monotone" dataKey="value" stroke={S.accent} fill={`${S.accent}30`} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      );
      case "pie": return (
        <ResponsiveContainer width="100%" height={h}>
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" outerRadius={isMobile ? 70 : 100} dataKey="value"
              label={isMobile ? false : ({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
              labelLine={!isMobile} fontSize={11}>
              {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={ttStyle} />
          </PieChart>
        </ResponsiveContainer>
      );
      case "scatter": return (
        <ResponsiveContainer width="100%" height={h}>
          <ScatterChart {...common}>
            <CartesianGrid strokeDasharray="3 3" stroke={S.border} />
            <XAxis dataKey="x" name={xCol} tick={tickStyle} />
            <YAxis dataKey="y" name={yCol} tick={tickStyle} width={45} />
            <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={ttStyle} />
            <Scatter data={chartData} fill={S.accent} />
          </ScatterChart>
        </ResponsiveContainer>
      );
      default: return null;
    }
  };

  return (
    <div style={{
      background: S.surface, border: `1px solid ${S.border}`, borderRadius: 12,
      padding: isMobile ? 14 : 20,
      flex: isMobile ? "1 1 100%" : "1 1 420px",
      minWidth: isMobile ? "100%" : 360,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: S.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
          {title || `${type} — ${xCol}`}
        </div>
        <Btn icon="trash" variant="ghost" size="sm" onClick={onRemove} />
      </div>
      {chartData.length > 0 ? renderChart() : (
        <div style={{ color: S.textDim, textAlign: "center", padding: 40 }}>Sin datos</div>
      )}
    </div>
  );
}

// ─── Add Chart Modal ─────────────────────────────────────────────
function AddChartModal({ columns, colTypes, onAdd, onClose, isMobile }) {
  const [type, setType] = useState("bar");
  const [xCol, setXCol] = useState(columns[0] || "");
  const [yCol, setYCol] = useState("");
  const [title, setTitle] = useState("");
  const numCols = columns.filter((c) => colTypes[c] === "number");
  const textCols = columns.filter((c) => colTypes[c] === "text");

  useEffect(() => {
    if (type === "pie") setXCol(textCols[0] || columns[0] || "");
    else if (type === "scatter") { setXCol(numCols[0] || ""); setYCol(numCols[1] || numCols[0] || ""); }
    else { setXCol(textCols[0] || columns[0] || ""); setYCol(numCols[0] || ""); }
  }, [type]);

  const inputStyle = {
    width: "100%", padding: "10px 12px", background: S.bg, border: `1px solid ${S.border}`,
    borderRadius: 8, color: S.text, fontSize: 14, fontFamily: "inherit", boxSizing: "border-box",
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000,
      display: "flex", alignItems: isMobile ? "flex-end" : "center", justifyContent: "center",
    }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: S.surface, border: `1px solid ${S.border}`,
        borderRadius: isMobile ? "16px 16px 0 0" : 16,
        padding: 24, width: isMobile ? "100%" : 420, maxWidth: "100vw",
        maxHeight: "85vh", overflowY: "auto",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 style={{ margin: 0, color: S.text, fontSize: 18 }}>Agregar gráfico</h3>
          <Btn icon="x" variant="ghost" size="sm" onClick={onClose} />
        </div>

        <label style={{ display: "block", marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: S.textMuted, fontWeight: 600, display: "block", marginBottom: 6 }}>Título</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej: Ventas por región" style={inputStyle} />
        </label>

        <div style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: S.textMuted, fontWeight: 600, display: "block", marginBottom: 6 }}>Tipo de gráfico</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {CHART_TYPES.map((ct) => (
              <button key={ct.id} onClick={() => setType(ct.id)} style={{
                padding: "8px 16px", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
                border: type === ct.id ? `2px solid ${S.accent}` : `1px solid ${S.border}`,
                background: type === ct.id ? `${S.accent}20` : S.bg,
                color: type === ct.id ? S.accent : S.textMuted, fontFamily: "inherit",
              }}>{ct.label}</button>
            ))}
          </div>
        </div>

        <label style={{ display: "block", marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: S.textMuted, fontWeight: 600, display: "block", marginBottom: 6 }}>
            {type === "scatter" ? "Eje X (numérico)" : "Categoría (Eje X)"}
          </span>
          <select value={xCol} onChange={(e) => setXCol(e.target.value)} style={inputStyle}>
            {(type === "scatter" ? numCols : columns).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        {type !== "pie" && (
          <label style={{ display: "block", marginBottom: 20 }}>
            <span style={{ fontSize: 12, color: S.textMuted, fontWeight: 600, display: "block", marginBottom: 6 }}>
              {type === "scatter" ? "Eje Y (numérico)" : "Valor (Eje Y)"}
            </span>
            <select value={yCol} onChange={(e) => setYCol(e.target.value)} style={inputStyle}>
              <option value="">{type === "scatter" ? "— Seleccionar —" : "Conteo (sin valor)"}</option>
              {numCols.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" icon="plus"
            onClick={() => { onAdd({ type, xCol, yCol, title: title || `${type} — ${xCol}` }); onClose(); }}>
            Agregar
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ─── Data Table ──────────────────────────────────────────────────
function DataTable({ data, columns, colTypes, isMobile }) {
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const sorted = useMemo(() => {
    if (!sortCol) return data;
    return _.orderBy(data, [(r) => {
      const v = r[sortCol];
      return colTypes[sortCol] === "number" ? Number(v) || 0 : String(v || "").toLowerCase();
    }], [sortDir]);
  }, [data, sortCol, sortDir, colTypes]);

  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(data.length / pageSize);

  return (
    <div>
      <div style={{ overflowX: "auto", borderRadius: 12, border: `1px solid ${S.border}`, WebkitOverflowScrolling: "touch" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: isMobile ? 12 : 13, minWidth: columns.length * 120 }}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col} onClick={() => {
                  if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
                  else { setSortCol(col); setSortDir("asc"); }
                }} style={{
                  padding: isMobile ? "8px 10px" : "10px 14px", textAlign: "left", background: S.surfaceAlt,
                  color: S.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase",
                  letterSpacing: 0.5, cursor: "pointer", whiteSpace: "nowrap",
                  borderBottom: `2px solid ${S.border}`, userSelect: "none", position: "sticky", top: 0,
                }}>
                  {col} {sortCol === col ? (sortDir === "asc" ? "↑" : "↓") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map((row, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? S.surface : S.bg }}>
                {columns.map((col) => (
                  <td key={col} style={{
                    padding: isMobile ? "6px 10px" : "8px 14px",
                    borderBottom: `1px solid ${S.border}`, color: S.text,
                    whiteSpace: "nowrap", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis",
                    fontFamily: colTypes[col] === "number" ? "'JetBrains Mono', monospace" : "inherit",
                    textAlign: colTypes[col] === "number" ? "right" : "left",
                  }}>
                    {row[col] != null ? String(row[col]) : ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, padding: "0 4px" }}>
          <span style={{ fontSize: 12, color: S.textMuted }}>
            {data.length.toLocaleString()} filas — Pág {page + 1}/{totalPages}
          </span>
          <div style={{ display: "flex", gap: 4 }}>
            <Btn size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>← Ant</Btn>
            <Btn size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Sig →</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────
export default function App() {
  const isMobile = useIsMobile();
  const [datasets, setDatasets] = useState([]);
  const [activeDS, setActiveDS] = useState(null);
  const [view, setView] = useState("upload");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [charts, setCharts] = useState([]);
  const [showAddChart, setShowAddChart] = useState(false);
  const [filters, setFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  const [dsData, setDsData] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [savingCharts, setSavingCharts] = useState(false);

  // Load datasets on mount
  useEffect(() => {
    (async () => {
      const list = await loadDatasets();
      setDatasets(list);
      if (list.length > 0) { setActiveDS(list[0].id); setView("dashboard"); }
      setLoading(false);
    })();
  }, []);

  // Load data + charts when activeDS changes
  useEffect(() => {
    if (!activeDS) { setDsData(null); setCharts([]); return; }
    (async () => {
      setLoadingData(true);
      const [data, savedCharts] = await Promise.all([
        loadDatasetData(activeDS),
        loadCharts(activeDS),
      ]);
      setDsData(data);
      setCharts(savedCharts || []);
      setFilters({});
      setLoadingData(false);
    })();
  }, [activeDS]);

  // Save charts to Supabase (debounced)
  const saveChartsDebounced = useCallback(
    _.debounce(async (dsId, ch) => {
      setSavingCharts(true);
      await saveCharts(dsId, ch);
      setSavingCharts(false);
    }, 1500),
    []
  );

  useEffect(() => {
    if (activeDS && !loadingData) saveChartsDebounced(activeDS, charts);
  }, [charts]);

  const activeDataset = datasets.find((d) => d.id === activeDS);

  const filteredData = useMemo(() => {
    if (!dsData) return [];
    let rows = dsData;
    Object.entries(filters).forEach(([col, val]) => {
      if (val && val !== "__ALL__") rows = rows.filter((r) => String(r[col]) === val);
    });
    return rows;
  }, [dsData, filters]);

  const colTypes = useMemo(() => {
    if (!dsData || !activeDataset) return {};
    return detectColumnTypes(dsData, activeDataset.columns);
  }, [dsData, activeDataset]);

  const numericCols = useMemo(() =>
    activeDataset ? activeDataset.columns.filter((c) => colTypes[c] === "number") : [],
    [activeDataset, colTypes]
  );

  const kpis = useMemo(() => {
    if (!filteredData.length || !numericCols.length) return [];
    return numericCols.slice(0, 4).map((col, i) => {
      const vals = filteredData.map((r) => Number(r[col])).filter((v) => !isNaN(v));
      const sum = _.sum(vals);
      const avg = vals.length ? sum / vals.length : 0;
      return {
        label: col, value: formatNumber(sum),
        sub: `Prom: ${formatNumber(avg)} · ${vals.length.toLocaleString()} reg`,
        color: COLORS[i % COLORS.length],
      };
    });
  }, [filteredData, numericCols]);

  const filterOptions = useMemo(() => {
    if (!dsData || !activeDataset) return {};
    const opts = {};
    activeDataset.columns.filter((c) => colTypes[c] === "text").slice(0, 10).forEach((col) => {
      const uniq = _.uniq(dsData.map((r) => String(r[col] || ""))).sort();
      if (uniq.length <= 50) opts[col] = uniq;
    });
    return opts;
  }, [dsData, activeDataset, colTypes]);

  // Upload handler
  const handleFileUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ab = await file.arrayBuffer();
      const wb = XLSX.read(ab, { type: "array" });
      const sheetName = wb.SheetNames[0];
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "" });
      if (!raw.length) { alert("La hoja está vacía"); setUploading(false); return; }
      const columns = Object.keys(raw[0]);
      const id = `ds_${Date.now()}`;
      const meta = { id, name: file.name.replace(/\.\w+$/, ""), sheet: sheetName, rows: raw.length, columns, created: new Date().toISOString() };
      const ok = await saveDataset(meta, raw);
      if (!ok) { alert("Error al guardar en Supabase"); setUploading(false); return; }
      const newList = [meta, ...datasets];
      setDatasets(newList);
      setActiveDS(id);
      setView("dashboard");
      setCharts([]);
      if (isMobile) setSidebarOpen(false);
    } catch (err) {
      alert("Error al leer el archivo: " + err.message);
    }
    setUploading(false);
  }, [datasets, isMobile]);

  // Delete handler
  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar este dataset y todos sus gráficos?")) return;
    await deleteDatasetDB(id);
    const newList = datasets.filter((d) => d.id !== id);
    setDatasets(newList);
    if (activeDS === id) {
      setActiveDS(newList.length ? newList[0].id : null);
      if (!newList.length) setView("upload");
    }
  };

  if (loading) return (
    <div style={{ background: S.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <LoadingDots text="Conectando con Supabase…" />
    </div>
  );

  // ─── Mobile sidebar overlay ────────────────────────────────────
  const sidebar = (
    <div style={{
      width: isMobile ? "85vw" : 260, maxWidth: 300, height: "100%",
      background: S.surface, borderRight: `1px solid ${S.border}`,
      display: "flex", flexDirection: "column",
      ...(isMobile ? { position: "fixed", left: 0, top: 0, zIndex: 900 } : {}),
    }}>
      <div style={{ padding: "20px 16px 12px", borderBottom: `1px solid ${S.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: `linear-gradient(135deg, ${S.accent}, ${S.purple})`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}><Icon name="db" size={16} /></div>
            <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: -0.5 }}>DataHub</div>
          </div>
          {isMobile && <Btn icon="x" variant="ghost" size="sm" onClick={() => setSidebarOpen(false)} />}
        </div>
        <label style={{
          display: "flex", alignItems: "center", gap: 8, padding: "10px 12px",
          background: `${S.accent}15`, border: `1px dashed ${S.accent}50`, borderRadius: 8,
          cursor: "pointer", fontSize: 13, fontWeight: 600, color: S.accent,
        }}>
          <Icon name="upload" size={14} />
          {uploading ? "Cargando…" : "Subir Excel"}
          <input type="file" accept=".xlsx,.xls,.xlsm" onChange={handleFileUpload}
            style={{ display: "none" }} disabled={uploading} />
        </label>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
        <div style={{ padding: "8px 16px", fontSize: 10, color: S.textDim, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5 }}>
          Datasets ({datasets.length})
        </div>
        {datasets.map((ds) => (
          <div key={ds.id}
            onClick={() => {
              setActiveDS(ds.id);
              if (view === "upload") setView("dashboard");
              if (isMobile) setSidebarOpen(false);
            }}
            style={{
              padding: "10px 16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center",
              background: activeDS === ds.id ? `${S.accent}12` : "transparent",
              borderLeft: activeDS === ds.id ? `3px solid ${S.accent}` : "3px solid transparent",
            }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontSize: 13, fontWeight: 600,
                color: activeDS === ds.id ? S.accent : S.text,
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              }}>{ds.name}</div>
              <div style={{ fontSize: 11, color: S.textDim }}>
                {ds.rows?.toLocaleString()} filas · {ds.columns?.length} cols
              </div>
            </div>
            <Btn icon="trash" variant="ghost" size="sm"
              onClick={(e) => { e.stopPropagation(); handleDelete(ds.id); }}
              style={{ opacity: 0.4, padding: 4 }} />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ background: S.bg, minHeight: "100vh", color: S.text, fontFamily: "'DM Sans', 'Segoe UI', sans-serif", display: "flex" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />

      {/* Sidebar */}
      {!isMobile && sidebarOpen && sidebar}
      {isMobile && sidebarOpen && (
        <>
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 800 }}
            onClick={() => setSidebarOpen(false)} />
          {sidebar}
        </>
      )}

      {/* Main */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* Top bar */}
        <div style={{
          padding: isMobile ? "10px 14px" : "12px 24px",
          borderBottom: `1px solid ${S.border}`, display: "flex",
          justifyContent: "space-between", alignItems: "center", background: S.surface,
          gap: 8,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
            <button onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ background: "none", border: "none", color: S.textMuted, cursor: "pointer", padding: 4, display: "flex" }}>
              <Icon name="menu" size={20} />
            </button>
            {activeDataset && (
              <div style={{ fontWeight: 700, fontSize: isMobile ? 14 : 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {activeDataset.name}
              </div>
            )}
            {savingCharts && <span style={{ fontSize: 10, color: S.textDim }}>Guardando…</span>}
          </div>
          {activeDataset && (
            <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
              {[
                { id: "dashboard", label: isMobile ? "Dash" : "Dashboard", icon: "chart" },
                { id: "table", label: "Tabla", icon: "table" },
              ].map((v) => (
                <Btn key={v.id} icon={v.icon} size="sm"
                  variant={view === v.id ? "primary" : "default"}
                  onClick={() => setView(v.id)}>
                  {v.label}
                </Btn>
              ))}
              {Object.keys(filterOptions).length > 0 && (
                <Btn icon="filter" size="sm" variant={showFilters ? "primary" : "default"}
                  onClick={() => setShowFilters(!showFilters)}>
                  {isMobile ? "" : "Filtros"}
                  {Object.values(filters).filter(v => v && v !== "__ALL__").length > 0
                    ? ` (${Object.values(filters).filter(v => v && v !== "__ALL__").length})` : ""}
                </Btn>
              )}
            </div>
          )}
        </div>

        {/* Filters bar */}
        {showFilters && activeDataset && (
          <div style={{
            padding: isMobile ? "8px 14px" : "10px 24px", background: S.surfaceAlt,
            borderBottom: `1px solid ${S.border}`,
            display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center",
          }}>
            {Object.entries(filterOptions).map(([col, opts]) => (
              <select key={col} value={filters[col] || "__ALL__"}
                onChange={(e) => setFilters({ ...filters, [col]: e.target.value })}
                style={{
                  padding: "6px 10px", background: S.bg, border: `1px solid ${S.border}`,
                  borderRadius: 6, color: S.text, fontSize: 12, fontFamily: "inherit",
                  maxWidth: isMobile ? "45%" : 180, flex: isMobile ? "1 1 45%" : "0 0 auto",
                }}>
                <option value="__ALL__">{col} (Todos)</option>
                {opts.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ))}
            {Object.values(filters).some(v => v && v !== "__ALL__") && (
              <Btn size="sm" variant="ghost" onClick={() => setFilters({})}>Limpiar</Btn>
            )}
          </div>
        )}

        {/* Content area */}
        <div style={{ flex: 1, overflowY: "auto", padding: isMobile ? 14 : 24 }}>

          {/* Upload / empty state */}
          {(view === "upload" || !activeDataset) && (
            <div style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              justifyContent: "center", minHeight: "60vh", gap: 20, padding: 20,
            }}>
              <div style={{
                width: 64, height: 64, borderRadius: 20,
                background: `linear-gradient(135deg, ${S.accent}20, ${S.purple}20)`,
                display: "flex", alignItems: "center", justifyContent: "center", color: S.accent,
              }}><Icon name="upload" size={28} /></div>
              <div style={{ textAlign: "center" }}>
                <h2 style={{ margin: "0 0 8px", fontSize: isMobile ? 20 : 24, fontWeight: 800 }}>Carga tu Excel</h2>
                <p style={{ margin: 0, color: S.textMuted, maxWidth: 380, lineHeight: 1.6, fontSize: isMobile ? 13 : 14 }}>
                  Sube un archivo .xlsx para crear dashboards con KPIs, gráficos y tablas interactivas.
                </p>
              </div>
              <label style={{
                display: "flex", alignItems: "center", gap: 10, padding: "14px 24px",
                background: S.accent, color: "#fff", borderRadius: 12, cursor: "pointer",
                fontWeight: 700, fontSize: 15,
              }}>
                <Icon name="upload" size={20} />
                {uploading ? "Procesando…" : "Seleccionar archivo"}
                <input type="file" accept=".xlsx,.xls,.xlsm" onChange={handleFileUpload}
                  style={{ display: "none" }} disabled={uploading} />
              </label>
              {uploading && <LoadingDots text="Leyendo y guardando…" />}
            </div>
          )}

          {/* Table view */}
          {view === "table" && activeDataset && (
            loadingData ? <LoadingDots text="Cargando datos…" /> :
              dsData ? <DataTable data={filteredData} columns={activeDataset.columns} colTypes={colTypes} isMobile={isMobile} /> :
                <div style={{ color: S.textDim, textAlign: "center", padding: 40 }}>Error al cargar</div>
          )}

          {/* Dashboard view */}
          {view === "dashboard" && activeDataset && (
            loadingData ? <LoadingDots text="Cargando dashboard…" /> : dsData ? (
              <div>
                {kpis.length > 0 && (
                  <div style={{ display: "flex", gap: isMobile ? 10 : 16, flexWrap: "wrap", marginBottom: 20 }}>
                    {kpis.map((k, i) => <KPICard key={i} {...k} isMobile={isMobile} />)}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div style={{ fontSize: 12, color: S.textDim }}>
                    {filteredData.length.toLocaleString()} de {dsData.length.toLocaleString()} filas
                  </div>
                  <Btn icon="plus" variant="primary" size="sm" onClick={() => setShowAddChart(true)}>
                    {isMobile ? "Gráfico" : "Agregar gráfico"}
                  </Btn>
                </div>

                {charts.length > 0 ? (
                  <div style={{ display: "flex", gap: isMobile ? 12 : 16, flexWrap: "wrap" }}>
                    {charts.map((ch, i) => (
                      <ChartWidget key={i} config={ch} data={filteredData}
                        colTypes={colTypes} isMobile={isMobile}
                        onRemove={() => setCharts(charts.filter((_, j) => j !== i))} />
                    ))}
                  </div>
                ) : (
                  <div style={{
                    textAlign: "center", padding: isMobile ? "40px 16px" : "60px 20px",
                    border: `2px dashed ${S.border}`, borderRadius: 16, color: S.textDim,
                  }}>
                    <Icon name="chart" size={36} />
                    <p style={{ marginTop: 12, fontSize: 14 }}>
                      Toca <strong style={{ color: S.accent }}>"Agregar gráfico"</strong> para visualizar tus datos
                    </p>
                  </div>
                )}
              </div>
            ) : <div style={{ color: S.textDim, textAlign: "center", padding: 40 }}>Error al cargar datos</div>
          )}
        </div>
      </div>

      {/* Add chart modal */}
      {showAddChart && activeDataset && (
        <AddChartModal columns={activeDataset.columns} colTypes={colTypes} isMobile={isMobile}
          onAdd={(ch) => setCharts([...charts, ch])} onClose={() => setShowAddChart(false)} />
      )}
    </div>
  );
}
