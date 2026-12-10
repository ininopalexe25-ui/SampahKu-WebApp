// SampahKu — SPA React. Semua struktur data dipakai NYATA di sini:
// LinkedList = keranjang & chat, Stack = undo, Queue = antrean (di panel pengepul/admin),
// Tree = kategori, Graph+Dijkstra = jarak/rute, mergeSort/quickSort/binarySearch = urut & cari.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Home, ReceiptText, Wallet, Store, ShieldCheck, FlaskConical, Bell, LogOut, Search,
  SlidersHorizontal, ArrowUpDown, TrendingUp, Compass, Star, Truck, MapPin, Clock, Scale,
  Check, CheckCircle2, X, XCircle, AlertTriangle, ShoppingBag, Plus, Minus, Undo2, Trash2,
  Phone, MessageSquare, Send, Camera, Image as ImageIcon, Eye, EyeOff, Landmark, CreditCard,
  QrCode, RefreshCw, Leaf, Cloud, Trees, Droplets, Settings, Lock, Headphones, ChevronRight,
  ArrowLeft, ArrowRight, Share2, Download, Users, Layers, GitBranch, Route, Package, Recycle,
  Cpu, Wrench, FileText, Droplet, Banknote, Info, Award, Navigation, Delete, Shuffle,
  BarChart3, ListOrdered, User, Sun, Moon,
} from 'lucide-react';
import AmbientBackground from './components/AmbientBackground.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import { Stack, Queue, LinkedList, Tree, Graph, mergeSort, quickSort, binarySearch, RecursiveUtils }
  from '../../backend/src/dataStructures/index.js';

const API = '';
async function api(path, { method = 'GET', body, token } = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server backend (port 4000). Jalankan dulu: npm run dev — lalu muat ulang halaman.');
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token) {
    sessionStorage.removeItem('sk_token'); sessionStorage.removeItem('sk_user');
    localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user');
    window.location.reload();
  }
  if (!r.ok) throw new Error(d.error || 'Terjadi kesalahan');
  return d;
}

const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
function parseHours(h) {
  const m = String(h || '').match(/(\d{1,2})\.(\d{2})\s*[–-]\s*(\d{1,2})\.(\d{2})/);
  if (!m) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return { start: `${pad(m[1])}.${m[2]}`, end: `${pad(m[3])}.${m[4]}`, sMin: (+m[1]) * 60 + (+m[2]), eMin: (+m[3]) * 60 + (+m[4]) };
}
function isOpenNow(hours, now = new Date()) {
  const ph = parseHours(hours); if (!ph) return true;
  const cur = now.getHours() * 60 + now.getMinutes();
  return ph.eMin > ph.sMin ? (cur >= ph.sMin && cur < ph.eMin) : (cur >= ph.sMin || cur < ph.eMin);
}
async function compressImageFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}

const STATUS = [
  ['submitted', 'Diterima Sistem'],
  ['accepted', 'Diterima Pengepul'],
  ['on_the_way', 'Dalam Perjalanan'],
  ['weighing', 'Penimbangan'],
  ['completed', 'Selesai'],
];
const statusLabel = (s) => (s === 'cancelled' ? 'Dibatalkan' : (STATUS.find((x) => x[0] === s)?.[1] || s));
const statusBadge = (s) => (s === 'completed' ? 'b-ok' : s === 'cancelled' ? 'b-bad' : s === 'submitted' ? 'b-warn' : 'b-primary');

function descendantLeafIds(node) {
  if (!node) return [];
  if (!node.children?.length) return [node.id];
  return node.children.flatMap(descendantLeafIds);
}
function flattenTree(node, depth = 0, out = []) {
  if (!node) return out;
  out.push({ ...node, depth }); (node.children || []).forEach((c) => flattenTree(c, depth + 1, out)); return out;
}

/* ---------- Brand Logo & Category Vector Icons ---------- */
function BrandLogo({ size = 40, className = '' }) {
  return <img src="/logo.svg" alt="Logo SampahKu" width={size} height={size} className={`brand-logo ${className}`.trim()} />;
}

function CategoryIcon({ name = '', size = 20 }) {
  const s = String(name).toLowerCase();
  if (s.includes('jelantah') || s.includes('minyak')) return <Droplet size={size} />;
  if (s.includes('logam') || s.includes('besi') || s.includes('aluminium') || s.includes('tembaga')) return <Wrench size={size} />;
  if (s.includes('kardus')) return <Package size={size} />;
  if (s.includes('kertas') || s.includes('hvs')) return <FileText size={size} />;
  if (s.includes('elektronik') || s.includes('hp')) return <Cpu size={size} />;
  return <Recycle size={size} />;
}

/* ---------- Peta Graph Interaktif (SVG Upgraded) ---------- */
function GraphSVG({ graph, highlight = [], highlightColor = '#15803D', dark = false }) {
  if (!graph?.nodes?.length) return <div className="empty">Memuat peta graf…</div>;
  const pos = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
  const hl = new Set();
  for (let i = 0; i < highlight.length - 1; i++) hl.add([highlight[i], highlight[i + 1]].sort().join('|'));
  const W = 640, H = 300;
  const bg = dark ? '#052219' : '#F6F4EC';
  const gridColor = dark ? 'rgba(201,169,97,0.08)' : 'rgba(11,61,46,0.06)';
  const edgeCasing = dark ? '#113A2D' : '#E3DDD0';
  const edgeBase = dark ? '#346653' : '#B9C4BC';
  const pillBg = dark ? '#082E22' : '#FFFFFF';
  const pillBorder = dark ? 'rgba(201,169,97,0.35)' : '#E0D9C8';
  const labelFill = dark ? '#D6E5DC' : '#4B5E56';
  const nodeLabelFill = dark ? '#F3E5B8' : '#10221C';
  const activeRoute = dark ? '#E2C57B' : highlightColor;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 360, height: 'auto', background: bg, borderRadius: 14, border: dark ? '1px solid rgba(201,169,97,0.28)' : '1px solid #E6E0D2', display: 'block' }} role="img" aria-label="Peta graf jalan dan rute Dijkstra">
        <defs>
          <pattern id={dark ? 'gridDark' : 'gridLight'} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke={gridColor} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill={`url(#${dark ? 'gridDark' : 'gridLight'})`} />
        {graph.edges.map((e, i) => {
          const a = pos[e.from], b = pos[e.to]; if (!a || !b) return null;
          const x1 = a.x * 6, y1 = a.y * 2.8, x2 = b.x * 6, y2 = b.y * 2.8;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          const on = hl.has([e.from, e.to].sort().join('|'));
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? (dark ? 'rgba(226,197,123,0.28)' : 'rgba(21,128,61,0.22)') : edgeCasing} strokeWidth={on ? 10 : 5} strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? activeRoute : edgeBase} strokeWidth={on ? 3.5 : 1.8} strokeLinecap="round" className={on ? 'route-pulse' : ''} />
              <rect x={mx - 21} y={my - 8.5} width="42" height="16.5" rx="8.25" fill={on ? (dark ? '#0D4332' : '#ECFDF3') : pillBg} stroke={on ? activeRoute : pillBorder} strokeWidth="1" />
              <text x={mx} y={my + 3} fontSize="9.5" fontWeight={on ? '700' : '600'} fill={on ? (dark ? '#F5E8BE' : '#14532D') : labelFill} textAnchor="middle">{e.weight} km</text>
            </g>
          );
        })}
        {graph.nodes.map((n) => {
          const cx = n.x * 6, cy = n.y * 2.8;
          const isHome = n.id === 'home';
          const isDepo = n.id.startsWith('depo');
          const inPath = highlight.includes(n.id);
          const cleanLabel = String(n.label || '').replace(/^[^\w\s]+\s*/u, '');
          const fill = isHome ? '#D97706' : inPath ? (dark ? '#C9A961' : '#15803D') : isDepo ? (dark ? '#14532D' : '#0B3D2E') : (dark ? '#0B3D2E' : '#FFFFFF');
          const stroke = isHome ? '#FEF3C7' : inPath ? (dark ? '#FAF0D2' : '#BBF7D0') : '#C9A961';
          const lx = n.id === 'j3' ? cx + 14 : cx;
          const ly = n.id === 'j3' ? cy - 8 : cy - 14;
          const anchor = n.id === 'j3' ? 'start' : 'middle';
          return (
            <g key={n.id}>
              {(inPath || isHome) && <circle cx={cx} cy={cy} r={isHome ? 15 : 14} className="map-halo-pulse" fill={isHome ? 'rgba(217,119,6,0.22)' : (dark ? 'rgba(201,169,97,0.24)' : 'rgba(21,128,61,0.20)')} />}
              <circle cx={cx} cy={cy} r={isHome ? 9.5 : isDepo ? 8.5 : 6.5} fill={fill} stroke={stroke} strokeWidth="2.4" />
              <text x={lx} y={ly} fontSize="11" fontWeight="700" fill={nodeLabelFill} stroke={bg} strokeWidth="3.5" style={{ paintOrder: 'stroke' }} textAnchor={anchor}>{cleanLabel}</text>
            </g>
          );
        })}
      </svg>
      <div className="map-legend">
        <span><span className="lg-dot" style={{ background: '#D97706' }} />Rumah Anda</span>
        <span><span className="lg-dot" style={{ background: activeRoute }} />Rute Terpendek (Dijkstra)</span>
        <span><span className="lg-dot" style={{ background: dark ? '#14532D' : '#0B3D2E', border: '1.5px solid #C9A961' }} />Depo Pengepul</span>
      </div>
    </div>
  );
}

/* ---------- Stepper Status Vertikal ---------- */
const STEP_EST = [
  ['submitted', 'Penawaran Sampah Dikirim', 'Estimasi berat dikirim ke mitra depo terdekat.'],
  ['accepted', 'Penawaran Disetujui Pengepul', 'Harga per kg telah disepakati oleh mitra depo.'],
  ['on_the_way', 'Armada Menuju Lokasi', 'Pengepul dalam perjalanan menuju titik penjemputan.'],
  ['weighing', 'Penimbangan Digital di Lokasi', 'Disaksikan bersama menggunakan timbangan digital terkalibrasi.'],
  ['completed', 'Pencairan Saldo & Selesai', 'Dana masuk ke dompet SampahPay tanpa potongan biaya jemput.'],
];
function Stepper({ status }) {
  if (status === 'cancelled') return <div className="err"><XCircle size={18} /> Transaksi dibatalkan. Saldo tidak berubah.</div>;
  const idx = STEP_EST.findIndex((s) => s[0] === status);
  return (
    <ol className="vstep">
      {STEP_EST.map(([key, label, est], i) => (
        <li key={key} className={i <= idx ? 'done' : ''}>
          <span className="dot">{i < idx ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
          {label}
          <span className="est">{est}</span>
        </li>
      ))}
    </ol>
  );
}

function WeightStepper({ value, onChange }) {
  const v = Number(value) || 0;
  const set = (x) => onChange(Math.max(0, Math.round(x * 10) / 10));
  return (
    <span className="stepper-ctrl">
      <button type="button" aria-label="Kurangi berat" onClick={() => set(v - 0.5)}><Minus size={16} /></button>
      <input type="number" step="0.1" min="0" aria-label="Berat (kg)" value={value || ''} placeholder="0" onChange={(e) => onChange(e.target.value)} />
      <button type="button" aria-label="Tambah berat" onClick={() => set(v + 0.5)}><Plus size={16} /></button>
      <span className="muted small">kg</span>
    </span>
  );
}

const shuffleDigits = () => {
  const a = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

function TreeView({ node, onSelect, onDeleteLeaf, isAdmin }) {
  if (!node) return null;
  return (
    <div className="tree-node">
      <div className="tree-label row" style={{ justifyContent: 'space-between' }}>
        <span className="row" style={{ gap: 7 }}>
          <CategoryIcon name={node.name} size={15} />
          <span>{node.name} <span className="muted small">#{node.id}{node.benchmark_price_per_kg ? ` · acuan ${rp(node.benchmark_price_per_kg)}/kg` : ''}</span></span>
          {onSelect && <button className="btn secondary small" onClick={() => onSelect(node)}>Pilih</button>}
          {isAdmin && !node.children?.length && <button className="btn danger small" onClick={() => onDeleteLeaf(node.id)}><Trash2 size={14} /> Hapus</button>}
        </span>
        {node.data?._count !== undefined && <span className="badge b-primary">{node.data._count} item</span>}
      </div>
      {(node.children || []).map((c) => <TreeView key={c.id} node={c} onSelect={onSelect} onDeleteLeaf={onDeleteLeaf} isAdmin={isAdmin} />)}
    </div>
  );
}

/* ================= LAB STRUKTUR DATA ================= */
function LabPanel({ nestedTree, token }) {
  const [, force] = useState(0); const bump = () => force((x) => x + 1);
  const stackRef = useRef(new Stack()); const queueRef = useRef(new Queue()); const listRef = useRef(new LinkedList());
  const [logs, setLogs] = useState([]);
  const log = (m) => setLogs((l) => [`${new Date().toLocaleTimeString()}  ${m}`, ...l].slice(0, 30));
  const [sIn, setSIn] = useState('Botol PET'); const [qIn, setQIn] = useState('TRX-20001');
  const [lIn, setLIn] = useState('Botol PET Bening'); const [lIdx, setLIdx] = useState(1); const [lSearch, setLSearch] = useState('');
  const [treeOut, setTreeOut] = useState('Klik tombol traversal untuk melihat hasilnya.');
  const [searchId, setSearchId] = useState(2);
  const [gFrom, setGFrom] = useState('home'); const [gTo, setGTo] = useState('depo1'); const [gInfo, setGInfo] = useState('—');
  const [graph, setGraph] = useState(null); const [highlight, setHighlight] = useState([]);
  const [sortIn, setSortIn] = useState('42,7,19,3,88,15,27'); const [sortOut, setSortOut] = useState('—'); const [bsTarget, setBsTarget] = useState('19'); const [bsOut, setBsOut] = useState('—');
  useEffect(() => { api('/api/graph', { token }).then(setGraph).catch((e) => log('Graf gagal dimuat: ' + e.message)); }, [token]);
  const treeObj = useMemo(() => (nestedTree ? Tree.fromNested(nestedTree) : null), [nestedTree]);
  const runDag = () => {
    if (!graph) return null; const g = new Graph();
    graph.nodes.forEach((n) => g.addNode(n.id, n.label)); graph.edges.forEach((e) => g.addEdge(e.from, e.to, e.weight)); return g;
  };
  const S = stackRef.current, Q = queueRef.current, L = listRef.current;
  return (
    <div>
      <div className="row" style={{ gap: 10, marginBottom: 4 }}>
        <span className="icon-tile green"><FlaskConical size={22} /></span>
        <div>
          <h2 style={{ margin: 0 }}>Lab Struktur Data</h2>
          <p className="small muted" style={{ margin: 0 }}>Pengujian langsung class buatan sendiri di <code>backend/src/dataStructures/</code> yang dipakai fitur aplikasi.</p>
        </div>
      </div>
      <div className="lab-grid" style={{ marginTop: 14 }}>
        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><Layers size={18} /> Stack — Undo (LIFO)</h3>
          <p className="small muted">Dipakai untuk undo hapus item keranjang &amp; undo ubah harga. Puncak = perubahan terakhir.</p>
          <div className="row">
            <input style={{ flex: 2 }} value={sIn} onChange={(e) => setSIn(e.target.value)} placeholder="Nilai untuk push" />
            <button className="btn small" onClick={() => { S.push(sIn); log(`push("${sIn}") -> size ${S.size()}`); bump(); }}>push</button>
            <button className="btn secondary small" onClick={() => { const v = S.pop(); log(`pop() -> ${v}`); bump(); }}>pop</button>
            <button className="btn secondary small" onClick={() => log(`peek() -> ${S.peek()}`)}>peek</button>
          </div>
          <div className="stack-visual" style={{ marginTop: 10 }}>
            {S.toArray().map((v, i) => <span key={i} className="node-box" style={i === 0 ? {} : { borderColor: '#94A3B8' }}>{v}{i === 0 ? ' ← top' : ''}</span>)}
            {S.isEmpty() && <span className="muted small">kosong — top = null</span>}
          </div>
          <p className="small">size: <b>{S.size()}</b> · isEmpty: <b>{String(S.isEmpty())}</b></p>
          <div className="log">{logs.filter((l) => l.includes('push') || l.includes('pop') || l.includes('peek')).join('\n') || 'log kosong'}</div>
        </section>

        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><ListOrdered size={18} /> Queue — Antrean FIFO</h3>
          <p className="small muted">Dipakai untuk antrean jemputan pengepul &amp; kliring penarikan admin. Masuk duluan = diproses duluan.</p>
          <div className="row">
            <input style={{ flex: 2 }} value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="ID untuk enqueue" />
            <button className="btn small" onClick={() => { Q.enqueue(qIn); log(`enqueue("${qIn}") -> size ${Q.size()}`); bump(); }}>enqueue</button>
            <button className="btn secondary small" onClick={() => { const v = Q.dequeue(); log(`dequeue() -> ${v}`); bump(); }}>dequeue</button>
            <button className="btn secondary small" onClick={() => log(`front() -> ${Q.front()?.id || Q.front()}`)}>front</button>
          </div>
          <div style={{ marginTop: 10 }}>
            {Q.toArray().map((v, i) => <React.Fragment key={i}><span className="node-box" style={i === 0 ? {} : { borderColor: '#94A3B8' }}>{typeof v === 'object' ? JSON.stringify(v) : v}{i === 0 ? ' (front)' : ''}</span>{i < Q.size() - 1 && <span className="arrow">→</span>}</React.Fragment>)}
            {Q.isEmpty() && <span className="muted small">kosong — head &amp; tail null</span>}
          </div>
          <p className="small">size: <b>{Q.size()}</b></p>
          <div className="log">{logs.filter((l) => l.includes('enqueue') || l.includes('dequeue') || l.includes('front')).join('\n') || 'log kosong'}</div>
        </section>

        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><GitBranch size={18} /> Doubly Linked List — Keranjang &amp; Chat</h3>
          <p className="small muted">Sisip/hapus di tengah cukup relink pointer O(1), berbeda dengan Array yang menggeser elemen O(n).</p>
          <div className="row">
            <input style={{ flex: 2 }} value={lIn} onChange={(e) => setLIn(e.target.value)} placeholder="Nilai" />
            <button className="btn small" onClick={() => { L.insertLast(lIn); log(`insertLast("${lIn}")`); bump(); }}>insertLast</button>
            <button className="btn secondary small" onClick={() => { L.insertFirst(lIn); log(`insertFirst("${lIn}")`); bump(); }}>insertFirst</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <input style={{ width: 70 }} type="number" value={lIdx} onChange={(e) => setLIdx(e.target.value)} />
            <button className="btn secondary small" onClick={() => { L.insertAt(Number(lIdx), lIn); log(`insertAt(${lIdx},"${lIn}")`); bump(); }}>insertAt</button>
            <button className="btn warn small" onClick={() => { const v = L.deleteAt(Number(lIdx)); log(`deleteAt(${lIdx}) -> ${v}`); bump(); }}>deleteAt</button>
            <button className="btn danger small" onClick={() => { const v = L.deleteByValue(lIn); log(`deleteByValue("${lIn}") -> ${v}`); bump(); }}>deleteByValue</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <input style={{ flex: 2 }} value={lSearch} onChange={(e) => setLSearch(e.target.value)} placeholder="Cari nilai…" />
            <button className="btn secondary small" onClick={() => log(`search("${lSearch}") -> indeks ${L.search(lSearch)}`)}>search</button>
            <button className="btn secondary small" onClick={() => { L.update(Number(lIdx), lIn); log(`update(${lIdx},"${lIn}")`); bump(); }}>update</button>
          </div>
          <div style={{ marginTop: 10 }}>
            {L.toArray().map((v, i) => <React.Fragment key={i}><span className="node-box">{v}</span>{i < L.size() - 1 && <span className="arrow">⇄</span>}</React.Fragment>)}
            {L.isEmpty() && <span className="muted small">kosong — head &amp; tail null</span>}
          </div>
          <p className="small">size: <b>{L.size()}</b> · traverse mundur: {L.reverseArray().join(' ← ') || '—'}</p>
          <div className="log">{logs.filter((l) => /insert|delete|search|update/.test(l)).join('\n') || 'log kosong'}</div>
        </section>

        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><Trees size={18} /> Tree + Rekursif — Kategori</h3>
          <p className="small muted">Preorder/inorder/postorder/BFS/DFS, tinggi &amp; jumlah node (rekursif), serta breadcrumb.</p>
          <div className="row">
            {['preorder', 'inorder', 'postorder', 'bfs', 'dfs'].map((m) => <button key={m} className="btn secondary small" onClick={() => setTreeOut(`${m}: ` + treeObj.toArrayBy(m).map((n) => n.name).join(' → '))}>{m}</button>)}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <input style={{ width: 88 }} type="number" value={searchId} onChange={(e) => setSearchId(e.target.value)} />
            <span className="small muted">ID kategori</span>
            <button className="btn small" onClick={() => { const p = treeObj.findPath(Number(searchId)); setTreeOut('Breadcrumb (rekursif): ' + (p.length ? p.map((n) => n.name).join(' › ') : 'tidak ditemukan')); }}>findPath</button>
            <button className="btn secondary small" onClick={() => setTreeOut(`height=${treeObj.height()} · countNodes=${treeObj.countNodes()} · countLeaves=${treeObj.countLeaves()} · depth(${searchId})=${treeObj.depthOf(Number(searchId))}`)}>statistik</button>
          </div>
          <div style={{ marginTop: 10, maxHeight: 240, overflow: 'auto' }}><TreeView node={nestedTree} /></div>
          <div className="log" style={{ marginTop: 10 }}>{treeOut}</div>
        </section>

        <section className="card lab-dark" style={{ gridColumn: '1/-1' }}>
          <h3 className="row" style={{ marginTop: 0 }}><Route size={19} /> Graph — Dijkstra, BFS, DFS (Adjacency List)</h3>
          <p className="small muted" style={{ marginTop: 0 }}>Kanvas emerald gelap; jalur terpendek disorot <b style={{ color: '#EFE2BC' }}>champagne</b>.</p>
          <GraphSVG graph={graph} highlight={highlight} highlightColor="#C9A961" dark />
          <div className="row" style={{ marginTop: 12 }}>
            <select style={{ width: 190 }} value={gFrom} onChange={(e) => setGFrom(e.target.value)}>{graph?.nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
            <ArrowRight size={16} />
            <select style={{ width: 190 }} value={gTo} onChange={(e) => setGTo(e.target.value)}>{graph?.nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
            <button className="btn small" onClick={() => { const g = runDag(); const r = g.shortestPath(gFrom, gTo); setHighlight(r.path); const distTxt = Number.isFinite(r.distance) ? `${Math.round(r.distance * 100) / 100} km` : '∞ (tidak terhubung)'; setGInfo(`Dijkstra ${gFrom} → ${gTo}: ${r.path.join(' → ') || 'tidak ada jalur'} (jarak ${distTxt})`); }}>Dijkstra</button>
            <button className="btn secondary small" onClick={() => { const g = runDag(); setHighlight([]); setGInfo('BFS: ' + g.bfs(gFrom).join(' → ')); }}>BFS</button>
            <button className="btn secondary small" onClick={() => { const g = runDag(); setHighlight([]); setGInfo('DFS rekursif: ' + g.dfs(gFrom).join(' → ')); }}>DFS</button>
            <button className="btn warn small" onClick={() => { setGraph((gr) => ({ ...gr, edges: gr.edges.filter((e) => !([e.from, e.to].sort().join('|') === [gFrom, gTo].sort().join('|'))) })); setGInfo(`removeEdge(${gFrom},${gTo}) — coba Dijkstra lagi`); }}>removeEdge terpilih</button>
          </div>
          <p className="small"><b>Hasil:</b> {gInfo}</p>
        </section>

        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><ArrowUpDown size={18} /> Sorting Manual + Binary Search</h3>
          <p className="small muted">Merge sort O(n log n) &amp; quick sort ditulis sendiri (bukan Array.sort bawaan).</p>
          <input value={sortIn} onChange={(e) => setSortIn(e.target.value)} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn small" onClick={() => setSortOut('mergeSort: ' + mergeSort(sortIn.split(',').map(Number)).join(', '))}>mergeSort</button>
            <button className="btn secondary small" onClick={() => setSortOut('quickSort: ' + quickSort(sortIn.split(',').map(Number)).join(', '))}>quickSort</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <input style={{ width: 90 }} value={bsTarget} onChange={(e) => setBsTarget(e.target.value)} />
            <button className="btn secondary small" onClick={() => { const s = mergeSort(sortIn.split(',').map(Number)); const i = binarySearch(s, Number(bsTarget)); setBsOut(`binarySearch(${bsTarget}) pada [${s}] -> indeks ${i}`); }}>binarySearch</button>
          </div>
          <p className="small">{sortOut}<br />{bsOut}</p>
        </section>

        <section className="card">
          <h3 className="row" style={{ marginTop: 0 }}><RefreshCw size={18} /> Rekursif — Util</h3>
          <p className="small muted">Base case vs recursive case ditulis eksplisit di <code>Recursive.js</code>.</p>
          <p className="small">sumWeights keranjang demo [{L.toArray().filter((x) => typeof x === 'number').join(', ')}] → <b>{RecursiveUtils.sumWeights(L.toArray().filter((x) => typeof x === 'number').map((w) => ({ weight: w })))}</b></p>
          <p className="small">flattenRecursive kategori: {nestedTree ? RecursiveUtils.flattenRecursive(nestedTree).slice(0, 6).map((x) => `${'·'.repeat(x.depth)}${x.name}`).join(' | ') : '—'}</p>
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <h3 className="row" style={{ marginTop: 0 }}><BarChart3 size={18} /> Kompleksitas &amp; Alasan Pemilihan</h3>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Struktur</th><th>Operasi kunci</th><th>Kompleksitas</th><th>Alasan dipilih vs alternatif</th></tr></thead>
            <tbody>
              <tr><td><b>Stack</b></td><td>push/pop/peek</td><td>O(1) semua</td><td>Undo bersifat LIFO; node-chain membuktikan pointer tanpa geser indeks.</td></tr>
              <tr><td><b>Queue</b></td><td>enqueue/dequeue/front</td><td>O(1) semua (head+tail)</td><td>Keadilan antrean jemputan &amp; kliring. Array.shift() butuh O(n).</td></tr>
              <tr><td><b>Linked List</b></td><td>sisip/hapus tengah O(1)</td><td>O(1) / akses O(n)</td><td>Keranjang &amp; chat sering berubah di tengah tanpa geser blok memori.</td></tr>
              <tr><td><b>Tree</b></td><td>search O(h), traversal O(n)</td><td>O(n) jelajah</td><td>Kategori &amp; wilayah alami berbentuk hierarki induk-anak.</td></tr>
              <tr><td><b>Graph</b></td><td>BFS/DFS O(V+E), Dijkstra O(V²)</td><td>Adjacency list hemat</td><td>Graf jalan kota bersifat sparse, jauh lebih hemat dibanding matriks V².</td></tr>
              <tr><td><b>Sorting</b></td><td>merge/quick O(n log n)</td><td>Stabil &amp; teruji</td><td>Data depo diurutkan manual; syarat terurut untuk binary search O(log n).</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ================= PANEL PENGEPUL ================= */
function CollectorPanel({ token, user, goDetail, isDark }) {
  const [queue, setQueue] = useState([]); const [trx, setTrx] = useState([]); const [detail, setDetail] = useState(null); const [priceList, setPriceList] = useState([]);
  const [prices, setPrices] = useState({}); const [minKg, setMinKg] = useState(5); const [hours, setHours] = useState('08.00–17.00');
  const [vw, setVw] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [graph, setGraph] = useState(null); const [route, setRoute] = useState([]);
  const load = useCallback(async () => {
    try {
      const q = await api('/api/collector/queue', { token }); setQueue(q.queue);
      const t = await api('/api/transactions', { token }); setTrx(t.transactions);
      const d = await api(`/api/collectors/${user.id}`, { token }); setDetail(d.collector);
      const pm = {}; d.prices.forEach((p) => { pm[p.commodity_id] = p.price_per_kg; }); setPrices(pm); setPriceList(d.prices);
      setMinKg(d.collector.min_pickup_weight_kg); setHours(d.collector.operational_hours);
      const g = await api('/api/graph', { token }); setGraph(g);
      if (d.collector.node_id) { const sp = await api(`/api/graph?from=${d.collector.node_id}&to=home`, { token }); setRoute(sp.shortest?.path || []); }
    } catch (e) { setErr(e.message); }
  }, [token, user.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const iv = setInterval(async () => {
      try { const q = await api('/api/collector/queue', { token }); setQueue(q.queue); const t = await api('/api/transactions', { token }); setTrx(t.transactions); } catch {}
    }, 8000);
    return () => clearInterval(iv);
  }, [token]);
  const act = async (id, status, extra = {}) => { try { await api(`/api/transactions/${id}/status`, { method: 'POST', token, body: { status, ...extra } }); await load(); } catch (e) { setErr(e.message); } };
  const nextAction = (t) => {
    if (t.status === 'submitted') return <button className="btn small pill" onClick={() => act(t.id, 'accepted')}><Check size={15} /> Terima &amp; Armada</button>;
    if (t.status === 'accepted') return <button className="btn small pill" onClick={() => act(t.id, 'on_the_way')}><Truck size={15} /> Berangkat</button>;
    if (t.status === 'on_the_way') return <button className="btn small pill" onClick={() => act(t.id, 'weighing')}><Scale size={15} /> Mulai Timbang</button>;
    if (t.status === 'weighing') return <span className="row"><input style={{ width: 120 }} type="number" step="0.1" placeholder="kg terverifikasi" value={vw} onChange={(e) => setVw(e.target.value)} /><button className="btn small pill" onClick={() => act(t.id, 'completed', { verified_weight: Number(vw) })}><Check size={15} /> Selesai &amp; Bayar</button></span>;
    return <span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}{t.total_amount_rp ? ` · ${rp(t.total_amount_rp)}` : ''}</span>;
  };
  const done = trx.filter((t) => t.status === 'completed');
  const tonase = done.reduce((s, t) => s + (t.verified_weight || 0), 0);
  const income = done.reduce((s, t) => s + (t.total_amount_rp || 0), 0);
  const active = trx.filter((t) => ['accepted', 'on_the_way', 'weighing'].includes(t.status));
  const byId = Object.fromEntries(trx.map((t) => [t.id, t]));
  const comTotals = {};
  done.forEach((t) => (t.detail?.items || []).forEach((it) => { comTotals[it.commodity_name] = (comTotals[it.commodity_name] || 0) + (it.qty_kg_verified || 0); }));
  const comList = Object.entries(comTotals).sort((a, b) => b[1] - a[1]);
  const maxCom = Math.max(1, ...comList.map((x) => x[1]));
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: '2px 0' }}>{detail?.depo_name || 'Depo Pengepul'}</h2>
          <span className="badge b-ok"><ShieldCheck size={13} /> Mitra Berlisensi #MITRA-{detail?.id || user.id}</span>{' '}
          <span className="small muted"><MapPin size={13} style={{ marginRight: 3 }} />Surabaya, Jawa Timur</span>
        </div>
        {(() => {
          const open = isOpenNow(detail?.operational_hours); const ph = parseHours(detail?.operational_hours);
          return open
            ? <span className="badge b-ok">● Buka Sekarang · s.d. {ph?.end} WIB</span>
            : <span className="badge b-gray">● Tutup · Buka {ph?.start} WIB</span>;
        })()}
      </div>
      {err && <div className="err" onClick={() => setErr('')}><AlertTriangle size={16} />{err}</div>}
      {msg && <div className="okmsg" onClick={() => setMsg('')}><CheckCircle2 size={16} />{msg}</div>}

      <div className="soft-banner" style={{ marginTop: 12 }}>
        <span className="icon-tile green"><Truck size={20} /></span>
        <span style={{ flex: 1 }}>
          <b>{isOpenNow(detail?.operational_hours) ? 'Jemputan Langsung Aktif' : 'Jemputan Langsung Nonaktif'}</b>{' '}
          <span className="small muted">· Radius {detail?.node_id ? '5 km' : '—'} dari depo{!isOpenNow(detail?.operational_hours) && detail?.operational_hours ? ` (di luar jam operasional ${detail.operational_hours} WIB)` : ''}</span>
        </span>
        <span className="small muted"><Clock size={14} style={{ marginRight: 4 }} />{detail?.operational_hours} WIB</span>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', marginTop: 12 }}>
        <div className="stat-card"><span className="ic" style={{ background: 'var(--bad-bg)', color: 'var(--bad)' }}><ListOrdered size={20} /></span><span className="small muted">Penawaran Baru</span><div className="stat-big">{queue.length} <span className="small muted">Antrean</span></div><span className={`badge ${queue.length ? 'b-bad' : 'b-ok'}`}>{queue.length ? 'Perlu Respons' : 'Semua Terproses'}</span></div>
        <div className="stat-card"><span className="ic"><Truck size={20} /></span><span className="small muted">Jemputan Aktif</span><div className="stat-big">{active.length} <span className="small muted">Titik</span></div><span className="badge b-ok">{active.filter((t) => t.status === 'on_the_way').length} Armada Jalan</span></div>
        <div className="stat-card"><span className="ic"><Scale size={20} /></span><span className="small muted">Total Terverifikasi</span><div className="stat-big" style={{ color: 'var(--ok)' }}>{tonase.toFixed(1)} <span className="small">kg</span></div><span className="small muted">Dari {done.length} transaksi selesai</span></div>
        <div className="stat-card"><span className="ic" style={{ background: 'rgba(201,169,97,.16)', color: 'var(--gold-dark)' }}><Wallet size={20} /></span><span className="small muted">Kas Transaksi Depo</span><div className="stat-big">{rp(income)}</div><button className="btn secondary small pill" style={{ marginTop: 6 }} onClick={() => { setMsg('Kas transaksi naik otomatis dari transaksi yang selesai ditimbang.'); scrollTo('atur-harga'); }}>Kelola Harga</button></div>
      </div>

      <div className="wallet-quick">
        <button onClick={() => scrollTo('atur-harga')}><span className="ic"><Banknote size={20} /></span>Atur Harga</button>
        <button onClick={() => scrollTo('atur-harga')}><span className="ic"><Layers size={20} /></span>Batas Jemput</button>
        <button onClick={() => scrollTo('peta-rute')}><span className="ic"><Compass size={20} /></span>Peta Rute</button>
        <button onClick={() => scrollTo('penawaran-masuk')}><span className="ic"><Scale size={20} /></span>Antrean FIFO</button>
      </div>

      <section id="penawaran-masuk">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 className="row">Penawaran Masuk {queue.length > 0 && <span className="badge b-bad">{queue.length} Perlu Tindakan</span>}</h3>
          <span className="small muted">Urutan FIFO (Queue)</span>
        </div>
        {queue.length === 0 ? (
          <div className="card empty">Tidak ada penawaran menunggu.<br /><span className="small">Transaksi warga baru (submitted) akan masuk antrean FIFO di sini.</span></div>
        ) : (
          queue.map((t, i) => {
            const d = byId[t.id]; const items = d?.detail?.items || [];
            const estVal = items.length ? items.reduce((s, x) => s + x.qty_kg_est * x.price_per_kg, 0) : 0;
            return (
              <div key={t.id} className="card" style={i === 0 ? { border: '2px solid var(--primary-600)', marginBottom: 12 } : { marginBottom: 12, opacity: .82 }}>
                <div className="row">
                  <span className="avatar-circle">{(d?.seller_name || 'W').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                  <span style={{ flex: 1 }}>
                    <b>{d?.seller_name || 'Warga'}</b> {i === 0 && <span className="badge b-ok">FRONT — proses sekarang</span>}<br />
                    <span className="small muted">Surabaya · {t.id} · {t.estimated_weight} kg</span>
                  </span>
                  <span className={`badge ${t.pickup_type === 'jemput' ? 'b-amber' : 'b-ok'}`}>{t.pickup_type === 'jemput' ? 'Minta Dijemput' : 'Antar Sendiri'}</span>
                </div>
                <div className="estimate-box">
                  <span><b>{items.map((x) => x.commodity_name).join(', ') || 'Sampah campuran'}</b><br /><span className="small muted">{items.map((x) => `${x.qty_kg_est} kg × ${rp(x.price_per_kg)}`).join(' · ') || `Estimasi ${t.estimated_weight} kg`}</span></span>
                  <span style={{ textAlign: 'right' }}><span className="small muted">Estimasi Nilai</span><br /><span className="amount">{rp(estVal)}</span></span>
                </div>
                {i === 0 ? (
                  <div className="row">
                    <button className="btn secondary pill" style={{ flex: 1 }} onClick={() => act(t.id, 'cancelled')}><X size={15} /> Tolak</button>
                    <span style={{ flex: 1.4 }}>{nextAction(t)}</span>
                  </div>
                ) : (
                  <span className="badge b-gray"><Clock size={13} /> Menunggu giliran (FIFO) — hanya FRONT yang aktif</span>
                )}
              </div>
            );
          })
        )}
      </section>

      <section>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>Jemputan Sedang Berjalan</h3>
          <span className="small muted">{active.filter((t) => t.status === 'on_the_way').length} Armada Aktif</span>
        </div>
        {active.length === 0 ? (
          <div className="card empty">Belum ada jemputan berjalan. Terima penawaran FRONT di atas untuk mulai.</div>
        ) : (
          active.map((t) => {
            const pct = Math.round(((STATUS.findIndex((s) => s[0] === t.status) + 1) / 5) * 100);
            const d = byId[t.id];
            return (
              <div key={t.id} className="card" style={{ marginBottom: 12 }}>
                <div className="row">
                  <span className="icon-tile green"><Truck size={20} /></span>
                  <span style={{ flex: 1 }}><b>{d?.seller_name || 'Warga'}</b> <span className="badge b-primary">{statusLabel(t.status)}</span><br /><span className="small muted">Memuat {t.estimated_weight} kg · {t.id}</span></span>
                  <span className="badge b-gold">Progres {pct}%</span>
                </div>
                <div className="bar-track" style={{ margin: '12px 0 6px' }}><div className="bar-fill" style={{ width: pct + '%' }} /></div>
                <div className="row" style={{ marginTop: 12 }}>
                  <span style={{ flex: 1 }}>{nextAction(t)}</span>
                  <button className="btn secondary pill small" onClick={() => scrollTo('peta-rute')}><Compass size={15} /> Rute</button>
                  <button className="btn ghost-green pill small" onClick={() => goDetail(t.id)}><MessageSquare size={15} /> Chat Warga</button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="card" id="peta-rute">
        <h3 className="row" style={{ marginTop: 0 }}><Route size={18} /> Peta Rute Multi-Titik (Graph)</h3>
        <GraphSVG graph={graph} highlight={route} dark={isDark} />
        <p className="small muted" style={{ marginBottom: 0 }}>Rute terpendek depo → rumah warga: <b>{route.join(' → ') || '—'}</b> (Dijkstra).</p>
      </section>

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Komoditas Masuk Terbanyak</h3><span className="small muted">Total {tonase.toFixed(1)} kg</span></div>
        {comList.length === 0 ? <p className="empty">Belum ada komoditas selesai ditimbang.</p> : comList.slice(0, 5).map(([name, kg]) => (
          <div key={name} className="row" style={{ margin: '10px 0' }}>
            <span style={{ width: 170 }} className="small"><b>{name}</b></span>
            <span className="bar-track" style={{ flex: 1 }}><span className="bar-fill" style={{ display: 'block', width: (kg / maxCom * 100) + '%' }} /></span>
            <b className="small">{kg.toFixed(1)} kg ({tonase ? Math.round(kg / tonase * 100) : 0}%)</b>
          </div>
        ))}
        <p className="small muted row" style={{ margin: '10px 0 0' }}><Leaf size={15} color="var(--ok)" /> Estimasi reduksi emisi CO₂ dari depo Anda: <b>−{(tonase * 0.8).toFixed(1)} kg CO₂e</b></p>
      </section>

      <section className="card" id="atur-harga" style={{ marginTop: 14 }}>
        <h3 className="row" style={{ marginTop: 0 }}><Banknote size={18} /> Pengaturan Harga (Undo via Stack) &amp; Batas Jemput</h3>
        <div className="grid">
          {detail && Object.entries(prices).map(([cid, price]) => {
            const p = priceList.find((x) => x.commodity_id == cid) || {};
            return (
              <div key={cid} className="row">
                <span className="icon-tile green" style={{ width: 42, height: 42 }}><CategoryIcon name={p.name} size={18} /></span>
                <span style={{ flex: 1 }}><b>{p.name || `Komoditas #${cid}`}</b></span>
                <span>Rp</span>
                <input style={{ width: 130 }} type="number" value={price} onChange={(e) => setPrices({ ...prices, [cid]: e.target.value })} />
                <span className="muted">/kg</span>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn pill" onClick={async () => { try { await api('/api/collector/prices', { method: 'PUT', token, body: { prices: Object.entries(prices).map(([commodity_id, price_per_kg]) => ({ commodity_id: Number(commodity_id), price_per_kg: Number(price_per_kg) })) } }); setMsg('Harga tersimpan. Klik Urungkan untuk kembali ke harga sebelumnya.'); await load(); } catch (e) { setErr(e.message); } }}><Check size={16} /> Simpan Harga</button>
          <button className="btn warn pill" onClick={async () => { try { await api('/api/collector/prices/undo', { method: 'POST', token, body: {} }); setMsg('Harga dikembalikan ke versi sebelumnya (Stack pop).'); await load(); } catch (e) { setErr(e.message); } }}><Undo2 size={16} /> Urungkan Perubahan (Stack)</button>
        </div>
        <hr className="gold-rule" />
        <div className="row" style={{ marginTop: 10 }}>
          <label className="small">Batas minimal jemput (kg)</label>
          <input style={{ width: 96 }} type="number" step="0.5" value={minKg} onChange={(e) => setMinKg(e.target.value)} />
          <input type="range" aria-label="Geser batas minimal jemput" min="1" max="20" step="0.5" style={{ width: 180 }} value={minKg} onChange={(e) => setMinKg(e.target.value)} />
          <label className="small">Jam operasional</label>
          <input style={{ width: 150 }} value={hours} onChange={(e) => setHours(e.target.value)} />
          <button className="btn secondary small pill" onClick={async () => { await api('/api/collector/profile', { method: 'PUT', token, body: { min_pickup_weight_kg: Number(minKg), operational_hours: hours, depo_name: detail?.depo_name } }); setMsg('Profil depo diperbarui.'); await load(); }}>Simpan Profil</button>
        </div>
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h3 className="row" style={{ marginTop: 0 }}><ReceiptText size={18} /> Semua Transaksi Depo</h3>
        {trx.length === 0 ? <p className="empty">Belum ada transaksi.</p> : trx.map((t) => (
          <div key={t.id} className="price-row">
            <span><b>{t.id}</b> · {t.estimated_weight} kg est.{t.verified_weight ? ` → ${t.verified_weight} kg terverifikasi` : ''}<br /><span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span></span>
            <span className="row">{nextAction(t)}<button className="btn secondary small pill" onClick={() => goDetail(t.id)}>Detail &amp; Chat</button></span>
          </div>
        ))}
      </section>
    </div>
  );
}

/* ================= PANEL ADMIN ================= */
function AdminPanel({ token, nestedTree, reloadCategories }) {
  const [stats, setStats] = useState(null); const [queue, setQueue] = useState([]); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [catForm, setCatForm] = useState({ parent_id: '', name: '', price: '' }); const [userQ, setUserQ] = useState('');
  const load = useCallback(async () => {
    try { setStats(await api('/api/admin/stats', { token })); const w = await api('/api/admin/withdrawals', { token }); setQueue(w.queue); }
    catch (e) { setErr(e.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  if (!stats) return <div className="empty">{err || 'Memuat dashboard admin…'}</div>;
  const maxKg = Math.max(1, ...stats.tonase.map((t) => t.kg));
  const flat = flattenTree(nestedTree);
  const totalKg = stats.tonase.reduce((s, t) => s + Number(t.kg || 0), 0);
  const pendingNominal = queue.reduce((s, m) => s + m.nominal, 0);
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  const filteredUsers = stats.users.filter((u) => !userQ || (u.name + ' ' + u.email).toLowerCase().includes(userQ.toLowerCase()));

  return (
    <div className="admin-layout">
      <aside className="admin-side">
        <div className="side-head">
          <div className="logo" style={{ fontSize: 19 }}><BrandLogo size={36} /><span>Sampah<span className="gold">Ku</span></span></div>
          <div className="small muted" style={{ fontWeight: 800, letterSpacing: '.08em', margin: '6px 0 10px' }}>OPERASIONAL &amp; KLIRING</div>
          <span className="badge b-gold">Back-Office Admin</span>
        </div>
        <div style={{ marginTop: 12, display: 'grid', gap: 2 }}>
          <button className="side-item active" onClick={() => scrollTo('ringkasan-admin')}><BarChart3 size={16} /> Ringkasan</button>
          <button className="side-item" onClick={() => scrollTo('kliring-admin')}><ReceiptText size={16} /> Kliring FIFO {queue.length > 0 && <span className="badge b-warn" style={{ marginLeft: 'auto' }}>{queue.length}</span>}</button>
          <button className="side-item" onClick={() => scrollTo('mitra-admin')}><Store size={16} /> Mitra Depo</button>
          <button className="side-item" onClick={() => scrollTo('mitra-admin-2')}><Users size={16} /> Pengguna</button>
          <button className="side-item" onClick={() => scrollTo('katalog-admin')}><Trees size={16} /> Tree Kategori</button>
          <button className="side-item" onClick={() => scrollTo('log-admin')}><ShieldCheck size={16} /> Log Audit</button>
        </div>
        <div className="side-foot" style={{ marginTop: 18, background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
          <div className="small"><b>Status Sistem</b> <span style={{ color: 'var(--ok)', fontWeight: 800 }}>● Online</span></div>
          <div className="small muted">Surabaya · Kliring Simulasi</div>
        </div>
      </aside>

      <div className="admin-main">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small muted">Back-Office › <b style={{ color: 'var(--ok)' }}>Pusat Monitoring</b></span>
          <span className="input-icon" style={{ flex: 1, maxWidth: 420 }}>
            <span className="fi"><Search size={16} /></span>
            <input placeholder="Cari nama atau email pengguna…" value={userQ} onChange={(e) => setUserQ(e.target.value)} style={{ borderRadius: 999 }} />
          </span>
          <span className="row">
            <button className="icon-btn" aria-label="Notifikasi admin" onClick={() => setOk(`${queue.length} penarikan menunggu kliring.`)}><Bell size={18} />{queue.length > 0 && <span className="dot" />}</button>
            <span className="avatar-circle">SA</span>
          </span>
        </div>

        <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }} id="ringkasan-admin">
          <div>
            <span className="badge b-ok">● Sistem Aktif</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: 28 }}>Pusat Kendali Operasional &amp; Kliring</h2>
            <p className="small muted" style={{ margin: 0 }}>Pantau sirkulasi tonase terverifikasi, kliring FIFO penarikan, dan verifikasi mitra depo.</p>
          </div>
          <span className="row">
            <button className="btn secondary pill small" onClick={() => { const csv = 'waktu,aksi,detail\n' + stats.logs.map((l) => `"${l.created_at}","${l.action}","${(l.detail || '').replaceAll('"', '')}"`).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'sampahku-log-audit.csv'; a.click(); }}><Download size={15} /> Audit CSV</button>
            <button className="btn pill small" onClick={load}><RefreshCw size={15} /> Sinkronisasi</button>
          </span>
        </div>
        {err && <div className="err" onClick={() => setErr('')}><AlertTriangle size={16} />{err}</div>}
        {ok && <div className="okmsg" onClick={() => setOk('')}><CheckCircle2 size={16} />{ok}</div>}

        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', marginTop: 14 }}>
          <div className="stat-card"><span className="ic"><Scale size={20} /></span><div className="small muted" style={{ fontWeight: 700 }}>VOLUME TERVERIFIKASI</div><div className="stat-big">{totalKg.toFixed(1)} <span className="small muted">kg</span></div><div className="bar-track" style={{ marginTop: 8 }}><div className="bar-fill" style={{ width: Math.min(100, Math.max(8, totalKg)) + '%' }} /></div></div>
          <div className="stat-card"><span className="ic" style={{ background: 'rgba(201,169,97,.16)', color: 'var(--gold-dark)' }}><CreditCard size={20} /></span><div className="small muted" style={{ fontWeight: 700 }}>GROSS GMV KLIRING</div><div className="stat-big">{rp(stats.gmv)}</div><p className="small muted" style={{ margin: '6px 0 0' }}>{stats.transaction_count} total transaksi</p></div>
          <div className="stat-card"><span className="ic" style={{ background: 'var(--warn-bg)', color: 'var(--warn)' }}><Clock size={20} /></span><div className="small muted" style={{ fontWeight: 700 }}>ANTREAN PENCAIRAN</div><div className="stat-big">{queue.length} <span className="small muted">Permintaan</span></div><p className="small muted" style={{ margin: '6px 0 0' }}>Tertunda {rp(pendingNominal)}</p></div>
          <div className="stat-card"><span className="ic"><Store size={20} /></span><div className="small muted" style={{ fontWeight: 700 }}>MITRA DEPO</div><div className="stat-big">{stats.depots.length} <span className="small muted">Depo</span></div><p className="small muted" style={{ margin: '6px 0 0' }}>{stats.users.length} akun terdaftar</p></div>
        </div>

        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', marginTop: 14 }}>
          <section className="card">
            <span className="small muted" style={{ fontWeight: 700 }}>TONASE PER KOMODITAS</span>
            <h3 style={{ margin: '4px 0 10px' }}>Sirkulasi Sampah Terverifikasi</h3>
            {stats.tonase.filter((t) => t.kg > 0).length === 0 ? <p className="muted">Belum ada tonase tercatat.</p> : stats.tonase.filter((t) => t.kg > 0).map((t) => (
              <div key={t.name} className="row" style={{ margin: '9px 0' }}>
                <span style={{ width: 165 }} className="small"><b>{t.name}</b></span>
                <div className="bar-track" style={{ flex: 1 }}><div className="bar-fill" style={{ width: (t.kg / maxKg * 100) + '%' }} /></div>
                <b className="small">{Number(t.kg).toFixed(1)} kg</b>
              </div>
            ))}
          </section>
          <section className="card" id="mitra-admin">
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted" style={{ fontWeight: 700 }}>DISTRIBUSI MITRA</span><span className="badge b-ok">{stats.depots.length} Depo</span></div>
            <h3 style={{ margin: '4px 0 10px' }}>Status Depo Surabaya</h3>
            {stats.depots.map((d) => (
              <div key={d.user_id} className="price-row">
                <span className="icon-tile" style={{ width: 42, height: 42, fontSize: 12, fontWeight: 800 }}>SBY</span>
                <span style={{ flex: 1 }}><b>{d.depo_name}</b><br /><span className="small muted">Min. {d.min_pickup_weight_kg} kg · ★ {d.rating}</span></span>
                <span className="row">
                  <span className={`badge ${d.is_verified ? 'b-ok' : 'b-warn'}`}>{d.is_verified ? 'Terverifikasi' : 'Belum'}</span>
                  <span className={`badge ${isOpenNow(d.operational_hours) ? 'b-ok' : 'b-gray'}`}>{isOpenNow(d.operational_hours) ? '● Buka' : '● Tutup'}</span>
                </span>
              </div>
            ))}
          </section>
        </div>

        <section className="card" style={{ marginTop: 14 }} id="kliring-admin">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div><span className="small muted" style={{ fontWeight: 700 }}>PUSAT KLIRING FIFO</span> <span className="badge b-gold">Queue ({queue.length})</span><h3 style={{ margin: '6px 0 0' }}>Antrean Pencairan Dana</h3></div>
            <button className="btn secondary small pill" onClick={load}><RefreshCw size={14} /> Muat Ulang</button>
          </div>
          {queue.length === 0 ? <p className="empty">Tidak ada penarikan menunggu.</p> : (
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table>
                <thead><tr><th>ID &amp; Waktu</th><th>Pengguna</th><th>Tujuan</th><th>Nominal</th><th>Risiko</th><th>Aksi</th></tr></thead>
                <tbody>
                  {queue.map((m, i) => (
                    <tr key={m.id} style={i === 0 ? { background: 'var(--row-hi-bg)' } : {}}>
                      <td><b>{i === 0 ? 'FRONT · ' : ''}#{m.id}</b><br /><span className="small muted">{m.created_at}</span></td>
                      <td><b>{m.user_name}</b><br /><span className="small muted">Nasabah SampahPay</span></td>
                      <td><span className="badge b-primary">{m.bank_channel}</span></td>
                      <td><b>{rp(m.nominal)}</b></td>
                      <td>{m.nominal >= 50000 ? <span className="badge b-bad">Risiko tinggi</span> : <span className="badge b-ok">Rendah</span>}</td>
                      <td>{i === 0 ? (
                        <span className="row">
                          <button className="btn small pill" onClick={async () => { await api(`/api/admin/withdrawals/${m.id}/process`, { method: 'POST', token, body: { approve: true } }); setOk('Penarikan disetujui (dequeue).'); load(); }}><Check size={14} /> Setujui</button>
                          <button className="btn danger small pill" onClick={async () => { await api(`/api/admin/withdrawals/${m.id}/process`, { method: 'POST', token, body: { approve: false } }); setOk('Ditolak — dana dikembalikan.'); load(); }}>Tolak</button>
                        </span>
                      ) : <span className="badge b-gray">Menunggu giliran</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="small muted" style={{ marginBottom: 0 }}>Hanya permintaan FRONT yang dapat diproses (FIFO). Menolak otomatis mengembalikan saldo pengguna.</p>
        </section>

        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(330px,1fr))', marginTop: 14 }}>
          <section className="card" id="mitra-admin-2">
            <h3 className="row" style={{ marginTop: 0 }}><Users size={18} /> Manajemen User &amp; Verifikasi Depo</h3>
            <table>
              <thead><tr><th>Nama</th><th>Role</th><th>Saldo</th><th /></tr></thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td><b>{u.name}</b><br /><span className="muted small">{u.email}</span></td>
                    <td><span className="badge b-gray">{u.role}</span></td>
                    <td>{rp(u.wallet_balance)}</td>
                    <td>{u.role === 'collector' && <button className="btn secondary small pill" onClick={async () => { await api(`/api/admin/depots/${u.id}/verify`, { method: 'PATCH', token, body: {} }); load(); }}>Toggle Verifikasi</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 && <p className="empty">Tidak ada pengguna cocok dengan pencarian.</p>}
          </section>

          <section className="card" id="katalog-admin">
            <h3 className="row" style={{ marginTop: 0 }}><Trees size={18} /> Kelola Tree Kategori</h3>
            <div className="row"><select style={{ flex: 1 }} value={catForm.parent_id} onChange={(e) => setCatForm({ ...catForm, parent_id: e.target.value })}><option value="">— induk (root/grup) —</option>{flat.map((n) => <option key={n.id} value={n.id}>{'—'.repeat(n.depth)} {n.name}</option>)}</select></div>
            <div className="row" style={{ marginTop: 8 }}>
              <input style={{ flex: 2 }} placeholder="Nama komoditas baru" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
              <input style={{ width: 110 }} type="number" placeholder="Harga acuan" value={catForm.price} onChange={(e) => setCatForm({ ...catForm, price: e.target.value })} />
              <button className="btn pill small" onClick={async () => { try { await api('/api/admin/categories', { method: 'POST', token, body: { parent_id: catForm.parent_id ? Number(catForm.parent_id) : null, name: catForm.name, benchmark_price_per_kg: Number(catForm.price) || 0 } }); setOk('Kategori ditambahkan ke Tree.'); setCatForm({ parent_id: '', name: '', price: '' }); await reloadCategories(); } catch (e) { setErr(e.message); } }}><Plus size={15} /> Tambah</button>
            </div>
            <div style={{ marginTop: 12, maxHeight: 320, overflow: 'auto' }}><TreeView node={nestedTree} isAdmin onDeleteLeaf={async (id) => { try { await api(`/api/admin/categories/${id}`, { method: 'DELETE', token }); setOk('Daun dihapus dari Tree.'); await reloadCategories(); } catch (e) { setErr(e.message); } }} /></div>
          </section>
        </div>

        <section className="card" style={{ marginTop: 14 }} id="log-admin">
          <div className="row" style={{ justifyContent: 'space-between' }}><h3 className="row" style={{ margin: 0 }}><ShieldCheck size={18} /> Log Audit &amp; Keamanan</h3><span className="badge b-ok">● Tercatat</span></div>
          {stats.logs.map((l) => <div key={l.id} className="price-row"><span><span className="badge b-primary">{l.action}</span><br /><span className="small muted">{l.detail}</span></span><span className="muted small">{l.created_at}</span></div>)}
        </section>
      </div>
    </div>
  );
}

/* ================= ALAMAT & TITIK PENJEMPUTAN ================= */
function AddressSheet({ open, onClose, addresses, nodes, selectedId, onSelect, onSave, onDelete }) {
  const [mode, setMode] = useState('list'); const [editId, setEditId] = useState(null); const [localErr, setLocalErr] = useState('');
  const blank = { label: 'Rumah', recipient_name: '', phone: '', full_address: '', note: '', node_id: 'home', is_main: false };
  const [form, setForm] = useState(blank);
  useEffect(() => { if (open) { setMode('list'); setLocalErr(''); } }, [open]);
  const nodeLabel = (id) => String((nodes || []).find((n) => n.id === id)?.label || id).replace(/^[^\w\s]+\s*/u, '');
  const startAdd = () => { setForm(blank); setEditId(null); setLocalErr(''); setMode('form'); };
  const startEdit = (a) => { setForm({ ...a, is_main: !!a.is_main }); setEditId(a.id); setLocalErr(''); setMode('form'); };
  const submit = async (e) => { e.preventDefault(); try { await onSave({ ...form, is_main: form.is_main ? 1 : 0 }, editId); setMode('list'); } catch (err) { setLocalErr(err.message); } };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="addr-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Alamat saya"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <motion.div className="addr-sheet" onClick={(e) => e.stopPropagation()}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
            <div className="addr-grab" aria-hidden="true" />
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>{mode === 'form' ? (editId ? 'Ubah Alamat' : 'Tambah Alamat Baru') : 'Alamat Saya'}</h3>
              <button className="icon-btn" aria-label="Tutup" onClick={onClose}><X size={18} /></button>
            </div>
            {localErr && <div className="err"><AlertTriangle size={16} />{localErr}</div>}
            {mode === 'list' && <>
              {addresses.length === 0 && <p className="empty">Belum ada alamat tersimpan.<br />Tambahkan alamat penjemputan pertamamu.</p>}
              <div className="grid" style={{ marginTop: 12 }}>
                {addresses.map((a) => (
                  <div key={a.id} className={`addr-item ${a.id === selectedId ? 'selected' : ''}`} onClick={() => { onSelect?.(a); onClose(); }} role="button" tabIndex={0}>
                    <span className="radio-dot" style={a.id === selectedId ? { background: 'var(--primary-600)', borderColor: 'var(--primary-600)', color: '#fff' } : {}}>{a.id === selectedId ? <Check size={13} strokeWidth={3} /> : ''}</span>
                    <span style={{ flex: 1 }}>
                      <b>{a.label || 'Rumah'}</b> {a.is_main === 1 && <span className="badge b-ok">Utama</span>}<br />
                      <span className="small"><b>{a.recipient_name}</b>{a.phone ? ` · ${a.phone}` : ''}</span><br />
                      <span className="small muted">{a.full_address}</span><br />
                      <span className="small muted"><MapPin size={12} style={{ marginRight: 3 }} />Titik: {nodeLabel(a.node_id)}{a.note ? ` · ${a.note}` : ''}</span>
                    </span>
                    <span className="row" style={{ flexWrap: 'nowrap' }}>
                      <button type="button" className="btn secondary small pill" onClick={(e) => { e.stopPropagation(); startEdit(a); }}>Ubah</button>
                      <button type="button" className="btn danger small pill" onClick={(e) => { e.stopPropagation(); if (window.confirm('Hapus alamat ini?')) onDelete(a.id); }}><Trash2 size={14} /></button>
                    </span>
                  </div>
                ))}
              </div>
              <button type="button" className="btn pill" style={{ width: '100%', marginTop: 16 }} onClick={startAdd}><Plus size={16} /> Tambah Alamat Baru</button>
            </>}
            {mode === 'form' && (
              <form onSubmit={submit} style={{ marginTop: 8 }}>
                <label className="field-label">Label alamat</label>
                <select required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}><option>Rumah</option><option>Kantor</option><option>Lainnya</option></select>
                <label className="field-label">Nama penerima</label>
                <input required placeholder="Nama penerima" value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} />
                <label className="field-label">Nomor HP / WhatsApp</label>
                <input placeholder="08xx-xxxx-xxxx" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <label className="field-label">Alamat lengkap</label>
                <textarea required rows={3} placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota" value={form.full_address} onChange={(e) => setForm({ ...form, full_address: e.target.value })} />
                <label className="field-label"><MapPin size={14} /> Titik penjemputan (di peta)</label>
                <select value={form.node_id} onChange={(e) => setForm({ ...form, node_id: e.target.value })}>
                  {(nodes && nodes.length ? nodes : [{ id: 'home', label: 'Rumah Anda' }]).map((n) => <option key={n.id} value={n.id}>{String(n.label).replace(/^[^\w\s]+\s*/u, '')}</option>)}
                </select>
                <label className="field-label">Catatan / patokan untuk pengepul (opsional)</label>
                <input placeholder="Mis. pagar garasi hitam, dekat warung" value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                <label className="row small" style={{ margin: '14px 0' }}><input type="checkbox" checked={!!form.is_main} onChange={(e) => setForm({ ...form, is_main: e.target.checked })} /> Jadikan alamat utama</label>
                <div className="row">
                  <button type="button" className="btn secondary pill" style={{ flex: 1 }} onClick={() => setMode('list')}><ArrowLeft size={15} /> Kembali</button>
                  <button type="submit" className="btn pill" style={{ flex: 1.4 }}>Simpan Alamat</button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ================= APLIKASI UTAMA ================= */
export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('sk_theme') || 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('sk_theme', theme);
  }, [theme]);
  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  const isDark = theme === 'dark';

  const [token, setToken] = useState(() => sessionStorage.getItem('sk_token') || '');
  const [user, setUser] = useState(() => { try { return JSON.parse(sessionStorage.getItem('sk_user') || 'null'); } catch { return null; } });
  useEffect(() => { localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user'); }, []);
  const [view, setView] = useState('beranda');
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', phone: '', pin: '123456' }); const [authMode, setAuthMode] = useState('login');
  const [showPw, setShowPw] = useState(false); const [remember, setRemember] = useState(true);
  const [forgotStep, setForgotStep] = useState(1); const [forgotEmail, setForgotEmail] = useState(''); const [resetCode, setResetCode] = useState(''); const [newPassword, setNewPassword] = useState(''); const [resetInfo, setResetInfo] = useState('');
  const [collectors, setCollectors] = useState([]); const [search, setSearch] = useState(''); const [sort, setSort] = useState('distance'); const [catId, setCatId] = useState('all'); const [pickupOnly, setPickupOnly] = useState(false);
  const [nestedTree, setNestedTree] = useState(null); const [flatCats, setFlatCats] = useState([]);
  const [graph, setGraph] = useState(null);
  const [selectedCollector, setSelectedCollector] = useState(null); const [detailWeights, setDetailWeights] = useState({});
  const cartRef = useRef(new LinkedList()); const cartUndoRef = useRef(new Stack()); const [cartCollector, setCartCollector] = useState(null);
  const [, setCartTick] = useState(0); const bumpCart = () => setCartTick((x) => x + 1);
  const [trxList, setTrxList] = useState([]); const [selectedTrx, setSelectedTrx] = useState(null);
  const [chatMsg, setChatMsg] = useState(''); const [wallet, setWallet] = useState(null);
  const [pendingPhoto, setPendingPhoto] = useState(null); const [camOpen, setCamOpen] = useState(false);
  const camStreamRef = useRef(null); const videoRef = useRef(null); const camFileRef = useRef(null);
  const stopCam = () => { camStreamRef.current?.getTracks().forEach((tr) => tr.stop()); camStreamRef.current = null; setCamOpen(false); };
  useEffect(() => () => { camStreamRef.current?.getTracks().forEach((tr) => tr.stop()); }, []);
  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      camStreamRef.current = stream; setCamOpen(true);
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream; }, 60);
    } catch { camFileRef.current?.click(); }
  };
  const capturePhoto = () => {
    const v = videoRef.current; if (!v || !v.videoWidth) return;
    const scale = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight, 1));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    setPendingPhoto(c.toDataURL('image/jpeg', 0.72)); stopCam();
  };
  const onPickPhoto = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setPendingPhoto(await compressImageFile(f)); } catch { setErr('Foto tidak valid — coba gambar lain ya.'); } };
  const [withdraw, setWithdraw] = useState({ amount: '', bank_channel: 'BCA', pin: '', dest: '' }); const [mutFilter, setMutFilter] = useState({ from: '', to: '' });
  const [pinStep, setPinStep] = useState(1); const [pinOrder, setPinOrder] = useState(() => shuffleDigits());
  const [showBalance, setShowBalance] = useState(true); const [autoCash, setAutoCash] = useState(true); const [lastWithdraw, setLastWithdraw] = useState(null);
  const [payMethod, setPayMethod] = useState('sampahpay');
  const [addresses, setAddresses] = useState([]); const [selectedAddressId, setSelectedAddressId] = useState(null); const [addrSheetOpen, setAddrSheetOpen] = useState(false);
  const [sched, setSched] = useState('today'); const [agreeTerms, setAgreeTerms] = useState(false);
  const [toast, setToast] = useState(null); const toastTimer = useRef(null);
  const showToast = (msg, label, action) => { setToast({ msg, label, action }); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 6000); };
  const [loadingCollectors, setLoadingCollectors] = useState(true); const firstLoadRef = useRef(true);

  const saveAuth = (data) => { sessionStorage.setItem('sk_token', data.token); sessionStorage.setItem('sk_user', JSON.stringify(data.user)); setToken(data.token); setUser(data.user); setErr(''); };
  const logout = () => { sessionStorage.removeItem('sk_token'); sessionStorage.removeItem('sk_user'); localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user'); setToken(''); setUser(null); setView('beranda'); };
  const doLogin = async (email, password) => { const d = await api('/api/auth/login', { method: 'POST', body: { email, password } }); saveAuth(d); };
  const reloadCategories = useCallback(async () => {
    const c = await api('/api/categories/tree', { token: token || undefined }).catch(() => null);
    if (c) { setNestedTree(c.tree); setFlatCats(flattenTree(c.tree)); }
  }, [token]);
  const loadCollectors = useCallback(async () => {
    if (firstLoadRef.current) setLoadingCollectors(true);
    try { const qs = new URLSearchParams({ sort, q: search }); const d = await api(`/api/collectors?${qs}`); setCollectors(d.collectors); }
    catch (e) { setErr(e.message); }
    finally { setLoadingCollectors(false); firstLoadRef.current = false; }
  }, [search, sort]);
  const loadGraph = useCallback(async () => { try { setGraph(await api('/api/graph', { token: token || undefined })); } catch {} }, [token]);
  const loadTrx = useCallback(async () => { if (!token) return; const d = await api('/api/transactions', { token }); setTrxList(d.transactions); }, [token]);
  const loadWallet = useCallback(async () => { if (!token) return; setWallet(await api('/api/wallet', { token })); }, [token]);
  const loadAddresses = useCallback(async () => {
    if (!token) return;
    try {
      const d = await api('/api/addresses', { token }); setAddresses(d.addresses);
      setSelectedAddressId((cur) => cur ?? (d.addresses.find((a) => a.is_main === 1)?.id ?? d.addresses[0]?.id ?? null));
    } catch {}
  }, [token]);

  useEffect(() => { if (token) { loadCollectors(); loadGraph(); reloadCategories(); loadTrx(); loadWallet(); loadAddresses(); } }, [token, loadCollectors, loadGraph, reloadCategories, loadTrx, loadWallet, loadAddresses]);
  const [nowTick, setNowTick] = useState(() => new Date());
  useEffect(() => { const iv = setInterval(() => setNowTick(new Date()), 60000); return () => clearInterval(iv); }, []);
  const roleKey = user?.role || '';
  useEffect(() => { if (roleKey === 'collector') setView('collector'); else if (roleKey === 'admin') setView('admin'); else if (roleKey === 'warga') setView('beranda'); }, [roleKey]);
  useEffect(() => { if (selectedTrx && token) { api(`/api/transactions/${selectedTrx.id}`, { token }).then((d) => setSelectedTrx(d.transaction)).catch(() => {}); } }, [view]);
  useEffect(() => {
    if (view !== 'trxDetail' || !selectedTrx?.id || !token) return;
    const id = selectedTrx.id;
    const iv = setInterval(async () => { try { const d = await api(`/api/transactions/${id}`, { token }); setSelectedTrx((prev) => (prev && prev.id === id ? d.transaction : prev)); } catch {} }, 5000);
    return () => clearInterval(iv);
  }, [view, selectedTrx?.id, token]);

  const cartItems = cartRef.current.toArray();
  const cartTotal = cartItems.reduce((s, i) => s + i.weight_kg * i.price_per_kg, 0);
  const cartWeight = cartItems.reduce((s, i) => s + Number(i.weight_kg), 0);
  const minPickup = cartCollector?.min_pickup_weight_kg ?? 0;
  const [pickupChoice, setPickupChoice] = useState(null);
  const pickupMode = cartWeight < minPickup ? 'antar' : (pickupChoice === 'antar' ? 'antar' : 'jemput');
  useEffect(() => { setPickupChoice(null); }, [cartCollector?.id]);
  const trxEstTotal = selectedTrx ? (selectedTrx.items || []).reduce((s, i) => s + (i.qty_kg_est || 0) * i.price_per_kg, 0) : 0;
  const ecoKg = trxList.filter((t) => t.status === 'completed').reduce((s, t) => s + (t.verified_weight || 0), 0);
  const lastCredit = (wallet?.mutations || []).find((m) => m.type === 'credit');

  const submitWithdraw = async () => {
    const amt = Number(withdraw.amount), bank = withdraw.bank_channel;
    try {
      const r = await api('/api/wallet/withdraw', { method: 'POST', token, body: { amount: amt, bank_channel: bank, pin: withdraw.pin } });
      setOk(`Penarikan ${rp(amt)} ke ${bank} terkirim (ref #${r.mutation_id}). Biaya admin: Rp0. Menunggu kliring admin (simulasi).`);
      setWithdraw({ amount: '', bank_channel: 'BCA', pin: '', dest: '' }); setPinStep(1);
      loadWallet(); const me = await api('/api/me', { token }); setUser(me.user); sessionStorage.setItem('sk_user', JSON.stringify(me.user));
      setLastWithdraw({ amount: amt, bank, ref: r.mutation_id, balanceAfter: me.user.wallet_balance, when: new Date() });
    } catch (e) { setErr(e.message); }
  };

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || addresses.find((a) => a.is_main === 1) || addresses[0] || null;
  const nodeLabel = (id) => String(graph?.nodes?.find((n) => n.id === id)?.label || id).replace(/^[^\w\s]+\s*/u, '');
  const saveAddress = async (payload, id) => {
    const d = id ? await api(`/api/addresses/${id}`, { method: 'PUT', token, body: payload }) : await api('/api/addresses', { method: 'POST', token, body: payload });
    await loadAddresses(); if (d.address) setSelectedAddressId(d.address.id);
    setOk(id ? 'Alamat diperbarui.' : 'Alamat baru tersimpan.'); return d;
  };
  const deleteAddress = async (id) => { try { await api(`/api/addresses/${id}`, { method: 'DELETE', token }); if (selectedAddressId === id) setSelectedAddressId(null); await loadAddresses(); setOk('Alamat dihapus.'); } catch (e) { setErr(e.message); } };
  const setMainAddress = async (id) => { try { await api(`/api/addresses/${id}/main`, { method: 'PATCH', token, body: {} }); await loadAddresses(); setSelectedAddressId(id); setOk('Alamat utama diperbarui.'); } catch (e) { setErr(e.message); } };

  const addToCart = (collector, price, weight) => {
    if (!weight || Number(weight) <= 0) { setErr('Isi berat estimasi dulu (kg)'); return; }
    if (cartItems.length && cartCollector?.id !== collector.id) { if (!confirm('Keranjang berisi depo lain. Ganti ke depo ini?')) return; cartRef.current.clear(); cartUndoRef.current.clear(); }
    setCartCollector(collector); setErr('');
    cartRef.current.insertLast({ commodity_id: price.commodity_id, name: price.name, icon: price.icon, weight_kg: Number(weight), price_per_kg: price.price_per_kg });
    bumpCart(); setOk(`${price.name} masuk keranjang setoran.`);
  };
  const deleteCartItem = (idx) => {
    const removed = cartRef.current.deleteAt(idx);
    if (removed !== undefined) {
      cartUndoRef.current.push({ item: removed, index: idx }); bumpCart();
      showToast(`“${removed.name}” dibatalkan dari keranjang.`, 'Urungkan', () => undoCart());
    }
  };
  const undoCart = () => {
    const p = cartUndoRef.current.pop();
    if (p) { cartRef.current.insertAt(p.index, p.item); bumpCart(); setOk('Undo: item keranjang dikembalikan (Stack pop).'); }
    else setErr('Tidak ada yang bisa di-undo');
  };
  const checkout = async () => {
    if (pickupMode === 'jemput' && !selectedAddress) { setErr('Tambah alamat penjemputan dulu ya.'); setAddrSheetOpen(true); return; }
    try {
      const r = await api('/api/transactions', { method: 'POST', token, body: { collector_id: cartCollector.id, pickup_type: pickupMode, payment_method: payMethod, address_id: selectedAddress?.id || null, items: cartItems.map((i) => ({ commodity_id: i.commodity_id, weight_kg: i.weight_kg })) } });
      try { await api(`/api/transactions/${r.id}/chat`, { method: 'POST', token, body: { message: `Halo, saya pilih jadwal ${sched === 'today' ? 'Hari ini, 14:00–16:00 WIB' : 'Besok, 09:00–11:00 WIB'} (${r.pickup_type === 'jemput' ? 'Jemput ke rumah' : 'Antar Sendiri ke Depo'})${selectedAddress ? ` · Alamat: ${selectedAddress.recipient_name}, ${selectedAddress.full_address}` : ''}. Terima kasih.` } }); } catch {}
      cartRef.current.clear(); cartUndoRef.current.clear(); setCartCollector(null); bumpCart();
      setOk(`Transaksi ${r.id} dibuat — ${r.pickup_type === 'jemput' ? 'Jemput ke Rumah' : 'Antar Sendiri ke Depo'}${r.forced_dropoff ? ' (otomatis, di bawah batas minimal)' : ''}.`);
      await loadTrx(); setView('transaksi');
    } catch (e) { setErr(e.message); }
  };
  const openCollector = async (c) => {
    const d = await api(`/api/collectors/${c.id}`, { token }); setSelectedCollector({ ...d.collector, prices: d.prices, distance_km: d.collector.distance_km ?? c.distance_km }); setDetailWeights({}); setView('detail'); window.scrollTo(0, 0);
  };
  const openTrx = async (id) => { const d = await api(`/api/transactions/${id}`, { token }); setSelectedTrx(d.transaction); setView('trxDetail'); };
  const sendChat = async (msg, imageData = null) => {
    const text = (msg || chatMsg).trim(); if (!text && !imageData) return;
    try { const d = await api(`/api/transactions/${selectedTrx.id}/chat`, { method: 'POST', token, body: { message: text, ...(imageData ? { image_data: imageData } : {}) } }); setSelectedTrx(d.transaction); setChatMsg(''); setPendingPhoto(null); await loadTrx(); } catch (e) { setErr(e.message); }
  };

  const filteredCollectors = useMemo(() => {
    let base = collectors;
    if (pickupOnly) base = base.filter((c) => c.min_pickup_weight_kg <= 5);
    if (catId === 'all') return base;
    const node = flatCats.find((c) => c.id === catId); if (!node) return base;
    const ids = new Set(descendantLeafIds(node));
    return base.filter((c) => (c.prices || []).some((p) => ids.has(p.commodity_id)));
  }, [collectors, catId, flatCats, pickupOnly]);

  const topCats = nestedTree?.children || [];
  const nearestDepo = useMemo(() => collectors.filter((c) => c.distance_km != null).sort((a, b) => a.distance_km - b.distance_km)[0] || null, [collectors]);
  const nearestPath = useMemo(() => {
    if (!graph || !nearestDepo) return [];
    const g = new Graph(); graph.nodes.forEach((n) => g.addNode(n.id, n.label)); graph.edges.forEach((e) => g.addEdge(e.from, e.to, e.weight));
    return g.shortestPath('home', nearestDepo.node_id).path;
  }, [graph, nearestDepo]);
  const topMarketPrices = useMemo(() => {
    const byCommodity = new Map();
    for (const c of collectors) {
      for (const p of (c.prices || [])) {
        const prev = byCommodity.get(p.commodity_id);
        if (!prev || p.price_per_kg > prev.price_per_kg) {
          byCommodity.set(p.commodity_id, {
            commodity_id: p.commodity_id,
            name: p.name,
            price_per_kg: p.price_per_kg,
            collector: c,
          });
        }
      }
    }
    return [...byCommodity.values()].sort((a, b) => b.price_per_kg - a.price_per_kg).slice(0, 4);
  }, [collectors]);

  /* ================= HALAMAN AUTH ================= */
  if (!user || !token) {
    return (
      <MotionConfig reducedMotion="user">
        <AmbientBackground theme={theme} />
        <AuthScreen
          authMode={authMode} setAuthMode={setAuthMode}
          authForm={authForm} setAuthForm={setAuthForm}
          showPw={showPw} setShowPw={setShowPw}
          remember={remember} setRemember={setRemember}
          forgotStep={forgotStep} setForgotStep={setForgotStep}
          forgotEmail={forgotEmail} setForgotEmail={setForgotEmail}
          resetCode={resetCode} setResetCode={setResetCode}
          newPassword={newPassword} setNewPassword={setNewPassword}
          resetInfo={resetInfo} setResetInfo={setResetInfo}
          err={err} setErr={setErr}
          doLogin={doLogin}
          onRegister={async () => { saveAuth(await api('/api/auth/register', { method: 'POST', body: authForm })); }}
          onForgot={async () => {
            const r = await api('/api/auth/forgot-password', { method: 'POST', body: { email: forgotEmail } });
            setErr(`Kode reset Anda: ${r.demo_code} — masukkan di bawah ini (berlaku 15 menit)`);
            setResetInfo('Kode berhasil dibuat — periksa notifikasi di bagian atas layar.');
            setForgotStep(2);
          }}
          onReset={async () => {
            const r = await api('/api/auth/reset-password', { method: 'POST', body: { email: forgotEmail, reset_code: resetCode, new_password: newPassword } });
            setErr(''); setAuthMode('login'); setForgotStep(1); setResetInfo(r.message);
          }}
          theme={theme}
          toggleTheme={toggleTheme}
        />
      </MotionConfig>
    );
  }

  const navItems = user.role === 'collector'
    ? [['collector', 'Dashboard', Store]]
    : user.role === 'admin'
      ? [['admin', 'Admin', ShieldCheck], ['transaksi', 'Transaksi', ReceiptText], ['lab', 'Lab Struktur Data', FlaskConical]]
      : [['beranda', 'Beranda', Home], ['transaksi', 'Transaksi', ReceiptText], ['dompet', 'Dompet', Wallet]];

  return (
    <MotionConfig reducedMotion="user">
      <AmbientBackground theme={theme} />
      <div className="app-root">
        <header className="topbar">
          <div className="logo" style={{ cursor: 'pointer' }} onClick={() => setView(user.role === 'collector' ? 'collector' : user.role === 'admin' ? 'admin' : 'beranda')}>
            <BrandLogo size={38} />
            <span>Sampah<span className="gold">Ku</span></span>
            {user.role === 'collector' && (() => {
              const ph = parseHours(collectors.find((c) => c.id === user.id)?.operational_hours);
              const open = isOpenNow(collectors.find((c) => c.id === user.id)?.operational_hours, nowTick);
              return open
                ? <span className="badge b-ok"><i className="live-dot" /> Buka · s.d. {ph?.end} WIB</span>
                : <span className="badge b-gray">● Tutup · Buka {ph?.start} WIB</span>;
            })()}
          </div>
          <nav className="row hide-mobile">
            {navItems.map(([k, label, Icon]) => {
              const isActive = view === k || (k === 'beranda' && view === 'detail') || (k === 'transaksi' && view === 'trxDetail');
              return (
                <button key={k} className={`navbtn ${isActive ? 'active' : ''}`} onClick={() => setView(k)}>
                  {isActive && <motion.span layoutId="topNavPill" className="nav-pill-bg" transition={{ type: 'spring', stiffness: 360, damping: 30 }} />}
                  <span><Icon size={16} />{label}</span>
                </button>
              );
            })}
          </nav>
          <span style={{ flex: 1 }} />
          {user.role === 'warga' && (
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} className="wallet-chip" onClick={() => setView('dompet')} title="Buka Dompet SampahPay">
              <Wallet size={15} /> {rp(wallet?.balance ?? user.wallet_balance)}
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            className="icon-btn"
            aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={isDark ? 'Tema Terang' : 'Tema Gelap'}
            onClick={toggleTheme}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={theme} initial={{ rotate: -70, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 70, opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }} style={{ display: 'flex' }}>
                {isDark ? <Sun size={18} /> : <Moon size={18} />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <button className="icon-btn hide-mobile" aria-label="Notifikasi" onClick={() => setOk('Semua notifikasi terbaru tampil di halaman Transaksi & Dompet.')} title="Notifikasi"><Bell size={18} /><span className="dot" /></button>
          <span className="avatar-circle" title={`${user.name} (${user.role})`}>{user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
          <button className="btn ghost-green small hide-mobile" onClick={logout}><LogOut size={15} /> Keluar</button>
        </header>

        <main className="wrap wrap-wide">
          {err && <div className="err" onClick={() => setErr('')}><AlertTriangle size={17} /><span>{err}</span></div>}
          {ok && <div className="okmsg" onClick={() => setOk('')}><CheckCircle2 size={17} /><span>{ok}</span></div>}

          <motion.div key={view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>
            {view === 'lab' && user.role === 'admin' && <LabPanel nestedTree={nestedTree} token={token} />}
            {view === 'collector' && user.role === 'collector' && <CollectorPanel token={token} user={user} goDetail={openTrx} isDark={isDark} />}
            {view === 'admin' && user.role === 'admin' && <AdminPanel token={token} nestedTree={nestedTree} reloadCategories={reloadCategories} />}

            {view === 'beranda' && user.role === 'warga' && <>
              <div className="beranda-locbar">
                <div className="row" style={{ gap: 8 }}>
                  <span className="loc-greeting">Halo, {user.name.split(' ')[0]}</span>
                  <span className="loc-sep" aria-hidden="true">·</span>
                  <span className="small muted row" style={{ gap: 5 }}>
                    <MapPin size={14} color="var(--ok)" />
                    {selectedAddress ? `${selectedAddress.label} (${selectedAddress.full_address.split(',').slice(-2).join(',').trim()})` : 'Gubeng, Surabaya'}
                  </span>
                </div>
                <button className="btn secondary small pill" onClick={() => setAddrSheetOpen(true)}><MapPin size={14} /> Ubah Titik</button>
              </div>

              {/* Editorial Split Hero + Live Commodity Price Board */}
              <section className="hero-editorial">
                <div className="hero-copy">
                  <div className="hero-eyebrow">
                    <i className="live-dot" /> SURABAYA · {collectors.length} DEPO AKTIF · RP0 ADMIN
                  </div>
                  <h1>Setor rongsokan ke depo terdekat.</h1>
                  <p className="hero-lead">
                    Bandingkan harga beli kiloan secara terbuka antar pengepul, pilih jemput gratis atau antar sendiri, lalu timbang bersama di lokasi.
                  </p>
                  <div className="hero-actions">
                    {nearestDepo && (
                      <button className="btn pill" onClick={() => openCollector(nearestDepo)}>
                        Setor ke Depo Terdekat <ArrowRight size={16} />
                      </button>
                    )}
                    <button className="btn secondary pill" onClick={() => document.getElementById('hasil-pencarian')?.scrollIntoView({ behavior: 'smooth' })}>
                      Lihat Semua Depo
                    </button>
                  </div>
                  {nearestDepo && (
                    <div className="hero-meta-line">
                      <span>Terdekat: <b>{nearestDepo.depo_name}</b> ({nearestDepo.distance_km?.toFixed(1)} km)</span>
                      <span>·</span>
                      <span>Pencairan langsung ke SampahPay</span>
                    </div>
                  )}
                </div>

                <div className="hero-board" aria-label="Papan harga beli tertinggi hari ini">
                  <div className="hb-head">
                    <span>HARGA BELI TERTINGGI HARI INI</span>
                    <span className="hb-live"><i className="live-dot" /> Katalog Live</span>
                  </div>
                  <div className="hb-list">
                    {topMarketPrices.length === 0 ? (
                      <div className="small muted" style={{ padding: '16px 0' }}>Memuat katalog harga depo…</div>
                    ) : topMarketPrices.map((item) => (
                      <button key={item.commodity_id} type="button" className="hb-row" onClick={() => openCollector(item.collector)}>
                        <span className="hb-ic"><CategoryIcon name={item.name} size={16} /></span>
                        <span className="hb-name">
                          <b>{item.name}</b>
                          <span>{item.collector.depo_name} · {item.collector.distance_km != null ? `${item.collector.distance_km.toFixed(1)} km` : 'Surabaya'}</span>
                        </span>
                        <span className="hb-price">
                          <b className="num">{rp(item.price_per_kg)}</b>
                          <span>/kg</span>
                        </span>
                        <ChevronRight size={15} className="hb-chev" />
                      </button>
                    ))}
                  </div>
                  <div className="hb-foot">
                    <span>Klik komoditas untuk langsung setor ke depo</span>
                    <span>Timbangan digital</span>
                  </div>
                </div>
              </section>

              {/* Toolbar Pencarian & Filter */}
              <div className="market-toolbar">
                <form className="input-icon market-search" onSubmit={(e) => { e.preventDefault(); loadCollectors(); document.getElementById('hasil-pencarian')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); e.currentTarget.querySelector('input')?.blur(); }}>
                  <span className="fi"><Search size={18} /></span>
                  <input style={{ borderRadius: 999, paddingLeft: 46, paddingRight: 56 }} placeholder="Cari pengepul atau depo… (mis. Berkah, Logam, Jelantah)" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari pengepul atau depo" />
                  <button type="submit" className="search-btn" aria-label="Cari sekarang"><Search size={17} /></button>
                </form>

                <div className="row small" style={{ gap: 8 }}>
                  <span className="muted row" style={{ fontWeight: 700, gap: 5, fontSize: 12, letterSpacing: '.04em' }}><ArrowUpDown size={13} /> URUTKAN</span>
                  {[['distance', 'Terdekat', Compass], ['price', 'Harga Tertinggi', TrendingUp], ['rating', 'Rating', Star]].map(([k, l, Icon]) => (
                    <button key={k} className={`chip ${sort === k ? 'active' : ''}`} onClick={() => setSort(k)}><Icon size={14} />{l}</button>
                  ))}
                  <button className={`chip ${pickupOnly ? 'active' : ''}`} onClick={() => setPickupOnly(!pickupOnly)}><Truck size={14} /> Jemput ≤5 kg {pickupOnly && <Check size={14} />}</button>
                </div>

                <div className="row" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: 2 }}>
                  <button className={`chip ${catId === 'all' ? 'active' : ''}`} onClick={() => setCatId('all')}><Recycle size={14} /> Semua Kategori</button>
                  {topCats.map((c) => <button key={c.id} className={`chip ${catId === c.id ? 'active' : ''}`} onClick={() => setCatId(c.id)}><CategoryIcon name={c.name} size={14} /> {c.name}</button>)}
                </div>
              </div>

              {/* Asymmetric 2-Column Marketplace Layout */}
              <div className="beranda-layout">
                <div className="beranda-main">
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                    <div>
                      <h2 id="hasil-pencarian" style={{ margin: 0, fontSize: 23, scrollMarginTop: 90 }}>{filteredCollectors.length} Pengepul di Sekitarmu</h2>
                      <p className="small muted" style={{ margin: '2px 0 0' }}>Diurutkan dengan <b>mergeSort</b> · tampilkan harga tertinggi aktual tiap depo.</p>
                    </div>
                    {(catId !== 'all' || search || pickupOnly) && (
                      <button className="chip" style={{ minHeight: 36, padding: '4px 12px' }} onClick={() => { setCatId('all'); setSearch(''); setPickupOnly(false); }}><X size={14} /> Reset filter</button>
                    )}
                  </div>

                  {loadingCollectors ? (
                    <div className="grid" aria-label="Memuat depo">{[1, 2].map((i) => <div key={i} className="card"><div className="skeleton" style={{ height: 54, width: '70%' }} /><div className="skeleton" style={{ height: 18, marginTop: 12, width: '90%' }} /><div className="skeleton" style={{ height: 18, marginTop: 8, width: '55%' }} /></div>)}</div>
                  ) : filteredCollectors.length === 0 ? (
                    <div className="card empty">Tidak ada depo untuk filter ini.<br /><button className="btn secondary small pill" style={{ marginTop: 12 }} onClick={() => { setCatId('all'); setSearch(''); setPickupOnly(false); }}>Lihat semua depo</button></div>
                  ) : (
                    <div className="depo-list">
                      {filteredCollectors.map((c, ci) => {
                        const ph = parseHours(c.operational_hours);
                        const open = isOpenNow(c.operational_hours, nowTick);
                        const top3 = [...(c.prices || [])].sort((a, b) => b.price_per_kg - a.price_per_kg).slice(0, 3);
                        const extraCount = Math.max(0, (c.prices?.length || 0) - 3);
                        return (
                          <motion.article
                            key={c.id}
                            className="card depo-card"
                            onClick={() => openCollector(c)}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.24, delay: Math.min(ci * 0.05, 0.2) }}
                          >
                            <div className="depo-top">
                              <div className="thumb-tile"><CategoryIcon name={c.depo_name} size={24} /></div>
                              <div className="depo-title-col">
                                <div className="row" style={{ gap: 7 }}>
                                  <h3 className="depo-name">{c.depo_name}</h3>
                                  {!!c.is_verified && <span className="depo-verified" title="Mitra Terverifikasi"><ShieldCheck size={15} /></span>}
                                  {ci === 0 && sort === 'price' && <span className="badge b-gold"><Award size={12} /> Tertinggi</span>}
                                </div>
                                <div className="depo-sub">
                                  <span className="depo-rating"><Star size={13} fill="currentColor" /> {c.rating}</span>
                                  <span>·</span>
                                  <span className={open ? 'depo-open' : 'muted'}>{open ? `Buka s.d. ${ph?.end} WIB` : `Tutup · Buka ${ph?.start}`}</span>
                                  <span>·</span>
                                  <span>{c.verified_timbangan_iot ? 'Timbangan digital' : 'Timbangan di lokasi'}</span>
                                </div>
                              </div>
                              <div className="depo-dist">
                                <b className="num">{c.distance_km != null ? `${c.distance_km.toFixed(1)} km` : '—'}</b>
                                <span>rute Dijkstra</span>
                              </div>
                            </div>

                            <div className="depo-price-tags">
                              {top3.map((p) => (
                                <div key={p.commodity_id} className="depo-price-item">
                                  <span>{p.name}</span>
                                  <b className="num">{rp(p.price_per_kg)}<small>/kg</small></b>
                                </div>
                              ))}
                              {extraCount > 0 && <div className="depo-price-more">+{extraCount} lainnya</div>}
                            </div>

                            <div className="depo-foot">
                              <div className="depo-terms">
                                <span><Truck size={14} /> Jemput gratis min. <b>{c.min_pickup_weight_kg} kg</b></span>
                                <span><Clock size={14} /> {c.operational_hours} WIB</span>
                              </div>
                              <button type="button" className="btn small pill" onClick={(e) => { e.stopPropagation(); openCollector(c); }}>
                                Lihat &amp; Setor <ArrowRight size={15} />
                              </button>
                            </div>
                          </motion.article>
                        );
                      })}
                    </div>
                  )}
                </div>

                <aside className="beranda-aside">
                  <section className="card aside-map-card">
                    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                      <span className="row" style={{ gap: 7, fontWeight: 700, fontSize: 14.5 }}><Route size={16} color="var(--ok)" /> Peta &amp; Rute Terpendek</span>
                      <span className="badge b-ok"><i className="live-dot" /> Dijkstra</span>
                    </div>
                    <GraphSVG graph={graph} highlight={nearestPath} dark={isDark} />
                    <div className="aside-route-foot">
                      <div>
                        <div className="small muted">Jalur terpendek ke <b>{nearestDepo?.depo_name || 'depo terdekat'}</b></div>
                        <div className="route-nodes">{nearestPath.join(' → ') || '—'}</div>
                      </div>
                      {nearestDepo && (
                        <button className="btn secondary small pill" onClick={() => openCollector(nearestDepo)}>Buka Depo</button>
                      )}
                    </div>
                  </section>

                  <section className="card aside-note">
                    <div className="aside-note-head">STANDAR TRANSAKSI SAMPAHKU</div>
                    <div className="aside-note-row">
                      <Scale size={16} />
                      <div><b>Timbangan Digital Bersama</b><span>Berat diverifikasi di lokasi sebelum nota diterbitkan.</span></div>
                    </div>
                    <div className="aside-note-row">
                      <Truck size={16} />
                      <div><b>Jemput Gratis Sesuai Batas</b><span>Di bawah batas minimal tetap bisa antar sendiri ke depo.</span></div>
                    </div>
                    <div className="aside-note-row">
                      <ShieldCheck size={16} />
                      <div><b>Pencairan Rp0 Admin</b><span>Total hasil timbang masuk utuh ke SampahPay atau tunai.</span></div>
                    </div>
                  </section>
                </aside>
              </div>
            </>}

            {view === 'detail' && selectedCollector && (
              <div className="desktop-2col">
                <button className="btn secondary small pill span2" style={{ justifySelf: 'start' }} onClick={() => setView('beranda')}><ArrowLeft size={15} /> Beranda</button>
                <div className="detail-banner span2">
                  <div className="banner-orb"><CategoryIcon name={selectedCollector.depo_name} size={46} /></div>
                  {(() => {
                    const ph = parseHours(selectedCollector.operational_hours); const open = isOpenNow(selectedCollector.operational_hours, nowTick);
                    return <span className="badge" style={{ background: 'rgba(255,255,255,.94)', color: open ? '#15803D' : '#64748B' }}>{open ? `● Buka Sekarang · s.d. ${ph?.end} WIB` : `● Tutup · Buka ${ph?.start} WIB`}</span>;
                  })()}
                  <h2 style={{ color: '#fff', margin: '12px 0 6px', fontSize: 28 }}>{selectedCollector.depo_name}</h2>
                  <p style={{ margin: 0, color: '#D4EBDD' }} className="row">
                    <span><Star size={14} fill="#F59E0B" color="#F59E0B" style={{ marginRight: 3 }} /><b>{selectedCollector.rating}</b> ({180 + (selectedCollector.id || 0) * 37} ulasan)</span>
                    <span>· <MapPin size={14} style={{ marginRight: 3 }} />{selectedCollector.distance_km != null ? selectedCollector.distance_km.toFixed(1) + ' km' : '—'} dari rumahmu</span>
                  </p>
                  {!!selectedCollector.is_verified && <span className="badge b-gold" style={{ marginTop: 12 }}><ShieldCheck size={13} /> Mitra Terverifikasi SampahKu</span>}
                </div>

                <div className="info3 span2" style={{ margin: 0 }}>
                  <div className="mini"><span className="icon-tile green"><Truck size={20} /></span><b>Armada Lengkap</b><span className="small muted">Pickup &amp; motor</span></div>
                  <div className="mini"><span className="icon-tile green"><Scale size={20} /></span><b>Tera Digital</b><span className="small muted">Timbang transparan</span></div>
                  <div className="mini"><span className="icon-tile green"><Compass size={20} /></span><b>Gratis Jemput</b><span className="small muted">Min. {selectedCollector.min_pickup_weight_kg} kg</span></div>
                </div>

                {selectedCollector.prices.length > 0 && (
                  <div className="info-alert span2" style={{ margin: 0 }}>
                    <CheckCircle2 size={22} />
                    <span><b>Penawaran Kompetitif</b><br /><span className="small">Pengepul ini membayar hingga <b>{rp(Math.max(...selectedCollector.prices.map((p) => p.price_per_kg)))}/kg</b> untuk komoditas bernilai tinggi hari ini.</span></span>
                  </div>
                )}

                <div className="card span2">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Katalog Harga Beli</h3><span className="badge b-gold">Update hari ini</span></div>
                  <p className="small muted" style={{ margin: '4px 0 8px' }}>Atur perkiraan berat tiap komoditas dengan stepper − / +, lalu tambahkan ke keranjang.</p>
                  {selectedCollector.prices.map((p, i) => (
                    <div key={p.commodity_id} className={i === 0 ? 'price-row row-highlight' : 'price-row'}>
                      <span className="icon-tile green"><CategoryIcon name={p.name} size={20} /></span>
                      <span style={{ flex: 1 }}><b>{p.name}</b> {i === 0 && <span className="badge b-gold">Populer</span>}<br /><span className="muted small">Kering &amp; bersih dari kontaminasi</span></span>
                      <span style={{ textAlign: 'right' }}><span className="amount" style={{ fontSize: 20 }}>{rp(p.price_per_kg)}</span><span className="small muted"> /kg</span></span>
                      <WeightStepper value={detailWeights[p.commodity_id]} onChange={(v) => setDetailWeights((prev) => ({ ...prev, [p.commodity_id]: v }))} />
                      <button className="btn small pill" onClick={() => addToCart(selectedCollector, p, detailWeights[p.commodity_id])}><Plus size={15} /> Keranjang</button>
                    </div>
                  ))}
                  {nestedTree && <p className="small muted" style={{ marginBottom: 0 }}>Pohon kategori: <b>{Tree.fromNested(nestedTree).countNodes()} node</b> · tinggi {Tree.fromNested(nestedTree).height()} (rekursif)</p>}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Lokasi Depo <span className="small muted">· {selectedCollector.distance_km != null ? selectedCollector.distance_km.toFixed(1) + ' km (Dijkstra)' : '—'}</span></h3>
                  <GraphSVG graph={graph} dark={isDark} highlight={selectedCollector.node_id && graph ? (() => { const g = new Graph(); graph.nodes.forEach((n) => g.addNode(n.id, n.label)); graph.edges.forEach((e) => g.addEdge(e.from, e.to, e.weight)); return g.shortestPath('home', selectedCollector.node_id).path; })() : []} />
                  <p className="small" style={{ margin: '10px 0' }}><b>Alamat Depo</b><br />Jl. Dharmawangsa No. 45, Kec. Gubeng, Kota Surabaya, Jawa Timur (alamat demo)</p>
                  <a className="btn secondary pill small" style={{ width: '100%' }} href={`https://maps.google.com/?q=${encodeURIComponent(selectedCollector.depo_name + ' Surabaya')}`} target="_blank" rel="noreferrer"><Navigation size={15} /> Buka Petunjuk Arah</a>
                </div>

                <div className="card">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Ulasan Warga</h3><span className="small" style={{ color: 'var(--ok)', fontWeight: 700 }}>{selectedCollector.rating} / 5.0</span></div>
                  <div style={{ background: 'var(--bg-softer)', border: '1px solid var(--border-soft)', borderRadius: 14, padding: '12px 14px', marginTop: 12 }}>
                    <div className="row"><span className="avatar-circle" style={{ width: 36, height: 36, fontSize: 13 }}>DR</span><span><b>Dian Rahmawati</b><br /><span className="small muted">Setor Kardus 32 kg · 2 hari lalu</span></span><span style={{ marginLeft: 'auto', color: '#D97706' }}>★★★★★</span></div>
                    <p className="small" style={{ margin: '8px 0 0' }}>“Timbangan pas dan jujur. Begitu penimbangan selesai, saldo langsung masuk ke SampahPay tanpa potongan.”</p>
                  </div>
                </div>

                <div className="card span2">
                  <h3 style={{ marginTop: 0 }}>Ketentuan &amp; Syarat Transaksi</h3>
                  {['Sampah dipilah dan diikat rapi dalam keadaan kering.', 'Penimbangan dilakukan bersama dengan timbangan digital resmi.', 'Pencairan saldo via SampahPay atau tunai tanpa potongan biaya admin.'].map((t) => (
                    <p key={t} className="small row" style={{ margin: '8px 0' }}><CheckCircle2 size={15} color="var(--ok)" /> {t}</p>
                  ))}
                </div>

                <div className="sticky-bar span2">
                  <span><span className="small muted">Estimasi keranjang</span><br /><b className="amount">{cartItems.length ? rp(cartTotal) : rp(selectedCollector.prices[0]?.price_per_kg || 0)}<span className="small muted"> {cartItems.length ? `· ${cartWeight.toFixed(1)} kg` : '· mulai /kg'}</span></b></span>
                  <button className="btn pill" onClick={() => setView(cartItems.length ? 'keranjang' : 'beranda')}>{cartItems.length ? <>Ke Keranjang <ArrowRight size={16} /></> : <>Pilih Pengepul <ArrowRight size={16} /></>}</button>
                </div>
              </div>
            )}

            {view === 'keranjang' && (
              <div className="desktop-2col">
                <button className="btn secondary small pill span2" style={{ justifySelf: 'start' }} onClick={() => setView('beranda')}><ArrowLeft size={15} /> Ubah Pilihan Pengepul</button>
                <h2 className="span2" style={{ margin: '2px 0 4px' }}>Keranjang &amp; Checkout</h2>
                <div className="steps-head span2"><span className="seg on"><span className="bar" style={{ display: 'block' }} /><span className="lbl">1. Input Sampah</span></span><span className="seg on"><span className="bar" style={{ display: 'block' }} /><span className="lbl">2. Tinjau &amp; Jadwal</span></span><span className="seg"><span className="bar" style={{ display: 'block' }} /><span className="lbl">3. Selesai</span></span></div>

                {cartItems.length === 0 ? (
                  <div className="card empty span2">Keranjang masih kosong.<br />Pilih depo dari beranda, atur berat dengan stepper, lalu klik “+ Keranjang”.<br /><button className="btn pill" style={{ marginTop: 12 }} onClick={() => setView('beranda')}>Cari Depo Terdekat</button></div>
                ) : <>
                  <div className="card span2 addr-top-card">
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span className="small muted row" style={{ fontWeight: 700, letterSpacing: '.04em' }}><MapPin size={14} color="var(--ok)" /> ALAMAT PENJEMPUTAN</span>
                      <button type="button" className="switch-btn" onClick={() => setAddrSheetOpen(true)}>{addresses.length ? 'Gunakan Alamat Lain' : 'Tambah Alamat'}</button>
                    </div>
                    {selectedAddress ? (
                      <div style={{ marginTop: 10 }}>
                        <span className="row"><b style={{ fontSize: 16 }}>{selectedAddress.recipient_name}</b><span className="small muted">{selectedAddress.phone || ''}</span><span className="badge b-gold">{selectedAddress.label || 'Rumah'}{selectedAddress.is_main === 1 ? ' · Utama' : ''}</span></span>
                        <p className="small" style={{ margin: '8px 0 0' }}>{selectedAddress.full_address}</p>
                        <p className="small muted" style={{ margin: '4px 0 0' }}>Titik penjemputan: {nodeLabel(selectedAddress.node_id)}{selectedAddress.note ? ` · ${selectedAddress.note}` : ''}</p>
                        <div className="addr-dash" aria-hidden="true" />
                      </div>
                    ) : (
                      <p className="small muted" style={{ margin: '10px 0 0' }}>Belum ada alamat. <button type="button" className="switch-btn" onClick={() => setAddrSheetOpen(true)}>Tambah alamat penjemputan →</button></p>
                    )}
                  </div>

                  <div className="card span2">
                    <div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted" style={{ fontWeight: 700 }}>MITRA DEPO TERPILIH</span>{!!cartCollector?.is_verified && <span className="badge b-ok"><ShieldCheck size={13} /> Terverifikasi</span>}</div>
                    <div className="row" style={{ marginTop: 10 }}>
                      <span className="thumb-tile"><CategoryIcon name={cartCollector?.depo_name} size={24} /></span>
                      <span style={{ flex: 1 }}><b style={{ fontSize: 17 }}>{cartCollector?.depo_name}</b><br /><span className="small muted"><Star size={13} fill="#D97706" color="#D97706" style={{ marginRight: 2 }} />{cartCollector?.rating} · {cartCollector?.distance_km != null ? cartCollector.distance_km.toFixed(1) + ' km (Dijkstra)' : 'Surabaya'}</span></span>
                      <button className="btn secondary small pill" onClick={() => setView('beranda')}>Ganti</button>
                    </div>
                  </div>

                  <div className="card span2">
                    <div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted" style={{ fontWeight: 700 }}>DETAIL SAMPAH DIJUAL (LinkedList)</span><span className="badge b-gray">{cartItems.length} Item</span></div>
                    {cartItems.map((it, idx) => (
                      <div key={idx} className="price-row">
                        <span className="icon-tile green"><CategoryIcon name={it.name} size={20} /></span>
                        <span style={{ flex: 1 }}><b>{it.name}</b><br /><span className="muted small">Harga {rp(it.price_per_kg)}/kg · node #{idx}</span></span>
                        <WeightStepper value={it.weight_kg} onChange={(v) => { const cur = cartRef.current.getAt(idx); if (cur) cartRef.current.update(idx, { ...cur, weight_kg: Number(v) || 0 }); bumpCart(); }} />
                        <span style={{ minWidth: 92, textAlign: 'right' }}><b>{rp(it.weight_kg * it.price_per_kg)}</b><br /><button className="small" style={{ background: 'none', border: 'none', color: 'var(--bad)', fontWeight: 700 }} onClick={() => deleteCartItem(idx)}>Hapus</button></span>
                      </div>
                    ))}
                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
                      <button className="btn ghost-green small pill" onClick={undoCart}><Undo2 size={15} /> Urungkan hapus (Stack)</button>
                      <span className="small">Berat total <b>{cartWeight.toFixed(1)} kg</b></span>
                    </div>
                    <div className="soft-banner" style={{ marginTop: 12 }}>
                      {pickupMode === 'jemput' ? <Truck size={18} color="var(--ok)" /> : <AlertTriangle size={18} color="var(--warn)" />}
                      <span className="small">{pickupMode === 'jemput' ? `${cartWeight.toFixed(1)} kg ≥ batas ${minPickup} kg — opsi Jemput ke Rumah tersedia gratis.` : `Berat ${cartWeight.toFixed(1)} kg di bawah batas jemput ${minPickup} kg — pilih Antar Sendiri ke Depo atau tambah beratnya.`}</span>
                    </div>
                  </div>

                  <div className="card">
                    <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Metode Serah-Terima</h3><span className="badge b-ok">Gratis</span></div>
                    {pickupMode === 'jemput' && !selectedAddress && <div className="addr-empty" style={{ marginTop: 10 }}>Belum ada alamat penjemputan — <button type="button" className="switch-btn" onClick={() => setAddrSheetOpen(true)}>tambah alamat</button> dulu ya.</div>}
                    <div className="grid" style={{ marginTop: 12 }}>
                      <button type="button" className={`method-card ${pickupMode === 'jemput' ? 'selected' : ''}`} disabled={cartWeight < minPickup} onClick={() => setPickupChoice('jemput')}>
                        <span className="radio-dot">{pickupMode === 'jemput' && <Check size={13} strokeWidth={3} />}</span>
                        <span><b>Jemput ke Rumah</b> <span className="badge b-ok">Gratis</span><br /><span className="small muted">{cartWeight < minPickup ? `Minimal ${minPickup} kg (saat ini ${cartWeight.toFixed(1)} kg).` : 'Armada kolektor siap menjemput sesuai jadwal'}</span></span>
                      </button>
                      <button type="button" className={`method-card ${pickupMode === 'antar' ? 'selected' : ''}`} onClick={() => setPickupChoice('antar')}>
                        <span className="radio-dot">{pickupMode === 'antar' && <Check size={13} strokeWidth={3} />}</span>
                        <span><b>Antar Sendiri ke Depo</b><br /><span className="small muted">Datang langsung ke depo pada jam operasional</span></span>
                      </button>
                    </div>
                    <p className="small muted" style={{ fontWeight: 700, margin: '16px 0 8px' }}>Pilih Jadwal</p>
                    <div className="grid">
                      <button type="button" className={`method-card ${sched === 'today' ? 'selected' : ''}`} onClick={() => setSched('today')}><span className="radio-dot">{sched === 'today' && <Check size={13} strokeWidth={3} />}</span><span><b>Hari Ini, 14:00 – 16:00 WIB</b> <span className="badge b-ok">Rekomendasi</span><br /><span className="small muted">Penjemputan terdekat hari ini</span></span></button>
                      <button type="button" className={`method-card ${sched === 'tomorrow' ? 'selected' : ''}`} onClick={() => setSched('tomorrow')}><span className="radio-dot">{sched === 'tomorrow' && <Check size={13} strokeWidth={3} />}</span><span><b>Besok Pagi, 09:00 – 11:00 WIB</b><br /><span className="small muted">Penjemputan terjadwal besok</span></span></button>
                    </div>
                  </div>

                  <div className="card">
                    <h3 style={{ marginTop: 0 }}>Penerimaan Hasil Jual</h3>
                    <div className="grid" style={{ marginTop: 12 }}>
                      <button type="button" className={`method-card ${payMethod === 'sampahpay' ? 'selected' : ''}`} onClick={() => setPayMethod('sampahpay')}><span className="radio-dot">{payMethod === 'sampahpay' && <Check size={13} strokeWidth={3} />}</span><span><b>Saldo Dompet SampahPay</b> <span className="badge b-ok">Instan</span><br /><span className="small muted">Masuk otomatis setelah penimbangan selesai tanpa potongan.</span></span></button>
                      <button type="button" className={`method-card ${payMethod === 'cash' ? 'selected' : ''}`} onClick={() => setPayMethod('cash')}><span className="radio-dot">{payMethod === 'cash' && <Check size={13} strokeWidth={3} />}</span><span><b>Tunai di Lokasi</b><br /><span className="small muted">Dibayar tunai saat serah-terima di tempat.</span></span></button>
                    </div>
                  </div>

                  <div className="card span2">
                    <h3 style={{ marginTop: 0 }}>Rincian Perhitungan Estimasi</h3>
                    <div className="price-row"><span>Estimasi Sampah ({cartWeight.toFixed(1)} kg)</span><b>{rp(cartTotal)}</b></div>
                    <div className="price-row"><span>Biaya Layanan Jemput</span><span><s className="muted small">Rp10.000</s> <b style={{ color: 'var(--ok)' }}>Gratis</b></span></div>
                    <div className="price-row"><span>Biaya Platform SampahKu</span><b style={{ color: 'var(--ok)' }}>Rp0</b></div>
                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}><span><b>Total Estimasi Diterima</b><br /><span className="small muted">Nilai akhir mengikuti hasil timbangan digital</span></span><span className="amount">{rp(cartTotal)}</span></div>
                    <div className="info-alert" style={{ margin: '12px 0' }}><Leaf size={20} /><span className="small"><b>Dampak Lingkungan Anda</b><br />Menghemat ±{(cartWeight * 0.8).toFixed(1)} kg CO₂e dan ±{Math.round(cartWeight * 2)} liter air dari daur ulang ini.</span></div>
                    <label className="row small" style={{ alignItems: 'flex-start' }}><input type="checkbox" checked={agreeTerms} onChange={(e) => setAgreeTerms(e.target.checked)} /><span>Saya menyetujui ketentuan penimbangan transparan dan penjemputan SampahKu.</span></label>
                    <button className="btn pill" style={{ width: '100%', fontSize: 15.5, marginTop: 14 }} disabled={!agreeTerms} onClick={checkout}>Konfirmasi &amp; Kirim Pesanan <ArrowRight size={16} /></button>
                  </div>
                </>}
              </div>
            )}

            {view === 'transaksi' && <>
              <h2>Transaksi Saya</h2>
              {trxList.length === 0 ? (
                <div className="card empty">Belum ada transaksi.<br />Mulai setor sampah pertamamu dari beranda.<br /><button className="btn pill" style={{ marginTop: 12 }} onClick={() => setView('beranda')}>Mulai dari Beranda</button></div>
              ) : (
                <div className="grid grid2">
                  {trxList.map((t) => (
                    <article key={t.id} className="card collector-card" onClick={() => openTrx(t.id)}>
                      <div className="row">
                        <span className="thumb-tile" style={{ width: 50, height: 50 }}>{t.pickup_type === 'jemput' ? <Truck size={22} /> : <Store size={22} />}</span>
                        <span style={{ flex: 1 }}>
                          <b>{t.id}</b> <span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span><br />
                          <span className="small muted">{t.pickup_type === 'jemput' ? 'Jemput ke rumah' : 'Antar Sendiri'} · est. {t.estimated_weight} kg{t.verified_weight ? ` → ${t.verified_weight} kg` : ''} · {t.payment_method === 'sampahpay' ? 'SampahPay' : 'Tunai'}</span>
                        </span>
                        {t.total_amount_rp ? <span className="amount" style={{ fontSize: 19 }}>{rp(t.total_amount_rp)}</span> : <span className="badge b-amber">Menunggu timbang</span>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>}

            {view === 'trxDetail' && selectedTrx && (
              <div className="desktop-2col">
                <button className="btn secondary small pill span2" style={{ justifySelf: 'start' }} onClick={() => setView(user.role === 'collector' ? 'collector' : 'transaksi')}><ArrowLeft size={15} /> Kembali</button>
                <div className="card span2" style={{ background: 'linear-gradient(128deg,#041F17,#0B3D2E 58%,#14532D)', color: '#fff', border: '1px solid rgba(201,169,97,.5)' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="badge b-ok">{selectedTrx.status === 'on_the_way' ? '● Armada Menuju Lokasi' : statusLabel(selectedTrx.status)}</span>
                    <span className="small" style={{ color: '#EFE2BC' }}>#{selectedTrx.id} · {new Date(selectedTrx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  </div>
                  <h2 style={{ color: '#fff', margin: '12px 0 4px', fontSize: 25 }}>{statusLabel(selectedTrx.status)}</h2>
                  <p className="small" style={{ margin: 0, color: '#D4EBDD' }}>{selectedTrx.status === 'completed' ? 'Selesai — transaksi telah diverifikasi' : 'Ikuti progres penjemputan & penimbangan di bawah'} · {selectedTrx.collector_name}</p>
                </div>

                <div className="card span2" style={{ padding: 14 }}>
                  <GraphSVG graph={graph} dark={isDark} highlight={(() => { const colNode = collectors.find((c) => c.id === selectedTrx.collector_id)?.node_id; if (!colNode || !graph) return []; const g = new Graph(); graph.nodes.forEach((n) => g.addNode(n.id, n.label)); graph.edges.forEach((e) => g.addEdge(e.from, e.to, e.weight)); return g.shortestPath(colNode, 'home').path; })()} />
                  <div className="row" style={{ justifyContent: 'space-between', padding: '8px 4px 0' }}><span className="small muted">Rute terpendek depo → rumah Anda (Dijkstra)</span><span className="badge b-primary">{selectedTrx.pickup_type === 'jemput' ? 'Jemput ke Rumah' : 'Antar Sendiri'}</span></div>
                </div>

                <div className="card">
                  <div className="row">
                    <span className="avatar-circle">{((user.role === 'collector' ? selectedTrx.seller_name : selectedTrx.collector_name) || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                    <span style={{ flex: 1 }}><b>{user.role === 'collector' ? selectedTrx.seller_name : selectedTrx.collector_name}</b><br /><span className="small muted">{user.role === 'collector' ? 'Warga Penjual' : 'Mitra Pengepul · Timbangan Digital'}</span></span>
                    {user.role === 'collector' ? <span className={`badge ${statusBadge(selectedTrx.status)}`}>{statusLabel(selectedTrx.status)}</span> : <span className="badge b-gold">★ {collectors.find((c) => c.id === selectedTrx.collector_id)?.rating || '4.8'}</span>}
                  </div>
                  <div className="row" style={{ marginTop: 14 }}>
                    <a className="btn secondary pill small" style={{ flex: 1 }} href="tel:+6281200000010"><Phone size={15} /> Telepon {user.role === 'collector' ? 'Warga' : 'Depo'}</a>
                    <a className="btn pill small" style={{ flex: 1 }} href="#chat-koordinasi"><MessageSquare size={15} /> Chat {user.role === 'collector' ? 'Warga' : 'Mitra'}</a>
                  </div>
                  {selectedTrx.pickup_address_text && <p className="small" style={{ margin: '12px 0 0' }}><MapPin size={14} color="var(--ok)" style={{ marginRight: 4 }} /><b>Alamat:</b> {selectedTrx.pickup_address_text}</p>}
                  <p className="small muted" style={{ margin: '6px 0 0' }}>Penjual: <b>{selectedTrx.seller_name}</b> · Pengepul: <b>{selectedTrx.collector_name}</b> · Pembayaran: <b>{selectedTrx.payment_method === 'sampahpay' ? 'SampahPay' : 'Tunai'}</b></p>
                </div>

                <div className="card">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Progres Transaksi</h3><span className="badge b-gray">Langkah {Math.max(1, STATUS.findIndex((s) => s[0] === selectedTrx.status) + 1)} / 5</span></div>
                  <Stepper status={selectedTrx.status} />
                  <h3 style={{ margin: '16px 0 6px' }}>Rincian Komoditas <span className="badge b-gray">{selectedTrx.items.length}</span></h3>
                  {selectedTrx.items.map((it) => (
                    <div key={it.id} className="price-row">
                      <span className="icon-tile green"><CategoryIcon name={it.commodity_name} size={18} /></span>
                      <span style={{ flex: 1 }}><b>{it.commodity_name}</b><br /><span className="muted small">Estimasi: {it.qty_kg_est} kg{it.qty_kg_verified ? ` · Terverifikasi: ${it.qty_kg_verified} kg` : ''}</span></span>
                      <span className="small">{rp(it.price_per_kg)} /kg</span>
                    </div>
                  ))}
                  <div className="price-row"><span>Biaya Penjemputan</span><b style={{ color: 'var(--ok)' }}>GRATIS</b></div>
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}><span><b>{selectedTrx.status === 'completed' ? 'Total Diterima' : 'Perkiraan Penerimaan'}</b></span><span className="amount">{rp(selectedTrx.total_amount_rp || Math.round(trxEstTotal))}</span></div>

                  {selectedTrx.status === 'completed' && (
                    <div className="receipt">
                      <b className="row" style={{ gap: 6 }}><ReceiptText size={16} /> Struk / Bukti Timbang Digital</b>
                      <div className="price-row"><span>Estimasi awal</span><span>{selectedTrx.estimated_weight} kg · ±{rp(Math.round(trxEstTotal))}</span></div>
                      <div className="price-row"><span>Berat <b>terverifikasi</b></span><b>{selectedTrx.verified_weight} kg</b></div>
                      <div className="price-row"><span>Total dibayar ({selectedTrx.payment_method})</span><b style={{ color: 'var(--ok)', fontSize: 19 }}>{rp(selectedTrx.total_amount_rp)}</b></div>
                      <p className="small muted" style={{ marginBottom: 0 }}>Pembayaran selalu dihitung dari hasil timbangan aktual di lokasi tanpa potongan.</p>
                    </div>
                  )}

                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                    <button className="btn secondary small pill" onClick={async () => { const txt = `Lacak pesanan SampahKu ${selectedTrx.id}: ${statusLabel(selectedTrx.status)}`; if (navigator.share) { try { await navigator.share({ title: 'Pelacakan SampahKu', text: txt }); } catch {} } else { await navigator.clipboard?.writeText(txt); setOk('Link pelacakan disalin.'); } }}><Share2 size={14} /> Bagikan</button>
                    {user.role === 'warga' && ['submitted', 'accepted'].includes(selectedTrx.status) && (
                      <button className="small" style={{ background: 'none', border: 'none', color: 'var(--bad)', fontWeight: 700 }} onClick={async () => { try { await api(`/api/transactions/${selectedTrx.id}/status`, { method: 'POST', token, body: { status: 'cancelled' } }); setOk('Transaksi dibatalkan.'); openTrx(selectedTrx.id); loadTrx(); } catch (e) { setErr(e.message); } }}>Batalkan Pesanan</button>
                    )}
                  </div>
                </div>

                <div className="card span2" id="chat-koordinasi">
                  <div className="row">
                    <span className="avatar-circle">{((user.role === 'collector' ? selectedTrx.seller_name : selectedTrx.collector_name) || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                    <span style={{ flex: 1 }}><b>{user.role === 'collector' ? selectedTrx.seller_name : selectedTrx.collector_name}</b><br /><span className="small" style={{ color: 'var(--ok)', fontWeight: 700 }}><i className="live-dot" /> Online</span> <span className="small muted">· Chat Koordinasi (LinkedList)</span></span>
                    <a className="icon-btn" href="tel:+6281200000010" aria-label="Telepon" style={{ textDecoration: 'none' }}><Phone size={17} /></a>
                    <button className="icon-btn" aria-label="Info transaksi" onClick={() => setOk(`#${selectedTrx.id} · ${selectedTrx.estimated_weight} kg · ${statusLabel(selectedTrx.status)}`)}><Info size={17} /></button>
                  </div>
                  <div style={{ textAlign: 'center' }}><span className="date-pill">Hari ini</span></div>
                  <div>
                    {(selectedTrx.chat || []).map((m) => (
                      <div key={m.id} className={`bubble ${m.sender_id === user.id ? 'me' : 'them'}`}>
                        {m.image_data && <img className="chat-photo" src={m.image_data} alt="Foto patokan dari chat" />}
                        {m.message}
                        <div className="meta">{new Date(m.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === user.id ? ' ✓✓' : ''}</div>
                      </div>
                    ))}
                    {(selectedTrx.chat || []).length === 0 && <p className="muted small" style={{ textAlign: 'center' }}>Belum ada pesan — mulai dengan quick reply di bawah ya.</p>}
                  </div>
                  <div className="row" style={{ margin: '10px 0', flexWrap: 'nowrap', overflowX: 'auto' }}>
                    {(user.role === 'collector'
                      ? ['Siap, saya berangkat sekarang', 'Sudah di dekat lokasi', 'Sampahnya disiapkan di depan ya', 'Timbangan siap']
                      : ['Sudah siap di depan', 'Timbangan ready?', 'Bisa minta perkiraan waktu tiba?', 'Terima kasih, hati-hati di jalan']).map((q) => <button key={q} className="chip" style={{ minHeight: 38 }} onClick={() => sendChat(q)}>{q}</button>)}
                  </div>
                  {pendingPhoto && (
                    <div className="photo-preview">
                      <img src={pendingPhoto} alt="Pratinjau foto" />
                      <span style={{ flex: 1 }}><b>Foto siap dikirim</b><br /><span className="small muted">Tambahkan keterangan lalu kirim.</span></span>
                      <button className="btn small pill" onClick={() => sendChat(chatMsg || 'Foto patokan rumah', pendingPhoto)}>Kirim Foto</button>
                      <button className="btn secondary small pill" onClick={() => setPendingPhoto(null)}>Batal</button>
                    </div>
                  )}
                  <input ref={camFileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPickPhoto} />
                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                    <button className="icon-btn" aria-label="Buka kamera atau lampirkan foto" title="Ambil foto patokan" onClick={openCamera}><Camera size={18} /></button>
                    <input style={{ flex: 1, borderRadius: 999 }} placeholder={user.role === 'collector' ? 'Balas pesan dari warga…' : 'Ketik pesan koordinasi penjemputan…'} value={chatMsg} onChange={(e) => setChatMsg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendChat()} />
                    <button className="btn pill" style={{ borderRadius: '50%', width: 48, height: 48, minWidth: 48, padding: 0 }} aria-label="Kirim pesan" onClick={() => sendChat()}><Send size={18} /></button>
                  </div>
                  <AnimatePresence>
                    {camOpen && (
                      <motion.div className="addr-overlay" onClick={stopCam} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <div className="cam-box" onClick={(e) => e.stopPropagation()}>
                          <div className="row" style={{ justifyContent: 'space-between' }}><h3 className="row" style={{ margin: 0 }}><Camera size={18} /> Kamera</h3><button className="icon-btn" aria-label="Tutup kamera" onClick={stopCam}><X size={18} /></button></div>
                          <video ref={videoRef} autoPlay playsInline muted className="cam-video" />
                          <p className="small muted" style={{ margin: '0 0 12px' }}>Arahkan kamera ke titik penjemputan / patokan rumah, lalu ambil foto.</p>
                          <div className="row"><button className="btn pill" style={{ flex: 1 }} onClick={capturePhoto}><Camera size={16} /> Ambil Foto</button><button className="btn secondary pill" onClick={() => { stopCam(); camFileRef.current?.click(); }}><ImageIcon size={16} /> Pilih Galeri</button></div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {view === 'dompet' && user.role === 'warga' && (
              <div className="desktop-2col">
                <div className="row span2" style={{ justifyContent: 'space-between' }}>
                  <div><h2 style={{ margin: 0 }}>Profil &amp; SampahPay</h2><p className="small muted" style={{ margin: '2px 0 0' }}>Dompet digital &amp; pengaturan akun Anda</p></div>
                  <span className="row">
                    <button className="icon-btn" aria-label="Notifikasi" onClick={() => setOk('Tidak ada notifikasi baru.')}><Bell size={18} /></button>
                    <button className="icon-btn" aria-label="Pengaturan" onClick={() => document.getElementById('menu-pengaturan')?.scrollIntoView({ behavior: 'smooth' })}><Settings size={18} /></button>
                  </span>
                </div>

                <div className="card span2">
                  <div className="row">
                    <span className="avatar-circle" style={{ width: 56, height: 56, fontSize: 19 }}>{user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
                    <span style={{ flex: 1 }}>
                      <b style={{ fontSize: 18 }}>{user.name}</b> <span className="badge b-ok"><ShieldCheck size={13} /> Akun Terverifikasi</span><br />
                      <span className="small muted">Warga SampahKu · {user.email}<br /><MapPin size={12} style={{ marginRight: 3 }} />Gubeng, Surabaya</span>
                    </span>
                  </div>
                </div>

                <div className="wallet-card span2">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span><b className="row" style={{ gap: 7 }}><Wallet size={17} color="#EFE2BC" /> SampahPay</b><span className="small" style={{ color: '#C5E3D0' }}>Saldo Aktif Dapat Ditarik · Biaya Admin Rp0</span></span>
                    <span className="badge" style={{ background: 'rgba(239,226,188,.18)', color: '#EFE2BC', border: '1px solid rgba(201,169,97,.45)' }}>Aktif</span>
                  </div>
                  <div className="chip-line" aria-hidden="true" />
                  <div className="row" style={{ gap: 10 }}>
                    <span className="wallet-balance">{showBalance ? rp(wallet?.balance ?? user.wallet_balance) : 'Rp ••••••'}</span>
                    <button aria-label={showBalance ? 'Sembunyikan saldo' : 'Tampilkan saldo'} onClick={() => setShowBalance(!showBalance)} style={{ background: 'none', border: 'none', color: '#EFE2BC', minWidth: 42, minHeight: 42, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{showBalance ? <Eye size={20} /> : <EyeOff size={20} />}</button>
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(239,226,188,.16)', color: '#D4EBDD' }}>
                    <span className="small">Tertahan (Settlement)<br /><b style={{ color: '#fff' }}>Rp0 · Lunas</b></span>
                    <span className="small" style={{ textAlign: 'right' }}>Terakhir Masuk<br /><b style={{ color: '#EFE2BC' }}>{lastCredit ? `+${rp(lastCredit.nominal)} (${lastCredit.trx_id || 'kredit'})` : '—'}</b></span>
                  </div>
                </div>

                <div className="wallet-quick span2">
                  <button onClick={() => { setPinStep(1); document.getElementById('tarik-saldo')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="ic"><Landmark size={20} /></span>Tarik Saldo</button>
                  <button onClick={() => document.getElementById('riwayat-mutasi')?.scrollIntoView({ behavior: 'smooth' })}><span className="ic"><ReceiptText size={20} /></span>Mutasi</button>
                  <button onClick={() => setOk('Rekening terhubung (demo): BCA ••••89 a.n. ' + user.name)}><span className="ic"><CreditCard size={20} /></span>Rekening</button>
                  <button onClick={() => setOk('QR Terima demo — tunjukkan ke pengepul untuk menerima pembayaran.')}><span className="ic"><QrCode size={20} /></span>QR Terima</button>
                </div>

                <div className="card span2" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span className="icon-tile green"><RefreshCw size={20} /></span>
                  <span style={{ flex: 1 }}><b>Auto-Cashout Harian</b> {autoCash && <span className="badge b-ok">Aktif</span>}<br /><span className="small muted">Cairkan otomatis ke BCA saat saldo mencapai Rp100.000 (simulasi otomatis).</span></span>
                  <button className={`toggle ${autoCash ? 'on' : ''}`} role="switch" aria-checked={autoCash} aria-label="Auto-cashout harian" onClick={() => { setAutoCash(!autoCash); setOk(autoCash ? 'Auto-cashout dinonaktifkan (demo).' : 'Auto-cashout diaktifkan (demo).'); }} />
                </div>

                <section className="card span2 metric-strip-card">
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
                    <h3 className="row" style={{ margin: 0 }}><Leaf size={17} color="var(--ok)" /> Dampak Ekologis Saya</h3>
                    <span className="small muted">Dihitung dari transaksi selesai</span>
                  </div>
                  <div className="metric-strip">
                    <div className="ms-col">
                      <span className="ms-label"><Recycle size={14} /> Sampah Terdaur Ulang</span>
                      <div className="ms-val num">{ecoKg.toFixed(1)}<small>kg</small></div>
                    </div>
                    <div className="ms-col">
                      <span className="ms-label"><Cloud size={14} /> Emisi Dicegah</span>
                      <div className="ms-val num">{(ecoKg * 0.8).toFixed(0)}<small>kg CO₂e</small></div>
                    </div>
                    <div className="ms-col">
                      <span className="ms-label"><Trees size={14} /> Setara Pohon</span>
                      <div className="ms-val num">{(ecoKg / 50).toFixed(1)}<small>pohon</small></div>
                    </div>
                    <div className="ms-col">
                      <span className="ms-label"><Droplets size={14} /> Air Dihemat</span>
                      <div className="ms-val num">{Math.round(ecoKg * 2)}<small>liter</small></div>
                    </div>
                  </div>
                </section>

                <div className="card span2">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3 className="row" style={{ margin: 0 }}><Landmark size={18} /> Rekening &amp; E-Wallet</h3><button className="small" style={{ background: 'none', border: 'none', color: 'var(--ok)', fontWeight: 700 }} onClick={() => setOk('Tambah rekening adalah fitur demo — gunakan BCA/GoPay di bawah.')}>+ Tambah</button></div>
                  <div className="price-row"><span className="icon-tile" style={{ fontWeight: 800, fontSize: 13 }}>BCA</span><span style={{ flex: 1 }}><b>Bank Central Asia</b> <span className="badge b-primary">Utama</span><br /><span className="small muted">8271 •••• ••89 · a.n. {user.name}</span></span><CheckCircle2 size={18} color="var(--ok)" /></div>
                  <div className="price-row"><span className="icon-tile green" style={{ fontWeight: 800, fontSize: 12 }}>GoPay</span><span style={{ flex: 1 }}><b>GoPay Indonesia</b> <span className="badge b-gray">E-Wallet</span><br /><span className="small muted">0812-••••-5432 · Terhubung</span></span><CheckCircle2 size={18} color="var(--ok)" /></div>
                </div>

                {lastWithdraw && (
                  <div className="card span2" style={{ textAlign: 'center' }}>
                    <div style={{ width: 68, height: 68, margin: '4px auto 10px', borderRadius: '50%', background: '#15803D', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 10px #DCFCE7' }}><Check size={32} strokeWidth={3} /></div>
                    <span className="badge b-ok">Pengajuan Terkirim</span>
                    <h3 style={{ margin: '10px 0 4px' }}>Penarikan Diajukan!</h3>
                    <p className="small muted" style={{ margin: 0 }}>Masuk antrean kliring admin (FIFO simulasi).</p>
                    <div className="amount" style={{ fontSize: 30, margin: '10px 0' }}>{rp(lastWithdraw.amount)}</div>
                    <div className="price-row"><span className="small muted">No. Referensi</span><b>TRX-WD-{lastWithdraw.ref}</b></div>
                    <div className="price-row"><span className="small">Tujuan {lastWithdraw.bank}</span><span>Biaya Admin <b>Rp0</b></span></div>
                    <div className="price-row"><span>Sisa Saldo</span><b>{rp(lastWithdraw.balanceAfter)}</b></div>
                    <div className="row" style={{ marginTop: 12 }}>
                      <button className="btn pill" style={{ flex: 1 }} onClick={async () => { const txt = `Bukti penarikan SampahKu TRX-WD-${lastWithdraw.ref}: ${rp(lastWithdraw.amount)} ke ${lastWithdraw.bank}`; await navigator.clipboard?.writeText(txt); setOk('Resi penarikan disalin.'); }}><Share2 size={15} /> Bagikan Resi</button>
                      <button className="btn secondary pill" style={{ flex: 1 }} onClick={() => setLastWithdraw(null)}>Tutup</button>
                    </div>
                  </div>
                )}

                <div className="sheet span2" id="tarik-saldo">
                  <div className="grab" />
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <div><h3 style={{ margin: 0, fontSize: 20 }}>Tarik Saldo SampahPay</h3><p className="small muted" style={{ margin: '2px 0 0' }}>Tanpa biaya admin transfer (simulasi kliring FIFO)</p></div>
                    <button className="icon-btn" aria-label="Bersihkan form" onClick={() => { setWithdraw({ amount: '', bank_channel: 'BCA', pin: '', dest: '' }); setPinStep(1); }}><X size={17} /></button>
                  </div>
                  <div className="soft-banner" style={{ marginTop: 14, justifyContent: 'space-between' }}>
                    <div><span className="small muted">Saldo Tersedia</span><div className="stat-big" style={{ fontSize: 25 }}>{rp(wallet?.balance ?? user.wallet_balance)}</div></div>
                    <button className="btn secondary small pill" onClick={() => setWithdraw({ ...withdraw, amount: String(wallet?.balance ?? user.wallet_balance) })}>Tarik Semua</button>
                  </div>
                  <div className="pin-steps" style={{ marginTop: 16 }}>{['1 · Nominal', '2 · Tujuan', '3 · PIN'].map((s, i) => <span key={s} className={`ps ${pinStep === i + 1 ? 'active' : ''}`}>{s}</span>)}</div>
                  {pinStep === 1 && <>
                    <label className="field-label"><Banknote size={15} /> Nominal Penarikan (min Rp10.000)</label>
                    <input type="number" value={withdraw.amount} onChange={(e) => setWithdraw({ ...withdraw, amount: e.target.value })} placeholder="50000" style={{ fontSize: 20, fontWeight: 800 }} />
                    <button className="btn pill" style={{ width: '100%', marginTop: 14 }} onClick={() => { if (Number(withdraw.amount) >= 10000) setPinStep(2); else setErr('Minimal penarikan Rp10.000 ya.'); }}><Lock size={15} /> Lanjutkan {withdraw.amount ? rp(Number(withdraw.amount) || 0) : ''} <ArrowRight size={15} /></button>
                  </>}
                  {pinStep === 2 && <>
                    <label className="field-label"><Landmark size={15} /> Pilih Bank / E-Wallet Tujuan</label>
                    <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{['BCA', 'BNI', 'GoPay', 'OVO', 'DANA', 'Mandiri'].map((b) => (
                      <button key={b} type="button" className={`bank-chip ${withdraw.bank_channel === b ? 'selected' : ''}`} onClick={() => setWithdraw({ ...withdraw, bank_channel: b })}>{b}</button>
                    ))}</div>
                    <label className="field-label">Nomor Rekening / E-Wallet (ditampilkan ter-sensor)</label>
                    <input value={withdraw.dest} onChange={(e) => setWithdraw({ ...withdraw, dest: e.target.value })} placeholder="08xx / no. rekening" />
                    <div className="row" style={{ marginTop: 14 }}><button className="btn secondary pill" onClick={() => setPinStep(1)}><ArrowLeft size={15} /> Kembali</button><button className="btn pill" style={{ flex: 1 }} onClick={() => { setPinOrder(shuffleDigits()); setPinStep(3); }}>Lanjut ke PIN <ArrowRight size={15} /></button></div>
                  </>}
                  {pinStep === 3 && <>
                    <p className="small muted" style={{ margin: 0 }}>Tarik <b>{rp(Number(withdraw.amount) || 0)}</b> ke {withdraw.bank_channel}{withdraw.dest ? ` •••${withdraw.dest.slice(-3)}` : ''} · Biaya admin Rp0</p>
                    <div className="pin-dots" aria-label={`PIN terisi ${(withdraw.pin || '').length} dari 6 digit`}>{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={i < (withdraw.pin || '').length ? 'filled' : ''} />)}</div>
                    <div className="pin-pad">
                      {pinOrder.map((d) => <button key={d} type="button" onClick={() => { if ((withdraw.pin || '').length < 6) setWithdraw({ ...withdraw, pin: (withdraw.pin || '') + d }); }}>{d}</button>)}
                      <button type="button" aria-label="Hapus digit terakhir" onClick={() => setWithdraw({ ...withdraw, pin: (withdraw.pin || '').slice(0, -1) })}><Delete size={19} /></button>
                      <button type="button" onClick={() => setPinOrder(shuffleDigits())} aria-label="Acak ulang keypad" title="Acak ulang keypad"><Shuffle size={18} /></button>
                    </div>
                    <p className="small muted" style={{ textAlign: 'center' }}>Urutan angka keypad diacak otomatis demi keamanan.</p>
                    <div className="row"><button className="btn secondary pill" onClick={() => { setPinStep(2); setWithdraw({ ...withdraw, pin: '' }); }}><ArrowLeft size={15} /> Kembali</button><button className="btn pill" style={{ flex: 1 }} disabled={(withdraw.pin || '').length !== 6} onClick={submitWithdraw}><Lock size={15} /> Tarik {rp(Number(withdraw.amount) || 0)}</button></div>
                  </>}
                </div>

                <div className="card" id="riwayat-mutasi">
                  <h3 className="row" style={{ marginTop: 0 }}><ReceiptText size={18} /> Riwayat Mutasi Saldo</h3>
                  <div className="row"><input type="date" style={{ flex: 1 }} value={mutFilter.from} onChange={(e) => setMutFilter({ ...mutFilter, from: e.target.value })} /><input type="date" style={{ flex: 1 }} value={mutFilter.to} onChange={(e) => setMutFilter({ ...mutFilter, to: e.target.value })} /></div>
                  {(wallet?.mutations || []).filter((m) => { const d = (m.created_at || '').slice(0, 10); return (!mutFilter.from || d >= mutFilter.from) && (!mutFilter.to || d <= mutFilter.to); }).map((m) => (
                    <div key={m.id} className="price-row">
                      <span><b>{m.type === 'credit' ? 'Dana Masuk' : 'Penarikan'}</b> {m.trx_id ? '· ' + m.trx_id : ''}<br /><span className="muted small">{m.created_at?.slice(0, 16).replace('T', ' ')} · {m.status}{m.bank_channel ? ' · ' + m.bank_channel : ''}</span></span>
                      <b style={{ color: m.type === 'credit' ? 'var(--ok)' : 'var(--bad)' }}>{m.type === 'credit' ? '+' : '−'}{rp(m.nominal)}</b>
                    </div>
                  ))}
                  {(wallet?.mutations || []).length === 0 && <p className="empty">Belum ada mutasi saldo.</p>}
                </div>

                <div className="card" id="daftar-alamat">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3 className="row" style={{ margin: 0 }}><MapPin size={18} /> Alamat Jemputan</h3><button className="btn small pill" onClick={() => setAddrSheetOpen(true)}><Plus size={15} /> Tambah</button></div>
                  {addresses.length === 0 ? <p className="empty">Belum ada alamat tersimpan.</p> : addresses.map((a) => (
                    <div key={a.id} className="price-row">
                      <span className="icon-tile green"><MapPin size={18} /></span>
                      <span style={{ flex: 1 }}><b>{a.label || 'Rumah'}</b> {a.is_main === 1 && <span className="badge b-ok">Utama</span>}<br /><span className="small"><b>{a.recipient_name}</b>{a.phone ? ` · ${a.phone}` : ''}</span><br /><span className="small muted">{a.full_address}</span><br /><span className="small muted">Titik: {nodeLabel(a.node_id)}</span></span>
                      <span className="row" style={{ flexWrap: 'nowrap' }}>
                        {a.is_main !== 1 && <button className="btn secondary small pill" onClick={() => setMainAddress(a.id)}>Utama</button>}
                        <button className="btn danger small pill" onClick={() => { if (window.confirm('Hapus alamat ini?')) deleteAddress(a.id); }}><Trash2 size={14} /></button>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="card span2" id="menu-pengaturan">
                  <h3 style={{ marginTop: 0 }}>Pengaturan &amp; Preferensi</h3>
                  <button className="menu-row" onClick={toggleTheme}><span className="ic">{isDark ? <Sun size={18} /> : <Moon size={18} />}</span><span><b>Tampilan Tema</b> <span className="badge b-gold">{isDark ? 'Mode Gelap' : 'Mode Terang'}</span><br /><span className="small muted">Ketuk untuk beralih antara tema terang elegan &amp; gelap emerald premium</span></span><ChevronRight className="chev" size={18} /></button>
                  <button className="menu-row" onClick={() => document.getElementById('daftar-alamat')?.scrollIntoView({ behavior: 'smooth' })}><span className="ic"><MapPin size={18} /></span><span><b>Daftar Alamat Jemputan</b><br /><span className="small muted">Kelola alamat rumah &amp; kantor</span></span><ChevronRight className="chev" size={18} /></button>
                  <button className="menu-row" onClick={() => { setPinStep(3); setPinOrder(shuffleDigits()); document.getElementById('tarik-saldo')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="ic"><Lock size={18} /></span><span><b>Keamanan &amp; PIN SampahPay</b> <span className="badge b-ok">Aktif</span><br /><span className="small muted">PIN 6 digit dengan keypad acak</span></span><ChevronRight className="chev" size={18} /></button>
                  <button className="menu-row" onClick={() => setOk('Notifikasi deposit aktif untuk demo ini.')}><span className="ic"><Bell size={18} /></span><span><b>Notifikasi Transaksi</b><br /><span className="small muted">Status jemputan &amp; nota timbang digital</span></span><ChevronRight className="chev" size={18} /></button>
                  <button className="menu-row" onClick={() => setOk('Bantuan & CS SampahKu demo: 08.00–20.00 WIB.')}><span className="ic"><Headphones size={18} /></span><span><b>Bantuan &amp; Dukungan</b><br /><span className="small muted">Layanan aktif 08.00 – 20.00 WIB</span></span><ChevronRight className="chev" size={18} /></button>
                </div>

                <button className="btn pill span2" style={{ width: '100%', background: 'var(--bad-bg)', color: 'var(--bad)', border: '1px solid var(--bad-border)', boxShadow: 'none' }} onClick={logout}><LogOut size={16} /> Keluar dari Akun</button>
                <p className="small muted span2" style={{ textAlign: 'center', margin: 0 }}>SampahKu — Proyek Akhir Struktur Data · Data demo, bukan layanan perbankan sungguhan</p>
              </div>
            )}

            {view === 'dompet' && user.role === 'collector' && (
              <div className="card">
                <h3 className="row" style={{ marginTop: 0 }}><User size={18} /> Akun Mitra Pengepul</h3>
                <p className="small">{user.name} · {user.email}</p>
                <div className="row"><button className="btn pill" onClick={() => setView('collector')}><Store size={15} /> Dashboard Pengepul</button><button className="btn danger pill" onClick={logout}><LogOut size={15} /> Keluar</button></div>
              </div>
            )}
          </motion.div>
        </main>

        <AddressSheet open={addrSheetOpen} onClose={() => setAddrSheetOpen(false)} addresses={addresses} nodes={graph?.nodes || []} selectedId={selectedAddress?.id} onSelect={(a) => setSelectedAddressId(a.id)} onSave={saveAddress} onDelete={deleteAddress} />

        <AnimatePresence>
          {toast && (
            <motion.div className="toast" role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}>
              <span>{toast.msg}</span>
              <button onClick={() => { toast.action(); setToast(null); }}>{toast.label}</button>
              <button aria-label="Tutup notifikasi" onClick={() => setToast(null)}><X size={16} /></button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {user.role === 'warga' && cartItems.length > 0 && view !== 'keranjang' && (
            <motion.div className="sticky-cart" onClick={() => setView('keranjang')} style={{ cursor: 'pointer' }}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
              <span className="row" style={{ gap: 7 }}><ShoppingBag size={17} color="#EFE2BC" /> {cartItems.length} item · {cartWeight.toFixed(1)} kg</span>
              <b style={{ color: '#EFE2BC' }}>{rp(cartTotal)}</b>
              <span className="row" style={{ gap: 4 }}>Keranjang <ArrowRight size={15} /></span>
            </motion.div>
          )}
        </AnimatePresence>

        <nav className="bottomnav" aria-label="Navigasi utama">
          {user.role === 'warga' && <>
            <button className={view === 'beranda' || view === 'detail' ? 'active' : ''} onClick={() => setView('beranda')}><Home size={20} />Beranda</button>
            <button className={view === 'keranjang' ? 'active' : ''} onClick={() => setView(cartItems.length ? 'keranjang' : 'beranda')} aria-label="Jual Sampah">
              <span className="fab" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, overflow: 'hidden' }}><BrandLogo size={50} /></span>
              <span style={{ marginTop: -12 }}>Jual</span>
              {cartItems.length > 0 && <span className="bn-badge">{cartItems.length}</span>}
            </button>
            <button className={view === 'transaksi' || view === 'trxDetail' ? 'active' : ''} onClick={() => setView('transaksi')}>
              <ReceiptText size={20} />Transaksi
              {trxList.filter((t) => !['completed', 'cancelled'].includes(t.status)).length > 0 && <span className="bn-badge">{trxList.filter((t) => !['completed', 'cancelled'].includes(t.status)).length}</span>}
            </button>
            <button className={view === 'dompet' ? 'active' : ''} onClick={() => setView('dompet')}><Wallet size={20} />Dompet</button>
          </>}
          {user.role === 'collector' && <>
            <button className={view === 'collector' ? 'active' : ''} onClick={() => setView('collector')}><Home size={20} />Beranda</button>
            <button onClick={() => setView('collector')}><ListOrdered size={20} />Antrean</button>
            <button onClick={() => setView('dompet')}><User size={20} />Akun</button>
          </>}
        </nav>
      </div>
    </MotionConfig>
  );
}
