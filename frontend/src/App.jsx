// SampahKu — SPA React. Semua struktur data dipakai NYATA di sini:
// LinkedList = keranjang & chat, Stack = undo, Queue = antrean (di panel pengepul/admin),
// Tree = kategori, Graph+Dijkstra = jarak/rute, mergeSort/quickSort/binarySearch = urut & cari.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stack, Queue, LinkedList, Tree, Graph, mergeSort, quickSort, binarySearch, RecursiveUtils }
  from '../../backend/src/dataStructures/index.js';

const API = '';
async function api(path, { method='GET', body, token }={}){
  let r;
  try {
    r = await fetch(API+path, { method, headers:{ 'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) }, body: body?JSON.stringify(body):undefined });
  } catch {
    throw new Error('Tidak dapat terhubung ke server backend (port 4000). Jalankan dulu: npm run dev — atau npm run dev:backend di terminal lain. Lalu muat ulang halaman.');
  }
  const d = await r.json().catch(()=>({}));
  if(r.status===401 && token){ sessionStorage.removeItem('sk_token'); sessionStorage.removeItem('sk_user'); localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user'); window.location.reload(); }
  if(!r.ok) throw new Error(d.error||'Terjadi kesalahan');
  return d;
}
const rp = n => 'Rp'+Number(n||0).toLocaleString('id-ID');
function parseHours(h){
  const m=String(h||'').match(/(\d{1,2})\.(\d{2})\s*–\s*(\d{1,2})\.(\d{2})/);
  if(!m) return null;
  const pad=n=>String(n).padStart(2,'0');
  return { start:`${pad(m[1])}.${m[2]}`, end:`${pad(m[3])}.${m[4]}`, sMin:(+m[1])*60+(+m[2]), eMin:(+m[3])*60+(+m[4]) };
}
function isOpenNow(hours, now=new Date()){
  const ph=parseHours(hours); if(!ph) return true;
  const cur=now.getHours()*60+now.getMinutes();
  return ph.eMin>ph.sMin ? (cur>=ph.sMin && cur<ph.eMin) : (cur>=ph.sMin || cur<ph.eMin);
}
// Perkecil foto dari kamera/galeri (maks 900px, JPEG) sebelum dikirim sebagai lampiran chat.
async function compressImageFile(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const im=new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=url;});
    const scale=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight,1));
    const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(img.naturalWidth*scale)); c.height=Math.max(1,Math.round(img.naturalHeight*scale));
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.72);
  } finally { URL.revokeObjectURL(url); }
}
const STATUS = [ ['submitted','Diterima Sistem','📥'], ['accepted','Diterima Pengepul','✅'], ['on_the_way','Dalam Perjalanan','🚚'], ['weighing','Penimbangan','⚖️'], ['completed','Selesai','🎉'] ];
const statusLabel = s => s==='cancelled' ? '❌ Dibatalkan' : (STATUS.find(x=>x[0]===s)?.[1]||s);
const statusBadge = s => s==='completed' ? 'b-ok' : s==='cancelled' ? 'b-bad' : s==='submitted' ? 'b-warn' : 'b-primary';

function descendantLeafIds(node){
  if(!node) return [];
  if(!node.children?.length) return [node.id];
  return node.children.flatMap(descendantLeafIds);
}
function flattenTree(node, depth=0, out=[]){
  if(!node) return out;
  out.push({...node, depth}); (node.children||[]).forEach(c=>flattenTree(c,depth+1,out)); return out;
}

/* ---------- Peta Graph (SVG) ---------- */
function GraphSVG({ graph, highlight=[], highlightColor='#15803D', height=260, dark=false }){
  if(!graph?.nodes?.length) return <div className="empty">Memuat peta…</div>;
  const pos = Object.fromEntries(graph.nodes.map(n=>[n.id,n]));
  const hl = new Set(); for(let i=0;i<highlight.length-1;i++) hl.add([highlight[i],highlight[i+1]].sort().join('|'));
  const W=640,H=300;
  const edgeBase = dark ? '#3E6B57' : '#CBD5E1', labelFill = dark ? '#C7D6CC' : '#64748B', nodeLabelFill = dark ? '#E9DDB8' : '#0F172A';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width:'100%',height:'auto',background:dark?'#062A20':'#F0FDF4',borderRadius:12}} role="img" aria-label="Peta graf jalan">
      {graph.edges.map((e,i)=>{
        const a=pos[e.from], b=pos[e.to]; if(!a||!b) return null;
        const on = hl.has([e.from,e.to].sort().join('|'));
        return <g key={i}>
          <line x1={a.x*6} y1={a.y*2.8} x2={b.x*6} y2={b.y*2.8} stroke={on?highlightColor:edgeBase} strokeWidth={on?4.5:2} strokeDasharray={on?'':'5 4'}/>
          <text x={(a.x+b.x)*3} y={(a.y+b.y)*1.4-4} fontSize="11" fill={labelFill} textAnchor="middle">{e.weight} km</text>
        </g>;
      })}
      {graph.nodes.map(n=>(
        <g key={n.id}>
          <circle cx={n.x*6} cy={n.y*2.8} r={highlight.includes(n.id)?11:8} fill={n.id==='home'?'#F59E0B':(highlight.includes(n.id)?(dark?'#C9A961':'#15803D'):(dark?'#0B3D2E':'#fff'))} stroke="#C9A961" strokeWidth="2.5"/>
          <text x={n.x*6} y={n.y*2.8-13} fontSize="11.5" fontWeight="700" fill={nodeLabelFill} textAnchor="middle">{n.label}</text>
        </g>
      ))}
    </svg>
  );
}

/* ---------- Stepper status VERTIKAL (pelacakan) + perkiraan waktu ---------- */
const STEP_EST = [['submitted','Penawaran Sampah Dikirim','Foto & estimasi berat dikirim ke mitra depo terdekat.'],['accepted','Penawaran Disetujui Pengepul','Harga final disepakati oleh mitra depo.'],['on_the_way','Driver Menuju Lokasi','Berjarak ±1,4 km dari rumah Anda — GPS aktif.'],['weighing','Penimbangan Digital di Lokasi','Disaksikan penjual menggunakan timbangan digital resmi terkalibrasi.'],['completed','Pencairan Saldo & Selesai','Dana masuk ke dompet SampahPay tanpa potongan biaya penjemputan.']];
function Stepper({ status }){
  if(status==='cancelled') return <div className="err">Transaksi dibatalkan. Uang/saldo tidak berubah.</div>;
  const idx = STEP_EST.findIndex(s=>s[0]===status);
  return <ol className="vstep">{STEP_EST.map(([key,label,est],i)=>(
    <li key={key} className={i<=idx?'done':''}><span className="dot">{i<idx?'✓':i+1}</span>{label}<span className="est">Perkiraan: {est}</span></li>
  ))}</ol>;
}
/* ---------- Stepper berat: target sentuh 48px, langkah 0,5 kg ---------- */
function WeightStepper({ value, onChange }){
  const v = Number(value)||0;
  const set = (x)=>onChange(Math.max(0, Math.round(x*10)/10));
  return <span className="stepper-ctrl">
    <button type="button" aria-label="Kurangi berat" onClick={()=>set(v-0.5)}>−</button>
    <input type="number" step="0.1" min="0" aria-label="Berat (kg)" value={value||''} placeholder="0" onChange={e=>onChange(e.target.value)}/>
    <button type="button" aria-label="Tambah berat" onClick={()=>set(v+0.5)}>+</button>
    <span className="muted small">kg</span>
  </span>;
}
/* Keypad PIN acak: urutan angka diacak ulang tiap masuk langkah PIN */
const shuffleDigits = ()=>{ const a=[0,1,2,3,4,5,6,7,8,9]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
function TreeView({ node, onSelect, onDeleteLeaf, isAdmin }){
  if(!node) return null;
  return <div className="tree-node">
    <div className="tree-label row" style={{justifyContent:'space-between'}}>
      <span>{node.icon||'♻️'} {node.name} <span className="muted small">#{node.id}{node.benchmark_price_per_kg?` · acuan ${rp(node.benchmark_price_per_kg)}/kg`:''}</span>
        {onSelect && <button className="btn secondary small" onClick={()=>onSelect(node)}>Pilih</button>}
        {isAdmin && !node.children?.length && <button className="btn danger small" onClick={()=>onDeleteLeaf(node.id)}>Hapus daun</button>}
      </span>
      {node.data?._count!==undefined && <span className="badge b-primary">{node.data._count} item</span>}
    </div>
    {(node.children||[]).map(c=><TreeView key={c.id} node={c} onSelect={onSelect} onDeleteLeaf={onDeleteLeaf} isAdmin={isAdmin}/>)}
  </div>;
}

/* ================= LAB STRUKTUR DATA ================= */
function LabPanel({ nestedTree, token }){
  const [,force]=useState(0); const bump=()=>force(x=>x+1);
  const stackRef=useRef(new Stack()); const queueRef=useRef(new Queue()); const listRef=useRef(new LinkedList());
  const [logs,setLogs]=useState([]);
  const log=m=>setLogs(l=>[`${new Date().toLocaleTimeString()}  ${m}`,...l].slice(0,30));
  const [sIn,setSIn]=useState('Botol PET'); const [qIn,setQIn]=useState('TRX-20001');
  const [lIn,setLIn]=useState('Botol PET Bening'); const [lIdx,setLIdx]=useState(1); const [lSearch,setLSearch]=useState('');
  const [treeOut,setTreeOut]=useState('Klik tombol traversal untuk melihat hasilnya.');
  const [searchId,setSearchId]=useState(2);
  const [gFrom,setGFrom]=useState('home'); const [gTo,setGTo]=useState('depo1'); const [gInfo,setGInfo]=useState('—');
  const [graph,setGraph]=useState(null); const [highlight,setHighlight]=useState([]);
  const [sortIn,setSortIn]=useState('42,7,19,3,88,15,27'); const [sortOut,setSortOut]=useState('—'); const [bsTarget,setBsTarget]=useState('19'); const [bsOut,setBsOut]=useState('—');
  useEffect(()=>{ api('/api/graph',{token}).then(setGraph).catch(e=>log('Graf gagal dimuat: '+e.message)); },[token]);
  const treeObj = useMemo(()=> nestedTree?Tree.fromNested(nestedTree):null,[nestedTree]);
  const runDag = () => { // bangun ulang Graph demo dari data API
    if(!graph) return null; const g=new Graph();
    graph.nodes.forEach(n=>g.addNode(n.id,n.label)); graph.edges.forEach(e=>g.addEdge(e.from,e.to,e.weight)); return g;
  };
  const S=stackRef.current, Q=queueRef.current, L=listRef.current;
  return <div>
    <h2>🧪 Lab Struktur Data</h2>
    <p className="muted">Halaman ini untuk pengujian langsung: setiap tombol menjalankan <b>class buatan sendiri</b> di <code>backend/src/dataStructures/</code> yang sama persis dengan yang dipakai fitur aplikasi. Lihat log operasi di kanan bawah tiap panel.</p>
    <div className="lab-grid">
      <section className="card"><h3>🗄️ Stack — Undo (LIFO)</h3>
        <p className="small muted">Dipakai untuk undo hapus item keranjang &amp; undo ubah harga. Puncak = perubahan terakhir.</p>
        <div className="row"><input style={{flex:2}} value={sIn} onChange={e=>setSIn(e.target.value)} placeholder="Nilai untuk push"/><button className="btn small" onClick={()=>{S.push(sIn); log(`push("${sIn}") -> size ${S.size()}`); bump();}}>push</button>
        <button className="btn secondary small" onClick={()=>{const v=S.pop(); log(`pop() -> ${v}`); bump();}}>pop</button>
        <button className="btn secondary small" onClick={()=>log(`peek() -> ${S.peek()}`)}>peek</button></div>
        <div className="stack-visual" style={{marginTop:10}}>{S.toArray().map((v,i)=><span key={i} className="node-box" style={i===0?{}:{borderColor:'#94A3B8'}}>{v}{i===0?' ← top (terakhir masuk)':''}</span>)}{S.isEmpty()&&<span className="muted">kosong — top = null</span>}</div>
        <p className="small">size: <b>{S.size()}</b> · isEmpty: <b>{String(S.isEmpty())}</b></p><div className="log">{logs.filter(l=>l.includes('push')||l.includes('pop')||l.includes('peek')).join('\n')||'log kosong'}</div>
      </section>
      <section className="card"><h3>🚶 Queue — Antrean FIFO</h3>
        <p className="small muted">Dipakai untuk antrean jemputan pengepul &amp; kliring penarikan admin. Yang masuk duluan, diproses duluan.</p>
        <div className="row"><input style={{flex:2}} value={qIn} onChange={e=>setQIn(e.target.value)} placeholder="ID untuk enqueue"/><button className="btn small" onClick={()=>{Q.enqueue(qIn); log(`enqueue("${qIn}") -> size ${Q.size()}`); bump();}}>enqueue</button>
        <button className="btn secondary small" onClick={()=>{const v=Q.dequeue(); log(`dequeue() -> ${v}`); bump();}}>dequeue</button>
        <button className="btn secondary small" onClick={()=>log(`front() -> ${Q.front()?.id||Q.front()}`)}>front</button></div>
        <div style={{marginTop:10}}>{Q.toArray().map((v,i)=><React.Fragment key={i}><span className="node-box" style={i===0?{}:{borderColor:'#94A3B8'}}>{typeof v==='object'?JSON.stringify(v):v}{i===0?' (front)':''}</span>{i<Q.size()-1&&<span className="arrow">→</span>}</React.Fragment>)}{Q.isEmpty()&&<span className="muted">kosong — head &amp; tail null</span>}</div>
        <p className="small">size: <b>{Q.size()}</b></p><div className="log">{logs.filter(l=>l.includes('enqueue')||l.includes('dequeue')||l.includes('front')).join('\n')||'log kosong'}</div>
      </section>
      <section className="card"><h3>🔗 Doubly Linked List — Keranjang &amp; Chat</h3>
        <p className="small muted">Sisip/hapus di tengah cukup relink pointer (O(1)), beda dengan Array yang harus menggeser elemen (O(n)).</p>
        <div className="row"><input style={{flex:2}} value={lIn} onChange={e=>setLIn(e.target.value)} placeholder="Nilai"/><button className="btn small" onClick={()=>{L.insertLast(lIn); log(`insertLast("${lIn}")`); bump();}}>insertLast</button>
        <button className="btn secondary small" onClick={()=>{L.insertFirst(lIn); log(`insertFirst("${lIn}")`); bump();}}>insertFirst</button></div>
        <div className="row" style={{marginTop:8}}><input style={{width:70}} type="number" value={lIdx} onChange={e=>setLIdx(e.target.value)}/><button className="btn secondary small" onClick={()=>{L.insertAt(Number(lIdx),lIn); log(`insertAt(${lIdx},"${lIn}")`); bump();}}>insertAt</button>
        <button className="btn warn small" onClick={()=>{const v=L.deleteAt(Number(lIdx)); log(`deleteAt(${lIdx}) -> ${v}`); bump();}}>deleteAt</button>
        <button className="btn danger small" onClick={()=>{const v=L.deleteByValue(lIn); log(`deleteByValue("${lIn}") -> ${v}`); bump();}}>deleteByValue</button></div>
        <div className="row" style={{marginTop:8}}><input style={{flex:2}} value={lSearch} onChange={e=>setLSearch(e.target.value)} placeholder="Cari nilai…"/><button className="btn secondary small" onClick={()=>log(`search("${lSearch}") -> indeks ${L.search(lSearch)}`)}>search</button>
        <button className="btn secondary small" onClick={()=>{L.update(Number(lIdx),lIn); log(`update(${lIdx},"${lIn}")`); bump();}}>update</button></div>
        <div style={{marginTop:10}}>{L.toArray().map((v,i)=><React.Fragment key={i}><span className="node-box">{v}</span>{i<L.size()-1&&<span className="arrow">⇄</span>}</React.Fragment>)}{L.isEmpty()&&<span className="muted">kosong — head &amp; tail null</span>}</div>
        <p className="small">size: <b>{L.size()}</b> · traverse mundur: {L.reverseArray().join(' ← ')||'—'}</p>
        <div className="log">{logs.filter(l=>/insert|delete|search|update/.test(l)).join('\n')||'log kosong'}</div>
      </section>
      <section className="card"><h3>🌳 Tree + Rekursif — Kategori</h3>
        <p className="small muted">Preorder/inorder/BFS/DFS, tinggi &amp; jumlah node (rekursif), breadcrumb, dan hitung item per cabang (rekursif).</p>
        <div className="row">
          {['preorder','inorder','postorder','bfs','dfs'].map(m=><button key={m} className="btn secondary small" onClick={()=>setTreeOut(`${m}: `+treeObj.toArrayBy(m).map(n=>n.name).join(' → '))}>{m}</button>)}
        </div>
        <div className="row" style={{marginTop:8}}><input style={{width:90}} type="number" value={searchId} onChange={e=>setSearchId(e.target.value)}/><span className="small muted">ID kategori</span>
          <button className="btn small" onClick={()=>{const p=treeObj.findPath(Number(searchId)); setTreeOut('Breadcrumb (rekursif): '+(p.length?p.map(n=>n.name).join(' › '):'tidak ditemukan'));}}>findPath</button>
          <button className="btn secondary small" onClick={()=>setTreeOut(`height=${treeObj.height()} · countNodes=${treeObj.countNodes()} · countLeaves=${treeObj.countLeaves()} · depth(${searchId})=${treeObj.depthOf(Number(searchId))}`)}>statistik</button></div>
        <div style={{marginTop:10,maxHeight:260,overflow:'auto'}}><TreeView node={nestedTree}/></div>
        <div className="log" style={{marginTop:10}}>{treeOut}</div>
      </section>
      <section className="card lab-dark" style={{gridColumn:'1/-1'}}><h3>🗺️ Graph — Dijkstra, BFS, DFS (Adjacency List)</h3>
        <p className="small" style={{color:'#BBF7D0'}}>Kanvas emerald gelap; jalur terpendek disorot <b style={{color:'#E9DDB8'}}>champagne</b>.</p>
        <GraphSVG graph={graph} highlight={highlight} highlightColor="#C9A961" dark/>
        <div className="row" style={{marginTop:10}}>
          <select style={{width:180}} value={gFrom} onChange={e=>setGFrom(e.target.value)}>{graph?.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select><span>→</span>
          <select style={{width:180}} value={gTo} onChange={e=>setGTo(e.target.value)}>{graph?.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select>
          <button className="btn small" onClick={()=>{const g=runDag(); const r=g.shortestPath(gFrom,gTo); setHighlight(r.path); setGInfo(`Dijkstra ${gFrom} → ${gTo}: ${r.path.join(' → ')}  (jarak ${r.distance} km)`);}}>Dijkstra</button>
          <button className="btn secondary small" onClick={()=>{const g=runDag(); setHighlight([]); setGInfo('BFS: '+g.bfs(gFrom).join(' → '));}}>BFS</button>
          <button className="btn secondary small" onClick={()=>{const g=runDag(); setHighlight([]); setGInfo('DFS rekursif: '+g.dfs(gFrom).join(' → '));}}>DFS</button>
          <button className="btn warn small" onClick={()=>{setGraph(gr=>({...gr,edges:gr.edges.filter(e=>!([e.from,e.to].sort().join('|')===[gFrom,gTo].sort().join('|')))})); setGInfo(`removeEdge(${gFrom},${gTo}) — coba Dijkstra lagi`);}}>removeEdge terpilih</button>
        </div>
        <p className="small"><b>Hasil:</b> {gInfo}</p>
        <p className="small muted">Adjacency: {graph?.edges.slice(0,6).map(e=>`${e.from}:${e.to}(${e.weight})`).join(' · ')}{graph&&graph.edges.length>6?' …':''}</p>
      </section>
      <section className="card"><h3>↕️ Sorting Manual + Binary Search</h3>
        <p className="small muted">Merge sort O(n log n) &amp; quick sort ditulis sendiri (tanpa Array.sort bawaan untuk logika Lab ini).</p>
        <input value={sortIn} onChange={e=>setSortIn(e.target.value)}/>
        <div className="row" style={{marginTop:8}}><button className="btn small" onClick={()=>setSortOut('mergeSort: '+mergeSort(sortIn.split(',').map(Number)).join(', '))}>mergeSort</button>
        <button className="btn secondary small" onClick={()=>setSortOut('quickSort: '+quickSort(sortIn.split(',').map(Number)).join(', '))}>quickSort</button></div>
        <div className="row" style={{marginTop:8}}><input style={{width:90}} value={bsTarget} onChange={e=>setBsTarget(e.target.value)}/><button className="btn secondary small" onClick={()=>{const s=mergeSort(sortIn.split(',').map(Number)); const i=binarySearch(s,Number(bsTarget)); setBsOut(`binarySearch(${bsTarget}) pada [${s}] -> indeks ${i}`);}}>binarySearch</button></div>
        <p className="small">{sortOut}<br/>{bsOut}</p>
      </section>
      <section className="card"><h3>🔁 Rekursif — Util</h3>
        <p className="small muted">Base case vs recursive case dijelaskan di <code>Recursive.js</code>: daftar kosong/node null adalah base case.</p>
        <p className="small">sumWeights keranjang demo [{L.toArray().filter(x=>typeof x==='number').join(', ')}] → <b>{RecursiveUtils.sumWeights(L.toArray().filter(x=>typeof x==='number').map(w=>({weight:w})))}</b> (tambah item angka di Linked List untuk melihat)</p>
        <p className="small">flattenRecursive kategori: {nestedTree?RecursiveUtils.flattenRecursive(nestedTree).slice(0,6).map(x=>`${'·'.repeat(x.depth)}${x.name}`).join(' | '):'—'}</p>
      </section>
    </div>
    <section className="card" style={{marginTop:16}}><h3>📊 Kompleksitas &amp; Alasan Pemilihan</h3>
      <div style={{overflowX:'auto'}}><table><thead><tr><th>Struktur</th><th>Operasi kunci</th><th>Kompleksitas</th><th>Alasan dipilih vs alternatif</th></tr></thead><tbody>
      <tr><td><b>Stack</b></td><td>push/pop/peek</td><td>O(1) semua</td><td>Undo memang LIFO; Queue FIFO akan salah urutan undo. Array bisa, tapi node-chain membuktikan konsep pointer.</td></tr>
      <tr><td><b>Queue</b></td><td>enqueue/dequeue/front</td><td>O(1) semua (head+tail)</td><td>Keadilan antrean jemputan/kliring. Array+shift() O(n) karena menggeser seluruh elemen.</td></tr>
      <tr><td><b>Linked List</b></td><td>sisip/hapus tengah O(1), akses indeks O(n)</td><td>O(1)/O(n)</td><td>Keranjang sering berubah di tengah. Array unggul di akses indeks O(1) tapi sisip tengah O(n) — ditukar sadar demi relink pointer.</td></tr>
      <tr><td><b>Tree</b></td><td>search/breadcrumb O(h), traversal O(n)</td><td>O(n) jelajah</td><td>Kategori &amp; wilayah memang hierarkis; relasi induk-anak alami, breadcrumb tinggal ikuti parent.</td></tr>
      <tr><td><b>Graph</b></td><td>BFS/DFS O(V+E), Dijkstra O(V²)</td><td>Adjacency list hemat ruang</td><td>Jalan kota jarang (sparse): adjacency list jauh lebih hemat dari matriks V² dan sisip edge O(1).</td></tr>
      <tr><td><b>Sorting</b></td><td>merge/quick O(n log n)</td><td>mergeSort stabil, quickSort efisien praktis</td><td>Data depo/kategori kecil; yang dinilai adalah algoritme buatan sendiri + syarat terurut untuk binary search O(log n).</td></tr>
      </tbody></table></div>
    </section>
  </div>;
}

/* ================= PANEL PENGEPUL ================= */
function CollectorPanel({ token, user, goDetail }){
  const [queue,setQueue]=useState([]); const [trx,setTrx]=useState([]); const [detail,setDetail]=useState(null); const [priceList,setPriceList]=useState([]);
  const [prices,setPrices]=useState({}); const [minKg,setMinKg]=useState(5); const [hours,setHours]=useState('08.00–17.00');
  const [vw,setVw]=useState(''); const [msg,setMsg]=useState(''); const [err,setErr]=useState('');
  const [graph,setGraph]=useState(null); const [route,setRoute]=useState([]);
  const load=useCallback(async()=>{
    try{
      const q=await api('/api/collector/queue',{token}); setQueue(q.queue);
      const t=await api('/api/transactions',{token}); setTrx(t.transactions);
      const d=await api(`/api/collectors/${user.id}`,{token}); setDetail(d.collector);
      const pm={}; d.prices.forEach(p=>pm[p.commodity_id]=p.price_per_kg); setPrices(pm); setPriceList(d.prices);
      setMinKg(d.collector.min_pickup_weight_kg); setHours(d.collector.operational_hours);
      const g=await api('/api/graph',{token}); setGraph(g);
      if(d.collector.node_id){ const sp=await api(`/api/graph?from=${d.collector.node_id}&to=home`,{token}); setRoute(sp.shortest?.path||[]); }
    }catch(e){ setErr(e.message); }
  },[token,user.id]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{ const iv=setInterval(async()=>{ try{ const q=await api('/api/collector/queue',{token}); setQueue(q.queue); const t=await api('/api/transactions',{token}); setTrx(t.transactions); }catch{} },8000); return ()=>clearInterval(iv); },[token]);
  const act=async(id,status,extra={})=>{ try{ await api(`/api/transactions/${id}/status`,{method:'POST',token,body:{status,...extra}}); await load(); }catch(e){ setErr(e.message); } };
  const nextAction=t=>{
    if(t.status==='submitted') return <button className="btn small" onClick={()=>act(t.id,'accepted')}>✓ Terima &amp; Armada</button>;
    if(t.status==='accepted') return <button className="btn small" onClick={()=>act(t.id,'on_the_way')}>🚚 Berangkat</button>;
    if(t.status==='on_the_way') return <button className="btn small" onClick={()=>act(t.id,'weighing')}>⚖️ Mulai Penimbangan</button>;
    if(t.status==='weighing') return <span className="row"><input style={{width:110}} type="number" step="0.1" placeholder="kg terverifikasi" value={vw} onChange={e=>setVw(e.target.value)}/><button className="btn small" onClick={()=>act(t.id,'completed',{verified_weight:Number(vw)})}>✓ Selesai &amp; Bayar</button></span>;
    return <span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}{t.total_amount_rp?` · ${rp(t.total_amount_rp)}`:''}</span>;
  };
  const done=trx.filter(t=>t.status==='completed');
  const tonase=done.reduce((s,t)=>s+(t.verified_weight||0),0), income=done.reduce((s,t)=>s+(t.total_amount_rp||0),0);
  const active = trx.filter(t=>['accepted','on_the_way','weighing'].includes(t.status));
  const byId = Object.fromEntries(trx.map(t=>[t.id,t]));
  const comTotals = {};
  done.forEach(t=>(t.detail?.items||[]).forEach(it=>{ comTotals[it.commodity_name]=(comTotals[it.commodity_name]||0)+(it.qty_kg_verified||0); }));
  const comList = Object.entries(comTotals).sort((a,b)=>b[1]-a[1]);
  const maxCom = Math.max(1,...comList.map(x=>x[1]));
  const scrollTo = id => document.getElementById(id)?.scrollIntoView({behavior:'smooth'});
  return <div>
    <div className="row" style={{justifyContent:'space-between'}}>
      <div><h2 style={{margin:'2px 0'}}>{detail?.depo_name||'Depo Pengepul'}</h2>
      <span className="badge b-ok">✓ Mitra Berlisensi #MITRA-{detail?.id||user.id}</span> <span className="small muted">📍 Surabaya, Jawa Timur</span></div>
      {(()=>{ const open=isOpenNow(detail?.operational_hours); const ph=parseHours(detail?.operational_hours); return open
        ? <span className="badge" style={{background:'#DCFCE7',color:'#15803D'}}>● Buka Sekarang • s.d. {ph?.end} WIB</span>
        : <span className="badge" style={{background:'#F1F5F9',color:'#64748B'}}>● Tutup • Buka {ph?.start} WIB</span>; })()}
    </div>
    {err&&<div className="err">{err}</div>}{msg&&<div className="okmsg">{msg}</div>}
    <div className="card" style={{background:'#F2F3FF',display:'flex',gap:10,alignItems:'center',marginTop:12}}>
      <span style={{fontSize:22}}>🚚</span><span style={{flex:1}}><b>{isOpenNow(detail?.operational_hours)?'Jemputan Langsung Aktif':'Jemputan Langsung Nonaktif'}</b> <span className="small muted">• Radius {detail?.node_id?'5 km':'—'} dari depo{!isOpenNow(detail?.operational_hours)&&detail?.operational_hours?` (di luar jam operasional ${detail.operational_hours} WIB)`:''}</span></span>
      <span className="small muted">Tutup {detail?.operational_hours} WIB</span>
    </div>
    <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',marginTop:12}}>
      <div className="card"><span className="small muted">Penawaran Baru</span><span style={{float:'right',color:'#DC2626'}}>●</span><div style={{fontSize:26,fontWeight:800}}>{queue.length} <span className="small muted">Antrean</span></div><span className="badge b-bad">{queue.length?'Perlu Respons':'Tidak ada'}</span></div>
      <div className="card"><span className="small muted">Jemputan Aktif</span><span style={{float:'right'}}>🚚</span><div style={{fontSize:26,fontWeight:800}}>{active.length} <span className="small muted">Titik</span></div><span className="badge b-ok">✓ {active.filter(t=>t.status==='on_the_way').length} Armada Jalan</span></div>
      <div className="card"><span className="small muted">Total Sampah (Bulan Ini)</span><div style={{fontSize:26,fontWeight:800,color:'#14532D'}}>{tonase.toFixed(1)} <span className="small">kg</span></div><span className="small" style={{color:'#15803D',fontWeight:700}}>↗ +18% vs lalu</span></div>
      <div className="card"><span className="small muted">Saldo Kas Depo</span><div style={{fontSize:24,fontWeight:800}}>{rp(income)}</div><button className="btn secondary small pill" style={{marginTop:6}} onClick={()=>{setMsg('Top Up Saldo Kas adalah simulasi — kas naik otomatis dari transaksi selesai.'); scrollTo('atur-harga');}}>▣ Top Up Saldo</button></div>
    </div>
    <div className="wallet-quick" style={{gridTemplateColumns:'repeat(4,1fr)'}}>
      <button onClick={()=>scrollTo('atur-harga')}><span className="ic">🏷️</span>Atur Harga</button>
      <button onClick={()=>scrollTo('atur-harga')}><span className="ic">▦</span>Kategori</button>
      <button onClick={()=>scrollTo('peta-rute')}><span className="ic" style={{background:'#DCFCE7'}}>🧭</span>Peta Rute</button>
      <button onClick={()=>scrollTo('penawaran-masuk')}><span className="ic" style={{background:'#DCFCE7'}}>⚖️</span>Timbangan</button>
    </div>
    <section id="penawaran-masuk">
      <div className="row" style={{justifyContent:'space-between'}}><h3>Penawaran Masuk {queue.length>0&&<span className="badge b-bad">{queue.length} Perlu Tindakan</span>}</h3><span className="small" style={{color:'#15803D',fontWeight:700}}>Lihat Semua</span></div>
      {queue.length===0?<div className="card empty">Tidak ada penawaran menunggu.<br/><span className="small">Transaksi warga baru (submitted) akan masuk antrean FIFO di sini.</span></div>:
      queue.map((t,i)=>{ const d=byId[t.id]; const items=d?.detail?.items||[]; const estVal=items.length?items.reduce((s,x)=>s+x.qty_kg_est*x.price_per_kg,0):0;
        return <div key={t.id} className="card" style={i===0?{border:'2px solid #22C55E',marginBottom:12}:{marginBottom:12,opacity:.85}}>
          <div className="row"><span className="avatar-circle" style={{background:'#EAEDFF',color:'#15803D'}}>{(d?.seller_name||'W').split(' ').map(w=>w[0]).slice(0,2).join('')}</span>
            <span style={{flex:1}}><b>{i===0?'▶ ':''}{d?.seller_name||'Warga'}</b> {i===0&&<span className="badge b-ok">FRONT — proses sekarang</span>}<br/><span className="small muted">Surabaya • {t.id} • {t.estimated_weight} kg</span></span>
            <span className={`badge ${t.pickup_type==='jemput'?'b-amber':'b-ok'}`}>{t.pickup_type==='jemput'?'Minta Dijemput':'Antar Sendiri'}</span></div>
          <div className="estimate-box"><span><b>{items.map(x=>x.commodity_name).join(', ')||'Sampah campuran'}</b><br/><span className="small muted">{items.map(x=>`${x.qty_kg_est} kg × ${rp(x.price_per_kg)}`).join(' • ')||`Estimasi ${t.estimated_weight} kg`}</span></span>
            <span style={{textAlign:'right'}}><span className="small muted">Estimasi Nilai</span><br/><span className="amount">{rp(estVal)}</span></span></div>
          <p className="small muted" style={{margin:'0 0 10px'}}>🕐 Jadwal Jemput: Hari ini, 14:00 – 16:00 WIB (perkiraan)</p>
          {i===0?<div className="row"><button className="btn secondary pill" style={{flex:1}} onClick={()=>act(t.id,'cancelled')}>✕ Tolak / Nego</button><span style={{flex:1.4}}>{nextAction(t)}</span></div>
                   :<span className="badge b-gray">⏳ Menunggu giliran (FIFO) — hanya FRONT yang aktif</span>}
        </div>;})}
    </section>
    <section>
      <div className="row" style={{justifyContent:'space-between'}}><h3>Jemputan Sedang Berjalan</h3><span className="small muted">{active.filter(t=>t.status==='on_the_way').length} Armada Aktif</span></div>
      {active.length===0?<div className="card empty">Belum ada jemputan berjalan. Terima penawaran FRONT di atas untuk mulai.</div>:
      active.map(t=>{ const pct=Math.round(((STATUS.findIndex(s=>s[0]===t.status)+1)/5)*100); const d=byId[t.id];
        return <div key={t.id} className="card" style={{marginBottom:12}}>
          <div className="row"><span className="icon-tile green">🚚</span><span style={{flex:1}}><b>{d?.seller_name||'Warga'}</b> <span className="badge b-primary">{statusLabel(t.status)}</span><br/><span className="small muted">Memuat {t.estimated_weight} kg • {t.id}</span></span><span className="badge b-gray">ETA ~12 Menit</span></div>
          <div className="bar-track" style={{margin:'12px 0 6px'}}><div className="bar-fill" style={{width:pct+'%'}}/></div>
          <div className="row small muted" style={{justifyContent:'space-between'}}><span>GPS Pelacakan Aktif</span><span>{pct}% • menuju lokasi warga</span></div>
          <div className="row" style={{marginTop:12}}><span style={{flex:1}}>{nextAction(t)}</span>
            <button className="btn secondary pill" onClick={()=>scrollTo('peta-rute')}>🧭 Rute</button>
            <button className="btn pill" style={{background:'#4ADE80',color:'#14532D'}} onClick={()=>goDetail(t.id)}>💬 Chat Warga</button></div>
        </div>;})}
    </section>
    <section className="card" id="peta-rute">
      <h3 style={{marginTop:0}}>🧭 Peta Rute Multi-Titik (Graph)</h3>
      <GraphSVG graph={graph} highlight={route}/>
      <p className="small muted">Rute pulang terpendek depo → rumah warga: <b>{route.join(' → ')||'—'}</b> (Dijkstra).</p>
    </section>
    <section className="card">
      <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>Komoditas Masuk Terbanyak</h3><span className="small muted">Total {tonase.toFixed(0)} kg</span></div>
      {comList.length===0?<p className="empty">Belum ada komoditas selesai ditimbang.</p>:comList.slice(0,5).map(([name,kg])=>(
        <div key={name} className="row" style={{margin:'10px 0'}}><span style={{width:170}} className="small"><b>{name}</b></span><span className="bar-track" style={{flex:1}}><span className="bar-fill" style={{display:'block',width:(kg/maxCom*100)+'%'}}/></span><b className="small">{kg.toFixed(0)} kg ({tonase?Math.round(kg/tonase*100):0}%)</b></div>))}
      <p className="small muted" style={{margin:'10px 0 0'}}>🍃 Estimasi reduksi emisi CO₂ dari depo Anda: <b>−{(tonase*0.8).toFixed(0)} kg CO₂e</b></p>
    </section>
    <section className="card" id="atur-harga" style={{marginTop:14}}><h3>💰 Pengaturan Harga (Undo via Stack) &amp; Batas Jemput</h3>
      <div className="grid">{detail&&Object.entries(prices).map(([cid,price])=>{
        const p=priceList.find(x=>x.commodity_id==cid)||{};
        return <div key={cid} className="row"><span className="icon-tile green" style={{width:42,height:42}}>{p.icon||'♻️'}</span><span style={{flex:1}}><b>{p.name||`Komoditas #${cid}`}</b></span><span>Rp</span><input style={{width:130}} type="number" value={price} onChange={e=>setPrices({...prices,[cid]:e.target.value})}/><span className="muted">/kg</span></div>;
      })}</div>
      <div className="row" style={{marginTop:12}}>
        <button className="btn pill" onClick={async()=>{try{await api('/api/collector/prices',{method:'PUT',token,body:{prices:Object.entries(prices).map(([commodity_id,price_per_kg])=>({commodity_id:Number(commodity_id),price_per_kg:Number(price_per_kg)}))}}); setMsg2('Harga tersimpan. Klik Undo untuk kembali.'); await load();}catch(e){setErr(e.message);}}}>Simpan Harga</button>
        <button className="btn warn pill" onClick={async()=>{try{await api('/api/collector/prices/undo',{method:'POST',token,body:{}}); await load();}catch(e){setErr(e.message);}}}>↩️ Urungkan Perubahan Terakhir (Stack)</button>
      </div>
      <div className="row" style={{marginTop:14}}><label className="small">Batas minimal jemput (kg)</label><input style={{width:100}} type="number" step="0.5" value={minKg} onChange={e=>setMinKg(e.target.value)}/>
      <input type="range" aria-label="Geser batas minimal jemput" min="1" max="20" step="0.5" style={{width:200}} value={minKg} onChange={e=>setMinKg(e.target.value)}/><span className="small muted">slider + angka, tersinkron</span>
      <label className="small">Jam operasional</label><input style={{width:150}} value={hours} onChange={e=>setHours(e.target.value)}/>
      <button className="btn secondary small pill" onClick={async()=>{await api('/api/collector/profile',{method:'PUT',token,body:{min_pickup_weight_kg:Number(minKg),operational_hours:hours,depo_name:detail?.depo_name}}); await load();}}>Simpan Profil</button></div>
    </section>
    <section className="card" style={{marginTop:14}}><h3>🧾 Semua Transaksi Depo</h3>
      {trx.length===0?<p className="empty">Belum ada transaksi.</p>:trx.map(t=><div key={t.id} className="price-row"><span><b>{t.id}</b> · {t.estimated_weight} kg est.{t.verified_weight?` → ${t.verified_weight} kg terverifikasi`:''}<br/><span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span></span><span className="row">{nextAction(t)}<button className="btn secondary small pill" onClick={()=>goDetail(t.id)}>Detail &amp; Chat</button></span></div>)}
    </section>
  </div>;
  function setMsg2(m){ setMsg(m); }
}

/* ================= PANEL ADMIN ================= */
function AdminPanel({ token, nestedTree, reloadCategories }){
  const [stats,setStats]=useState(null); const [queue,setQueue]=useState([]); const [err,setErr]=useState(''); const [ok,setOk]=useState('');
  const [catForm,setCatForm]=useState({parent_id:'',name:'',price:''}); const [userQ,setUserQ]=useState('');
  const load=useCallback(async()=>{ try{ setStats(await api('/api/admin/stats',{token})); const w=await api('/api/admin/withdrawals',{token}); setQueue(w.queue); }catch(e){ setErr(e.message);} },[token]);
  useEffect(()=>{load();},[load]);
  if(!stats) return <div className="empty">{err||'Memuat dashboard admin…'}</div>;
  const maxKg=Math.max(1,...stats.tonase.map(t=>t.kg));
  const flat=flattenTree(nestedTree);
  const totalKg = stats.tonase.reduce((s,t)=>s+Number(t.kg||0),0);
  const pendingNominal = queue.reduce((s,m)=>s+m.nominal,0);
  const scrollTo = id => document.getElementById(id)?.scrollIntoView({behavior:'smooth'});
  const filteredUsers = stats.users.filter(u=>!userQ || (u.name+' '+u.email).toLowerCase().includes(userQ.toLowerCase()));
  return <div className="admin-layout">
    <aside className="admin-side">
      <div className="side-head">
        <div className="logo" style={{fontSize:19}}><span className="logo-badge" style={{width:36,height:36,fontSize:18}}>♻️</span>SampahKu</div>
        <div className="small muted" style={{fontWeight:800,letterSpacing:'.08em',margin:'4px 0 10px'}}>ENTERPRISE CLEARING</div>
        <span className="badge b-gray">SISTEM KLIRING B2B • v3.4-PROD (demo)</span>
      </div>
      <div style={{marginTop:12,display:'grid',gap:2}}>
        <button className="side-item active" onClick={()=>scrollTo('ringkasan-admin')}>▦ Dashboard &amp; Ringkasan</button>
        <button className="side-item" onClick={()=>scrollTo('kliring-admin')}>🧾 Kliring &amp; Transaksi {queue.length>0&&<span className="badge b-warn" style={{marginLeft:'auto'}}>{queue.length} Pending</span>}</button>
        <button className="side-item" onClick={()=>scrollTo('mitra-admin')}>🏪 Manajemen Mitra Depo</button>
        <button className="side-item" onClick={()=>scrollTo('katalog-admin')}>🏷️ Katalog &amp; Indeks Harga</button>
        <button className="side-item" onClick={()=>scrollTo('kliring-admin')}>🛡️ Verifikasi KYC &amp; Penarikan</button>
        <button className="side-item" onClick={()=>scrollTo('log-admin')}>📜 Log Audit &amp; Keamanan</button>
        <button className="side-item" onClick={()=>scrollTo('katalog-admin')}>⚙️ Pengaturan Sistem</button>
      </div>
      <div className="side-foot" style={{marginTop:18,background:'#F2F3FF',borderRadius:14,padding:12}}>
        <div className="small"><b>Status Jaringan</b> <span style={{color:'#15803D',fontWeight:800}}>● Normal</span></div>
        <div className="small muted">Node SBY-01 Online • Kliring simulasi</div>
      </div>
    </aside>
    <div className="admin-main">
      <div className="row" style={{justifyContent:'space-between'}}>
        <span className="small muted">Back-Office › <b style={{color:'#15803D'}}>Dashboard Monitoring Nasional</b></span>
        <span className="row" style={{flex:1,maxWidth:460}}><input placeholder="⌕ Cari nama, email pengguna…" value={userQ} onChange={e=>setUserQ(e.target.value)} style={{borderRadius:999}}/></span>
        <span className="row"><button className="icon-btn" aria-label="Notifikasi admin" onClick={()=>setOk(`${queue.length} penarikan menunggu kliring.`)}>🔔<span className="dot"/></button>
        <span className="avatar-circle">SA</span><span className="small"><b>Admin SampahKu</b><br/><span className="badge b-ok">Super Admin</span></span></span>
      </div>
      <div className="row" style={{justifyContent:'space-between',marginTop:14}} id="ringkasan-admin">
        <div><span className="badge b-ok">● GATEWAY LIVE: KLIRING 99,98% (demo)</span>
        <h2 style={{margin:'8px 0 4px',fontSize:28}}>Pusat Kendali Operasional &amp; Kliring Nasional</h2>
        <p className="small muted" style={{margin:0}}>Pemantauan real-time sirkulasi sampah terverifikasi, penyelesaian transfer, dan verifikasi mitra depo di seluruh Indonesia.</p></div>
        <span className="row">
          <button className="btn secondary pill" onClick={()=>{const csv='waktu,aksi,detail\n'+stats.logs.map(l=>`"${l.created_at}","${l.action}","${(l.detail||'').replaceAll('"','')}"`).join('\n'); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='sampahku-log-audit.csv'; a.click();}}>⬇ Audit CSV</button>
          <button className="btn pill" onClick={load}>⟳ Sinkronisasi Kliring</button>
        </span>
      </div>
      {err&&<div className="err">{err}</div>}{ok&&<div className="okmsg">{ok}</div>}
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',marginTop:14}}>
        <div className="stat-card"><span className="ic">⚖️</span><div className="small muted" style={{fontWeight:800}}>VOLUME TERVERIFIKASI</div><div className="stat-big">{(totalKg/1000).toLocaleString('id-ID',{maximumFractionDigits:2})} <span className="small muted">Ton</span></div><div className="bar-track" style={{marginTop:8}}><div className="bar-fill" style={{width:Math.min(100,totalKg/10)+'%'}}/></div><p className="small muted" style={{margin:'6px 0 0'}}>Target 500 Ton • {totalKg.toFixed(0)} kg tercatat</p></div>
        <div className="stat-card"><span className="ic">💳</span><div className="small muted" style={{fontWeight:800}}>GROSS GMV KLIRING</div><div className="stat-big">{rp(stats.gmv)}</div><p className="small muted" style={{margin:'6px 0 0'}}>{stats.transaction_count} sesi penimbangan</p></div>
        <div className="stat-card"><span className="ic" style={{background:'#FEF3C7'}}>⏳</span><div className="small muted" style={{fontWeight:800}}>ANTREAN PENCAIRAN DANA</div><div className="stat-big">{queue.length} <span className="small muted">Permintaan</span></div><p className="small muted" style={{margin:'6px 0 0'}}>Nominal tertunda {rp(pendingNominal)}</p></div>
        <div className="stat-card"><span className="ic">🏪</span><div className="small muted" style={{fontWeight:800}}>MITRA DEPO &amp; PENGEPUL</div><div className="stat-big">{stats.depots.length} <span className="small muted">Unit depo</span></div><p className="small muted" style={{margin:'6px 0 0'}}>{stats.users.length} pengguna terdaftar</p></div>
      </div>
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',marginTop:14}}>
        <section className="card"><div className="row" style={{justifyContent:'space-between'}}><span className="small muted" style={{fontWeight:800}}>GRAFIK SIRKULASI TERINTEGRASI</span><span className="small"><span style={{color:'#15803D'}}>●</span> Tonase (kg) <span style={{color:'#F59E0B'}}>●</span> Pencairan</span></div>
          <h3 style={{margin:'6px 0'}}>Tren Tonase Sampah &amp; Kliring</h3>
          {stats.tonase.filter(t=>t.kg>0).length===0?<p className="muted">Belum ada tonase tercatat.</p>:stats.tonase.filter(t=>t.kg>0).map(t=>(
            <div key={t.name} className="row" style={{margin:'9px 0'}}><span style={{width:170}} className="small"><b>{t.name}</b></span><div className="bar-track" style={{flex:1}}><div className="bar-fill" style={{width:(t.kg/maxKg*100)+'%'}}/></div><b className="small">{Number(t.kg).toFixed(1)} kg</b></div>))}
        </section>
        <section className="card" id="mitra-admin"><div className="row" style={{justifyContent:'space-between'}}><span className="small muted" style={{fontWeight:800}}>SEBARAN GEOGRAFIS</span><span className="badge b-ok">{stats.depots.length} Depo Aktif</span></div>
          <h3 style={{margin:'6px 0'}}>Distribusi &amp; Beban Regional</h3>
          {stats.depots.map(d=><div key={d.user_id} className="price-row"><span className="icon-tile" style={{width:44,height:44,fontSize:13,fontWeight:800}}>SBY</span><span style={{flex:1}}><b>{d.depo_name}</b><br/><span className="small muted">Surabaya • min. {d.min_pickup_weight_kg} kg • ★ {d.rating}</span></span><span className="row"><span className={`badge ${d.is_verified?'b-ok':'b-warn'}`}>{d.is_verified?'✓ Terverifikasi':'Belum'}</span><span className={`badge ${isOpenNow(d.operational_hours)?'b-ok':'b-gray'}`}>{isOpenNow(d.operational_hours)?'● Buka':'● Tutup'}</span></span></div>)}
        </section>
      </div>
      <section className="card" style={{marginTop:14}} id="kliring-admin">
        <div className="row" style={{justifyContent:'space-between'}}><div><span className="small muted" style={{fontWeight:800}}>PUSAT KLIRING PEMBAYARAN</span> <span className="badge b-bad">Live Queue ({queue.length})</span><h3 style={{margin:'6px 0 0'}}>Antrean Pencairan Dana Membutuhkan Pengawasan</h3></div>
        <button className="btn small pill" onClick={load}>⟳ Sinkronisasi</button></div>
        {queue.length===0?<p className="empty">Tidak ada penarikan menunggu.</p>:
        <table><thead><tr><th>ID &amp; Waktu</th><th>Pengguna / Mitra</th><th>Tujuan Kliring</th><th>Nominal (Rp)</th><th>Tingkat Risiko</th><th>Aksi</th></tr></thead><tbody>
        {queue.map((m,i)=><tr key={m.id} style={i===0?{background:'#F0FDF4'}:{}}>
          <td><b>{i===0?'▶ FRONT · ':''}#{m.id}</b><br/><span className="small muted">{m.created_at}</span></td>
          <td><b>{m.user_name}</b><br/><span className="small muted">Nasabah SampahPay</span></td>
          <td><span className="badge b-primary">{m.bank_channel}</span> <span className="small muted">•••• ter-sensor</span></td>
          <td><b>{rp(m.nominal)}</b></td>
          <td>{m.nominal>=50000?<span className="badge b-bad">Risiko tinggi</span>:<span className="badge b-ok">Rendah</span>}</td>
          <td>{i===0?<span className="row"><button className="btn small pill" onClick={async()=>{await api(`/api/admin/withdrawals/${m.id}/process`,{method:'POST',token,body:{approve:true}}); setOk('Penarikan disetujui (dequeue).'); load();}}>✓ Setujui</button><button className="btn danger small pill" onClick={async()=>{await api(`/api/admin/withdrawals/${m.id}/process`,{method:'POST',token,body:{approve:false}}); setOk('Ditolak — dana dikembalikan.'); load();}}>Tolak</button></span>:<span className="badge b-gray">menunggu giliran</span>}</td>
        </tr>)}
        </tbody></table>}
        <p className="small muted">Hanya permintaan FRONT yang dapat diproses (FIFO). Menolak otomatis mengembalikan saldo pengguna.</p>
      </section>
      <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(330px,1fr))',marginTop:14}}>
        <section className="card" id="mitra-admin-2"><h3>👥 Manajemen User &amp; Verifikasi Depo</h3>
          <table><thead><tr><th>Nama</th><th>Role</th><th>Saldo</th><th></th></tr></thead><tbody>
          {filteredUsers.map(u=><tr key={u.id}><td>{u.name}<br/><span className="muted small">{u.email}</span></td><td><span className="badge b-gray">{u.role}</span></td><td>{rp(u.wallet_balance)}</td><td>{u.role==='collector'&&<button className="btn secondary small pill" onClick={async()=>{await api(`/api/admin/depots/${u.id}/verify`,{method:'PATCH',token,body:{}}); load();}}>Toggle verifikasi</button>}</td></tr>)}
          </tbody></table>
          {filteredUsers.length===0&&<p className="empty">Tidak ada pengguna cocok dengan pencarian.</p>}
        </section>
        <section className="card" id="katalog-admin"><h3>🌳 Kelola Tree Kategori &amp; Indeks Harga</h3>
          <div className="row"><select style={{flex:1}} value={catForm.parent_id} onChange={e=>setCatForm({...catForm,parent_id:e.target.value})}><option value="">— induk (root/grup) —</option>{flat.map(n=><option key={n.id} value={n.id}>{'—'.repeat(n.depth)} {n.name}</option>)}</select></div>
          <div className="row" style={{marginTop:8}}><input style={{flex:2}} placeholder="Nama komoditas baru" value={catForm.name} onChange={e=>setCatForm({...catForm,name:e.target.value})}/><input style={{width:110}} type="number" placeholder="Harga acuan" value={catForm.price} onChange={e=>setCatForm({...catForm,price:e.target.value})}/>
          <button className="btn pill" onClick={async()=>{try{await api('/api/admin/categories',{method:'POST',token,body:{parent_id:catForm.parent_id?Number(catForm.parent_id):null,name:catForm.name,benchmark_price_per_kg:Number(catForm.price)||0}}); setOk('Kategori ditambahkan ke Tree.'); await reloadCategories();}catch(e){setErr(e.message);}}}>Tambah</button></div>
          <div style={{marginTop:12,maxHeight:320,overflow:'auto'}}><TreeView node={nestedTree} isAdmin onDeleteLeaf={async(id)=>{try{await api(`/api/admin/categories/${id}`,{method:'DELETE',token}); setOk('Daun dihapus dari Tree.'); await reloadCategories();}catch(e){setErr(e.message);}}}/></div>
        </section>
      </div>
      <section className="card" style={{marginTop:14}} id="log-admin"><div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>📜 Log Audit &amp; Keamanan</h3><span className="badge b-ok">● Terhubung (demo)</span></div>
        {stats.logs.map(l=><div key={l.id} className="price-row"><span><span className="badge b-primary">{l.action}</span><br/><span className="small muted">{l.detail}</span></span><span className="muted small">{l.created_at}</span></div>)}
      </section>
    </div>
  </div>;

}

/* ================= ALAMAT & TITIK PENJEMPUTAN (ala checkout Shopee) ================= */
function AddressSheet({ open, onClose, addresses, nodes, selectedId, onSelect, onSave, onDelete }){
  const [mode,setMode]=useState('list'); const [editId,setEditId]=useState(null); const [localErr,setLocalErr]=useState('');
  const blank={label:'Rumah',recipient_name:'',phone:'',full_address:'',note:'',node_id:'home',is_main:false};
  const [form,setForm]=useState(blank);
  useEffect(()=>{ if(open){ setMode('list'); setLocalErr(''); } },[open]);
  if(!open) return null;
  const nodeLabel = id => (nodes||[]).find(n=>n.id===id)?.label || id;
  const startAdd=()=>{ setForm(blank); setEditId(null); setLocalErr(''); setMode('form'); };
  const startEdit=(a)=>{ setForm({...a,is_main:!!a.is_main}); setEditId(a.id); setLocalErr(''); setMode('form'); };
  const submit=async(e)=>{ e.preventDefault(); try{ await onSave({...form,is_main:form.is_main?1:0},editId); setMode('list'); }catch(err){ setLocalErr(err.message); } };
  return <div className="addr-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Alamat saya">
    <div className="addr-sheet" onClick={e=>e.stopPropagation()}>
      <div className="addr-grab" aria-hidden="true"/>
      <div className="row" style={{justifyContent:'space-between'}}>
        <h3 style={{margin:0}}>{mode==='form'?(editId?'Ubah Alamat':'Tambah Alamat Baru'):'Alamat Saya'}</h3>
        <button className="icon-btn" aria-label="Tutup" onClick={onClose}>✕</button>
      </div>
      {localErr&&<div className="err">{localErr}</div>}
      {mode==='list'&&<>
        {addresses.length===0&&<p className="empty">Belum ada alamat tersimpan.<br/>Tambahkan alamat penjemputan pertamamu.</p>}
        <div className="grid" style={{marginTop:12}}>
          {addresses.map(a=>(
            <div key={a.id} className={`addr-item ${a.id===selectedId?'selected':''}`} onClick={()=>{onSelect?.(a); onClose();}} role="button" tabIndex={0}>
              <span className="radio-dot" style={a.id===selectedId?{background:'#15803D',borderColor:'#15803D',color:'#fff'}:{}}>{a.id===selectedId?'✓':''}</span>
              <span style={{flex:1}}>
                <b>{a.label||'Rumah'}</b> {a.is_main===1&&<span className="badge b-ok">Utama</span>}<br/>
                <span className="small"><b>{a.recipient_name}</b>{a.phone?` • ${a.phone}`:''}</span><br/>
                <span className="small muted">{a.full_address}</span><br/>
                <span className="small muted">📍 Titik: {nodeLabel(a.node_id)}{a.note?` • ${a.note}`:''}</span>
              </span>
              <span className="row" style={{flexWrap:'nowrap'}}>
                <button type="button" className="btn secondary small pill" onClick={e=>{e.stopPropagation(); startEdit(a);}}>Ubah</button>
                <button type="button" className="btn danger small pill" onClick={e=>{e.stopPropagation(); if(window.confirm('Hapus alamat ini?')) onDelete(a.id);}}>Hapus</button>
              </span>
            </div>))}
        </div>
        <button type="button" className="btn pill" style={{width:'100%',marginTop:16}} onClick={startAdd}>＋ Tambah Alamat Baru</button>
      </>}
      {mode==='form'&&<form onSubmit={submit} style={{marginTop:8}}>
        <label className="field-label">Label alamat</label>
        <select required value={form.label} onChange={e=>setForm({...form,label:e.target.value})}><option>Rumah</option><option>Kantor</option><option>Lainnya</option></select>
        <label className="field-label">Nama penerima</label>
        <input required placeholder="Nama penerima" value={form.recipient_name} onChange={e=>setForm({...form,recipient_name:e.target.value})}/>
        <label className="field-label">Nomor HP / WhatsApp</label>
        <input placeholder="08xx-xxxx-xxxx" value={form.phone||''} onChange={e=>setForm({...form,phone:e.target.value})}/>
        <label className="field-label">Alamat lengkap</label>
        <textarea required rows={3} placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota" value={form.full_address} onChange={e=>setForm({...form,full_address:e.target.value})} style={{width:'100%',fontFamily:'inherit',fontSize:16,padding:'12px 14px',border:'1px solid #CBD5E1',borderRadius:12}}/>
        <label className="field-label">📍 Titik penjemputan (di peta)</label>
        <select value={form.node_id} onChange={e=>setForm({...form,node_id:e.target.value})}>
          {(nodes&&nodes.length?nodes:[{id:'home',label:'Rumah Anda'}]).map(n=><option key={n.id} value={n.id}>{n.label}</option>)}
        </select>
        <label className="field-label">Catatan / patokan untuk pengepul (opsional)</label>
        <input placeholder="Mis. pagar garasi hitam, dekat warung Bu Tini" value={form.note||''} onChange={e=>setForm({...form,note:e.target.value})}/>
        <label className="row small" style={{margin:'14px 0'}}><input type="checkbox" checked={!!form.is_main} onChange={e=>setForm({...form,is_main:e.target.checked})}/> Jadikan alamat utama</label>
        <div className="row">
          <button type="button" className="btn secondary pill" style={{flex:1}} onClick={()=>setMode('list')}>← Kembali</button>
          <button type="submit" className="btn pill" style={{flex:1.4}}>Simpan Alamat</button>
        </div>
      </form>}
    </div>
  </div>;
}

/* ================= APLIKASI UTAMA ================= */
export default function App(){
  const [token,setToken]=useState(()=>sessionStorage.getItem('sk_token')||'');
  const [user,setUser]=useState(()=>{ try{return JSON.parse(sessionStorage.getItem('sk_user')||'null');}catch{return null;} });
  // Bersihkan sisa sesi lama di localStorage agar tidak tercampur antar-tab.
  useEffect(()=>{ localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user'); },[]);
  const [view,setView]=useState('beranda');
  const [err,setErr]=useState(''); const [ok,setOk]=useState('');
  const [authForm,setAuthForm]=useState({name:'',email:'',password:'',phone:'',pin:'123456'}); const [authMode,setAuthMode]=useState('login');
  const [showPw,setShowPw]=useState(false); const [loginSeg,setLoginSeg]=useState('warga'); const [remember,setRemember]=useState(true);
  const [forgotStep,setForgotStep]=useState(1); const [forgotEmail,setForgotEmail]=useState(''); const [resetCode,setResetCode]=useState(''); const [newPassword,setNewPassword]=useState(''); const [resetInfo,setResetInfo]=useState('');
  const [collectors,setCollectors]=useState([]); const [search,setSearch]=useState(''); const [sort,setSort]=useState('distance'); const [catId,setCatId]=useState('all'); const [pickupOnly,setPickupOnly]=useState(false);
  const [nestedTree,setNestedTree]=useState(null); const [flatCats,setFlatCats]=useState([]);
  const [graph,setGraph]=useState(null);
  const [selectedCollector,setSelectedCollector]=useState(null); const [detailWeights,setDetailWeights]=useState({});
  const cartRef=useRef(new LinkedList()); const cartUndoRef=useRef(new Stack()); const [cartCollector,setCartCollector]=useState(null);
  const [,setCartTick]=useState(0); const bumpCart=()=>setCartTick(x=>x+1);
  const [trxList,setTrxList]=useState([]); const [selectedTrx,setSelectedTrx]=useState(null);
  const [chatMsg,setChatMsg]=useState(''); const [wallet,setWallet]=useState(null);
  const [pendingPhoto,setPendingPhoto]=useState(null); const [camOpen,setCamOpen]=useState(false);
  const camStreamRef=useRef(null); const videoRef=useRef(null); const camFileRef=useRef(null);
  const stopCam=()=>{ camStreamRef.current?.getTracks().forEach(tr=>tr.stop()); camStreamRef.current=null; setCamOpen(false); };
  useEffect(()=>()=>{ camStreamRef.current?.getTracks().forEach(tr=>tr.stop()); },[]);
  const openCamera=async()=>{
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
      camStreamRef.current=stream; setCamOpen(true);
      setTimeout(()=>{ if(videoRef.current) videoRef.current.srcObject=stream; },60);
    }catch{ camFileRef.current?.click(); } // tanpa kamera/izin ditolak -> pemilih file (galeri juga bisa)
  };
  const capturePhoto=()=>{
    const v=videoRef.current; if(!v||!v.videoWidth) return;
    const scale=Math.min(1,900/Math.max(v.videoWidth,v.videoHeight,1));
    const c=document.createElement('canvas'); c.width=Math.round(v.videoWidth*scale); c.height=Math.round(v.videoHeight*scale);
    c.getContext('2d').drawImage(v,0,0,c.width,c.height);
    setPendingPhoto(c.toDataURL('image/jpeg',0.72)); stopCam();
  };
  const onPickPhoto=async(e)=>{ const f=e.target.files?.[0]; e.target.value=''; if(!f) return; try{ setPendingPhoto(await compressImageFile(f)); }catch{ setErr('Foto tidak valid — coba gambar lain ya.'); } };
  const [withdraw,setWithdraw]=useState({amount:'',bank_channel:'BCA',pin:'',dest:''}); const [mutFilter,setMutFilter]=useState({from:'',to:''});
  const [pinStep,setPinStep]=useState(1); const [pinOrder,setPinOrder]=useState(()=>shuffleDigits());
  const [showBalance,setShowBalance]=useState(true); const [autoCash,setAutoCash]=useState(true); const [lastWithdraw,setLastWithdraw]=useState(null);
  const [payMethod,setPayMethod]=useState('sampahpay');
  const [addresses,setAddresses]=useState([]); const [selectedAddressId,setSelectedAddressId]=useState(null); const [addrSheetOpen,setAddrSheetOpen]=useState(false);
  const [sched,setSched]=useState('today'); const [agreeTerms,setAgreeTerms]=useState(false);
  const [toast,setToast]=useState(null); const toastTimer=useRef(null);
  const showToast=(msg,label,action)=>{ setToast({msg,label,action}); clearTimeout(toastTimer.current); toastTimer.current=setTimeout(()=>setToast(null),6000); };
  const [loadingCollectors,setLoadingCollectors]=useState(true); const firstLoadRef=useRef(true);

  const saveAuth=(data)=>{ sessionStorage.setItem('sk_token',data.token); sessionStorage.setItem('sk_user',JSON.stringify(data.user)); setToken(data.token); setUser(data.user); setErr(''); };
  const logout=()=>{ sessionStorage.removeItem('sk_token'); sessionStorage.removeItem('sk_user'); localStorage.removeItem('sk_token'); localStorage.removeItem('sk_user'); setToken(''); setUser(null); setView('beranda'); };
  const doLogin=async(email,password)=>{ const d=await api('/api/auth/login',{method:'POST',body:{email,password}}); saveAuth(d); };
  const reloadCategories=useCallback(async()=>{
    const c=await api('/api/categories/tree',{token:token||undefined}).catch(()=>null); if(c){ setNestedTree(c.tree); setFlatCats(flattenTree(c.tree)); }
  },[token]);
  const loadCollectors=useCallback(async()=>{
    if(firstLoadRef.current) setLoadingCollectors(true);
    try{ const qs=new URLSearchParams({sort,q:search}); const d=await api(`/api/collectors?${qs}`); setCollectors(d.collectors); }catch(e){ setErr(e.message); }
    finally{ setLoadingCollectors(false); firstLoadRef.current=false; }
  },[search,sort]);
  const loadGraph=useCallback(async()=>{ try{ setGraph(await api('/api/graph',{token:token||undefined})); }catch{} },[token]);
  const loadTrx=useCallback(async()=>{ if(!token) return; const d=await api('/api/transactions',{token}); setTrxList(d.transactions); },[token]);
  const loadWallet=useCallback(async()=>{ if(!token) return; setWallet(await api('/api/wallet',{token})); },[token]);
  const loadAddresses=useCallback(async()=>{ if(!token) return; try{ const d=await api('/api/addresses',{token}); setAddresses(d.addresses); setSelectedAddressId(cur=>cur ?? (d.addresses.find(a=>a.is_main===1)?.id ?? d.addresses[0]?.id ?? null)); }catch{} },[token]);

  useEffect(()=>{ if(token){ loadCollectors(); loadGraph(); reloadCategories(); loadTrx(); loadWallet(); loadAddresses(); } },[token,loadCollectors,loadGraph,reloadCategories,loadTrx,loadWallet,loadAddresses]);
  // View awal mengikuti role — tanpa ini login pengepul/admin membuka halaman kosong (view 'beranda' warga).
  const [nowTick,setNowTick]=useState(()=>new Date());
  useEffect(()=>{ const iv=setInterval(()=>setNowTick(new Date()),60000); return ()=>clearInterval(iv); },[]);
  const roleKey = user?.role || '';
  useEffect(()=>{ if(roleKey==='collector') setView('collector'); else if(roleKey==='admin') setView('admin'); else if(roleKey==='warga') setView('beranda'); },[roleKey]);
  useEffect(()=>{ if(selectedTrx&&token){ api(`/api/transactions/${selectedTrx.id}`,{token}).then(d=>setSelectedTrx(d.transaction)).catch(()=>{}); } },[view]); // refresh saat kembali ke detail
  useEffect(()=>{
    if(view!=='trxDetail'||!selectedTrx?.id||!token) return;
    const id=selectedTrx.id;
    const iv=setInterval(async()=>{ try{ const d=await api(`/api/transactions/${id}`,{token}); setSelectedTrx(prev=>prev&&prev.id===id?d.transaction:prev); }catch{} },5000);
    return ()=>clearInterval(iv);
  },[view,selectedTrx?.id,token]);

  const cartItems=cartRef.current.toArray();
  const cartTotal=cartItems.reduce((s,i)=>s+i.weight_kg*i.price_per_kg,0);
  const cartWeight=cartItems.reduce((s,i)=>s+Number(i.weight_kg),0);
  const minPickup=cartCollector?.min_pickup_weight_kg??0;
  const [pickupChoice,setPickupChoice]=useState(null);
  const pickupMode = cartWeight<minPickup ? 'antar' : (pickupChoice==='antar'?'antar':'jemput');
  useEffect(()=>{ setPickupChoice(null); },[cartCollector?.id]);
  const trxEstTotal = selectedTrx ? (selectedTrx.items||[]).reduce((s,i)=>s+(i.qty_kg_est||0)*i.price_per_kg,0) : 0;
  const ecoKg = trxList.filter(t=>t.status==='completed').reduce((s,t)=>s+(t.verified_weight||0),0);
  const lastCredit = (wallet?.mutations||[]).find(m=>m.type==='credit');
  const submitWithdraw=async()=>{
    const amt=Number(withdraw.amount), bank=withdraw.bank_channel;
    try{ const r=await api('/api/wallet/withdraw',{method:'POST',token,body:{amount:amt,bank_channel:bank,pin:withdraw.pin}});
      setOk(`Penarikan ${rp(amt)} ke ${bank} terkirim (ref #${r.mutation_id}). Biaya admin: Rp0. Menunggu kliring admin (simulasi).`);
      setWithdraw({amount:'',bank_channel:'BCA',pin:'',dest:''}); setPinStep(1);
      loadWallet(); const me=await api('/api/me',{token}); setUser(me.user); sessionStorage.setItem('sk_user',JSON.stringify(me.user));
      setLastWithdraw({amount:amt,bank,ref:r.mutation_id,balanceAfter:me.user.wallet_balance,when:new Date()});
    }catch(e){ setErr(e.message); }
  };

  const selectedAddress = addresses.find(a=>a.id===selectedAddressId) || addresses.find(a=>a.is_main===1) || addresses[0] || null;
  const nodeLabel = id => graph?.nodes?.find(n=>n.id===id)?.label || id;
  const saveAddress=async(payload,id)=>{
    const d = id ? await api(`/api/addresses/${id}`,{method:'PUT',token,body:payload}) : await api('/api/addresses',{method:'POST',token,body:payload});
    await loadAddresses(); if(d.address) setSelectedAddressId(d.address.id);
    setOk(id?'Alamat diperbarui.':'Alamat baru tersimpan.'); return d;
  };
  const deleteAddress=async(id)=>{ try{ await api(`/api/addresses/${id}`,{method:'DELETE',token}); if(selectedAddressId===id) setSelectedAddressId(null); await loadAddresses(); setOk('Alamat dihapus.'); }catch(e){ setErr(e.message); } };
  const setMainAddress=async(id)=>{ try{ await api(`/api/addresses/${id}/main`,{method:'PATCH',token,body:{}}); await loadAddresses(); setSelectedAddressId(id); setOk('Alamat utama diperbarui.'); }catch(e){ setErr(e.message); } };
  const addToCart=(collector,price,weight)=>{
    if(!weight||Number(weight)<=0){ setErr('Isi berat estimasi dulu (kg)'); return; }
    if(cartItems.length&&cartCollector?.id!==collector.id){ if(!confirm('Keranjang berisi depo lain. Ganti ke depo ini?')) return; cartRef.current.clear(); cartUndoRef.current.clear(); }
    setCartCollector(collector); setErr('');
    cartRef.current.insertLast({commodity_id:price.commodity_id,name:price.name,icon:price.icon,weight_kg:Number(weight),price_per_kg:price.price_per_kg});
    bumpCart(); setOk(`${price.name} masuk keranjang setoran.`);
  };
  const deleteCartItem=(idx)=>{
    const removed=cartRef.current.deleteAt(idx);
    if(removed!==undefined){ cartUndoRef.current.push({item:removed,index:idx}); bumpCart();
      showToast(`“${removed.name}” dibatalkan dari keranjang.`, 'Urungkan', ()=>undoCart()); }
  };
  const undoCart=()=>{
    const p=cartUndoRef.current.pop();
    if(p){ cartRef.current.insertAt(p.index,p.item); bumpCart(); setOk('Undo: item keranjang dikembalikan (Stack pop).'); }
    else setErr('Tidak ada yang bisa di-undo');
  };
  const checkout=async()=>{
    if(pickupMode==='jemput' && !selectedAddress){ setErr('Tambah alamat penjemputan dulu ya — klik “Tambah Alamat” pada kartu Penjemputan Sampah.'); setAddrSheetOpen(true); return; }
    try{
      const r=await api('/api/transactions',{method:'POST',token,body:{collector_id:cartCollector.id,pickup_type:pickupMode,payment_method:payMethod,address_id:selectedAddress?.id||null,items:cartItems.map(i=>({commodity_id:i.commodity_id,weight_kg:i.weight_kg}))}});
      try{ await api(`/api/transactions/${r.id}/chat`,{method:'POST',token,body:{message:`Halo, saya pilih jadwal ${sched==='today'?'Hari ini, 14:00–16:00 WIB':'Besok, 09:00–11:00 WIB'} (${r.pickup_type==='jemput'?'Jemput ke rumah':'Antar Sendiri ke Depo'})${selectedAddress?` • Alamat: ${selectedAddress.recipient_name}, ${selectedAddress.full_address}`:''}. Terima kasih.`}}); }catch{}
      cartRef.current.clear(); cartUndoRef.current.clear(); setCartCollector(null); bumpCart();
      setOk(`Transaksi ${r.id} dibuat — ${r.pickup_type==='jemput'?'🛵 Jemput':'🧍 Antar Sendiri ke Depo'}${r.forced_dropoff?' (otomatis, di bawah batas minimal)':''}.`);
      await loadTrx(); setView('transaksi');
    }catch(e){ setErr(e.message); }
  };
  const openCollector=async(c)=>{
    const d=await api(`/api/collectors/${c.id}`,{token}); setSelectedCollector({...d.collector,prices:d.prices,distance_km:d.collector.distance_km??c.distance_km}); setDetailWeights({}); setView('detail'); window.scrollTo(0,0);
  };
  const openTrx=async(id)=>{ const d=await api(`/api/transactions/${id}`,{token}); setSelectedTrx(d.transaction); setView('trxDetail'); };
  const sendChat=async(msg,imageData=null)=>{
    const text=(msg||chatMsg).trim(); if(!text && !imageData) return;
    try{ const d=await api(`/api/transactions/${selectedTrx.id}/chat`,{method:'POST',token,body:{message:text,...(imageData?{image_data:imageData}:{})}}); setSelectedTrx(d.transaction); setChatMsg(''); setPendingPhoto(null); await loadTrx(); }catch(e){ setErr(e.message); }
  };

  /* filter kategori: depo harus menjual komoditas di sub-tree terpilih */
  const filteredCollectors=useMemo(()=>{
    let base=collectors;
    if(pickupOnly) base=base.filter(c=>c.min_pickup_weight_kg<=5);
    if(catId==='all') return base;
    const node=flatCats.find(c=>c.id===catId); if(!node) return base;
    const ids=new Set(descendantLeafIds(node));
    return base.filter(c=>(c.prices||[]).some(p=>ids.has(p.commodity_id)));
  },[collectors,catId,flatCats,pickupOnly]);
  const topCats=nestedTree?.children||[];
  const nearestPath=useMemo(()=>{
    if(!graph||!collectors.length) return [];
    const g=new Graph(); graph.nodes.forEach(n=>g.addNode(n.id,n.label)); graph.edges.forEach(e=>g.addEdge(e.from,e.to,e.weight));
    const near=collectors.filter(c=>c.distance_km!=null).sort((a,b)=>a.distance_km-b.distance_km)[0];
    return near?g.shortestPath('home',near.node_id).path:[];
  },[graph,collectors]);

  if(!user||!token) return <div className="auth-page">
    <div className="border-shell">
      <div className={`auth-card ${authMode==='register'?'active':''}`} role="group" aria-label="Autentikasi akun SampahKu">
        <div className="curved-shape" aria-hidden="true"/>
        <div className="curved-shape2" aria-hidden="true"/>

        <section className="form-box login" aria-label="Masuk" aria-hidden={authMode==='register'}>
          {authMode==='forgot' ? <>
            <p className="auth-brand">♻️ SampahKu</p>
            <h1 className="form-title">Lupa Sandi</h1>
            <p className="form-subtitle">{forgotStep===1?'Masukkan email akunmu — kami buatkan kode reset 6 digit.':'Masukkan kode reset dan sandi barumu.'}</p>
            {resetInfo&&<div className="okmsg" style={{margin:'10px 0 0'}}>{resetInfo}</div>}
            <form onSubmit={async(e)=>{e.preventDefault(); try{
              if(forgotStep===1){ const r=await api('/api/auth/forgot-password',{method:'POST',body:{email:forgotEmail}}); setErr(`Kode reset Anda: ${r.demo_code} — masukkan di bawah ini (berlaku 15 menit)`); setResetInfo('Kode berhasil dibuat — periksa notifikasi di bagian atas layar.'); setForgotStep(2); }
              else { const r=await api('/api/auth/reset-password',{method:'POST',body:{email:forgotEmail,reset_code:resetCode,new_password:newPassword}}); setErr(''); setAuthMode('login'); setForgotStep(1); setResetInfo(r.message); }
            }catch(err){setErr(err.message);}}}>
              <div className="input-box">
                <input type="text" id="forgotEmail" placeholder=" " autoComplete="email" required disabled={forgotStep===2} value={forgotEmail} onChange={e=>setForgotEmail(e.target.value)}/>
                <label htmlFor="forgotEmail">Email akun</label>
              </div>
              {forgotStep===2&&<>
                <div className="input-box">
                  <input type="text" id="resetCode" placeholder=" " required inputMode="numeric" maxLength={6} value={resetCode} onChange={e=>setResetCode(e.target.value)}/>
                  <label htmlFor="resetCode">Kode reset 6 digit</label>
                </div>
                <div className="input-box">
                  <input type={showPw?'text':'password'} id="newPassword" placeholder=" " autoComplete="new-password" required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/>
                  <label htmlFor="newPassword">Sandi baru (min. 6 karakter)</label>
                  <button className="password-toggle" type="button" aria-label={showPw?'Sembunyikan sandi':'Tampilkan sandi'} onClick={()=>setShowPw(!showPw)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>
                  </button>
                </div>
              </>}
              <button type="submit" className="btn-submit">{forgotStep===1?'Kirim Kode Reset':'Reset Sandi'}</button>
              <p className="switch-row"><button type="button" className="switch-btn" onClick={()=>{setAuthMode('login'); setForgotStep(1); setResetInfo(''); setErr('');}}>← Kembali Masuk</button></p>
            </form>
          </> : <>
            <p className="auth-brand">♻️ SampahKu</p>
            <h1 className="form-title">Masuk</h1>
            <p className="form-subtitle">Selamat datang kembali. Silakan masuk ke akun Anda.</p>
            {resetInfo&&<div className="okmsg" style={{margin:'10px 0 0'}}>{resetInfo}</div>}
            <form onSubmit={async(e)=>{e.preventDefault(); try{await doLogin(authForm.email,authForm.password);}catch(err){setErr(err.message);}}}>
              <div className="input-box">
                <input type="text" id="loginEmail" placeholder=" " autoComplete="username" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})}/>
                <label htmlFor="loginEmail">Email / Nomor Ponsel</label>
              </div>
              <div className="input-box">
                <input type={showPw?'text':'password'} id="loginPassword" placeholder=" " autoComplete="current-password" required value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})}/>
                <label htmlFor="loginPassword">Kata Sandi / PIN</label>
                <button className="password-toggle" type="button" aria-label={showPw?'Sembunyikan sandi':'Tampilkan sandi'} title={showPw?'Sembunyikan sandi':'Tampilkan sandi'} onClick={()=>setShowPw(!showPw)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>
                </button>
              </div>
              <div className="form-options">
                <label className="remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> <span>Ingat saya</span></label>
                <button type="button" className="text-link" onClick={()=>{setAuthMode('forgot'); setForgotStep(1); setForgotEmail(authForm.email||''); setResetInfo(''); setErr('');}}>Lupa sandi?</button>
              </div>
              <button type="submit" className="btn-submit">Masuk</button>
              <p className="switch-row">Belum punya akun? <button type="button" className="switch-btn" onClick={()=>{setAuthMode('register'); setErr('');}}>Daftar</button></p>
              <p className="demo-row">Masuk cepat demo:
                <button type="button" onClick={async()=>{try{await doLogin('warga@demo.id','demo1234');}catch(err){setErr(err.message);}}}>Warga</button>·
                <button type="button" onClick={async()=>{try{await doLogin('collector1@demo.id','demo1234');}catch(err){setErr(err.message);}}}>Pengepul</button>·
                <button type="button" onClick={async()=>{try{await doLogin('admin@demo.id','demo1234');}catch(err){setErr(err.message);}}}>Admin</button>
              </p>
            </form>
          </>}
        </section>

        <section className="form-box register" aria-label="Buat akun baru" aria-hidden={authMode!=='register'}>
          <h1 className="form-title">Daftar</h1>
          <p className="form-subtitle">Buat akun warga baru hanya dalam beberapa langkah.</p>
          <form onSubmit={async(e)=>{e.preventDefault(); try{saveAuth(await api('/api/auth/register',{method:'POST',body:authForm}));}catch(err){setErr(err.message);}}}>
            <div className="input-box">
              <input type="text" id="regName" placeholder=" " autoComplete="name" required value={authForm.name} onChange={e=>setAuthForm({...authForm,name:e.target.value})}/>
              <label htmlFor="regName">Nama Lengkap</label>
            </div>
            <div className="input-box">
              <input type="email" id="regEmail" placeholder=" " autoComplete="email" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})}/>
              <label htmlFor="regEmail">Email</label>
            </div>
            <div className="input-box">
              <input type="text" id="regPhone" placeholder=" " autoComplete="tel" value={authForm.phone} onChange={e=>setAuthForm({...authForm,phone:e.target.value})}/>
              <label htmlFor="regPhone">Nomor WhatsApp / Ponsel</label>
            </div>
            <div className="input-box">
              <input type={showPw?'text':'password'} id="regPassword" placeholder=" " autoComplete="new-password" required value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})}/>
              <label htmlFor="regPassword">Kata Sandi</label>
              <button className="password-toggle" type="button" aria-label={showPw?'Sembunyikan sandi':'Tampilkan sandi'} title={showPw?'Sembunyikan sandi':'Tampilkan sandi'} onClick={()=>setShowPw(!showPw)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>
              </button>
            </div>
            <div className="input-box">
              <input type="text" id="regPin" placeholder=" " inputMode="numeric" maxLength={6} value={authForm.pin} onChange={e=>setAuthForm({...authForm,pin:e.target.value})}/>
              <label htmlFor="regPin">PIN SampahPay (6 digit)</label>
            </div>
            <button type="submit" className="btn-submit">Buat Akun</button>
            <p className="switch-row">Sudah punya akun? <button type="button" className="switch-btn" onClick={()=>{setAuthMode('login'); setErr('');}}>Masuk</button></p>
          </form>
        </section>

        <aside className="info-content login" aria-hidden={authMode==='register'}>
          <h2 className="gold-heading">Selamat Datang<br/><em>Kembali!</em></h2>
          <p className="info-copy">Masuk untuk melanjutkan setoran sampah dan saldo SampahPay-mu.</p>
          <div className="ornament" aria-hidden="true"><span/><i/><span/></div>
        </aside>
        <aside className="info-content register" aria-hidden={authMode!=='register'}>
          <h2 className="gold-heading">Halo,<br/><em>Warga Baru!</em></h2>
          <p className="info-copy">Buat akunmu dalam hitungan detik.</p>
          <div className="ornament" aria-hidden="true"><span/><i/><span/></div>
        </aside>
      </div>
    </div>
    <p className="page-note">SampahKu — Ubah Sampah Jadi Berkah &amp; Saldo</p>
    {err&&<div className="auth-toast" role="alert" onClick={()=>setErr('')}>{err}</div>}
  </div>;

  const navItems = user.role==='collector'
    ? [['collector','🏪 Dashboard']]
    : user.role==='admin'
    ? [['admin','🛡️ Admin'],['transaksi','🧾 Transaksi'],['lab','🧪 Lab']]
    : [['beranda','🏠 Beranda'],['transaksi','🧾 Transaksi'],['dompet','💰 Dompet']];

  return <div>
    <header className="topbar">
      <div className="logo"><span className="logo-badge">♻️</span><span>Sampah<span className="gold">Ku</span></span>
        {user.role==='collector'&&(()=>{ const ph=parseHours(collectors.find(c=>c.id===user.id)?.operational_hours); const open=isOpenNow(collectors.find(c=>c.id===user.id)?.operational_hours,nowTick); return open
          ? <span className="badge" style={{background:'#DCFCE7',color:'#15803D'}}>● Buka • s.d. {ph?.end} WIB</span>
          : <span className="badge" style={{background:'rgba(255,255,255,.85)',color:'#64748B'}}>● Tutup • Buka {ph?.start} WIB</span>; })()}
      </div>
      <nav className="row hide-mobile">{navItems.map(([k,label])=><button key={k} className={`navbtn ${view===k||(k==='beranda'&&view==='detail')||(k==='transaksi'&&view==='trxDetail')?'active':''}`} onClick={()=>setView(k)}>{label}</button>)}</nav>
      <span style={{flex:1}}/>
      {user.role==='warga'&&<span className="wallet-chip">💰 {rp(user.wallet_balance)}</span>}
      <button className="icon-btn hide-mobile" aria-label="Notifikasi" onClick={()=>setOk('Tidak ada notifikasi baru. Transaksi & saldo tampil di Beranda/Transaksi.')} title="Notifikasi">🔔<span className="dot"/></button>
      <span className="avatar-circle" title={`${user.name} (${user.role})`}>{user.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
      <button className="btn ghost-green small hide-mobile" onClick={logout}>Keluar</button>
    </header>
    <main className="wrap wrap-wide">
      {err&&<div className="err" onClick={()=>setErr('')}>{err}</div>}
      {ok&&<div className="okmsg" onClick={()=>setOk('')}>{ok}</div>}

      {view==='lab'&&user.role==='admin'&&<LabPanel nestedTree={nestedTree} token={token}/>}
      {view==='collector'&&user.role==='collector'&&<CollectorPanel token={token} user={user} goDetail={openTrx}/>}
      {view==='admin'&&user.role==='admin'&&<AdminPanel token={token} nestedTree={nestedTree} reloadCategories={reloadCategories}/>}

      {view==='beranda'&&user.role==='warga'&&<>
        <div className="row" style={{justifyContent:'space-between',marginBottom:10}}>
          <div><div style={{fontSize:21,fontWeight:800}}>Halo, {user.name.split(' ')[0]} 👋</div>
          <div className="small muted">📍 Rumah Anda • Surabaya — depo dihitung dari lokasimu</div></div>
          <span className="badge b-ok">● Lokasi aktif</span>
        </div>
        <div className="hero"><h1>Ubah Sampah Jadi Berkah &amp; Saldo</h1><p>Setor rongsokan ke depo terdekat — dijemput, ditimbang transparan, dibayar ke SampahPay. SDG 11 &amp; 12 dari rumahmu.</p></div>
        <form className="input-icon" style={{marginBottom:12}} onSubmit={e=>{e.preventDefault(); loadCollectors(); document.getElementById('hasil-pencarian')?.scrollIntoView({behavior:'smooth',block:'start'}); e.currentTarget.querySelector('input')?.blur();}}>
          <span className="fi">⌕</span>
          <input style={{borderRadius:999,paddingLeft:46,paddingRight:56}} placeholder="Cari pengepul / depo… (mis. Berkah)" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Cari pengepul atau depo"/>
          <button type="submit" className="search-btn" aria-label="Cari sekarang">⌕</button>
        </form>
        <div className="row small" style={{marginBottom:8}}><span className="muted" style={{fontWeight:800}}>↕ URUTKAN:</span>
          {[['price','📈 Harga Tertinggi'],['distance','🧭 Jarak Terdekat'],['rating','★ Rating']].map(([k,l])=>(
            <button key={k} className={`chip ${sort===k?'active':''}`} style={{minHeight:40}} onClick={()=>setSort(k)}>{l}</button>))}
        </div>
        <div className="row small" style={{marginBottom:12}}><span className="muted" style={{fontWeight:800}}>⧩ FILTER:</span>
          <button className={`chip ${pickupOnly?'active':''}`} style={{minHeight:40}} onClick={()=>setPickupOnly(!pickupOnly)}>🚚 Bisa Jemput {pickupOnly?'✓':''}</button>
          <button className={`chip ${catId==='all'?'active':''}`} style={{minHeight:40}} onClick={()=>setCatId('all')}>Semua Kategori</button>
        </div>
        <div className="row" style={{overflowX:'auto',flexWrap:'nowrap',paddingBottom:6,marginBottom:12}}>
          <button className={`chip ${catId==='all'?'active':''}`} onClick={()=>setCatId('all')}>♻️ Semua</button>
          {topCats.map(c=><button key={c.id} className={`chip ${catId===c.id?'active':''}`} onClick={()=>setCatId(c.id)}>{c.icon} {c.name}</button>)}
        </div>
        <section className="card offer-card" style={{marginBottom:14}}><div className="offer-banner plain"><span>🗺️ Peta Pengepul &amp; Rute Terpendek</span><span className="badge b-ok">● Live</span></div>
          <div className="offer-body"><GraphSVG graph={graph} highlight={nearestPath}/>
          <p className="small muted">Jalur hijau = <b>Dijkstra dari Rumah Anda</b>: {nearestPath.join(' → ')||'—'} (Graph adjacency-list buatan sendiri)</p></div>
        </section>
        <h3 id="hasil-pencarian" style={{margin:'4px 0',scrollMarginTop:90}}>{filteredCollectors.length} Pengepul di Sekitarmu <span className="badge" style={{background:'#DCFCE7',color:'#15803D'}}>Live</span></h3>
        <p className="small muted">Radius ±5 km • Patokan harga: harga/kg tertinggi tiap depo • diurutkan mergeSort{(catId!=='all'||search||pickupOnly)&&<> · <button className="chip" style={{minHeight:36,padding:'4px 12px'}} onClick={()=>{setCatId('all'); setSearch(''); setPickupOnly(false);}}>× Hapus filter</button></>}</p>
        {loadingCollectors?<div className="grid grid2" aria-label="Memuat depo">{[1,2].map(i=><div key={i} className="card"><div className="skeleton" style={{height:58,width:'70%'}}/><div className="skeleton" style={{height:18,marginTop:12,width:'90%'}}/><div className="skeleton" style={{height:18,marginTop:8,width:'55%'}}/></div>)}</div>
        :filteredCollectors.length===0?<div className="card empty">Tidak ada depo untuk filter ini.<br/><button className="btn secondary small" style={{marginTop:10}} onClick={()=>{setCatId('all'); setSearch('');}}>Lihat semua depo</button></div>:
        <><div className="grid grid2">{filteredCollectors.map((c,ci)=>(
          <article key={c.id} className="card offer-card collector-card">
            <div className={`offer-banner ${ci===0&&sort==='price'?'':'plain'}`} style={ci===0&&sort==='price'?{}:{background:'#F8FAFC',color:'#64748B'}}>
              <span>{ci===0&&sort==='price'?'🏅 PILIHAN TERBAIK KOMUNITAS':(c.is_verified?'🛡️ Pengepul Berlisensi':'Pengepul di Sekitarmu')}</span>
              <span>{ci===0&&sort==='price'?'Nilai Tertinggi':`${c.distance_km!=null?c.distance_km.toFixed(1)+' km':'—'}`}</span>
            </div>
            <div className="offer-body">
              <div className="row" onClick={()=>openCollector(c)}>
                <div className="thumb-tile">{c.depo_name.includes('Jelantah')?'🫙':c.depo_name.includes('Logam')?'🔩':c.depo_name.includes('Kertas')?'📦':'🧴'}</div>
                <div style={{flex:1,minWidth:0}}><b style={{fontSize:17}}>{c.depo_name}</b> {c.is_verified&&<span className="badge b-ok">✓ Terverifikasi</span>} {(()=>{const ph=parseHours(c.operational_hours); return isOpenNow(c.operational_hours,nowTick)?<span className="badge b-ok">● Buka s.d. {ph?.end}</span>:<span className="badge b-gray">● Tutup • Buka {ph?.start} WIB</span>;})()}<br/>
                <span className="small">★ <b style={{color:'#D97706'}}>{c.rating}</b> <span className="muted">({180+ci*37} ulasan warga)</span> • 📍 {c.distance_km!=null?`${c.distance_km.toFixed(1)} km`:'—'} • Tutup {c.operational_hours}</span></div>
              </div>
              <div className="estimate-box">
                <span><span className="small muted" style={{fontWeight:800,letterSpacing:'.04em'}}>HARGA TERTINGGI</span><br/><span className="amount">{rp(c.best_price)}<span className="small muted"> /kg</span></span></span>
                <span style={{textAlign:'right'}}><span className="small muted">syarat jemput</span><br/><span className="badge b-primary">min. jemput {c.min_pickup_weight_kg} kg</span></span>
              </div>
              <div className="small" style={{marginBottom:12}}>
                <div>🚚 <b>Jemput Gratis</b> (min. {c.min_pickup_weight_kg} kg)</div>
                <div>⚡ Siap jemput hari ini • 🕐 {c.operational_hours} WIB</div>
              </div>
              <div className="row">
                <button className="btn secondary pill" style={{flex:1}} onClick={()=>openCollector(c)}>Lihat Profil</button>
                <button className="btn pill" style={{flex:1.3}} onClick={()=>openCollector(c)}>Pilih Pengepul →</button>
              </div>
            </div>
          </article>))}</div>
        <div className="card" style={{background:'#F2F3FF',display:'flex',gap:10,alignItems:'center'}}><span style={{fontSize:22}}>🛡️</span><span className="small">Semua transaksi dijamin timbangan digital dan pembayaran ke SampahPay Anda setelah penimbangan selesai.</span></div></>}
      </>}

      {view==='detail'&&selectedCollector&&<div className="desktop-2col">
        <button className="btn secondary small pill span2" style={{justifySelf:'start'}} onClick={()=>setView('beranda')}>← Beranda</button>
        <div className="detail-banner span2" style={{marginTop:2}}>
          <span className="emoji-bg">{selectedCollector.depo_name.includes('Jelantah')?'🫙':selectedCollector.depo_name.includes('Logam')?'🔩':selectedCollector.depo_name.includes('Kertas')?'📦':'🧴'}</span>
          {(()=>{const ph=parseHours(selectedCollector.operational_hours); const open=isOpenNow(selectedCollector.operational_hours,nowTick); return <span className="badge" style={{background:'rgba(255,255,255,.92)',color:open?'#15803D':'#64748B'}}>{open?`● Buka Sekarang • s.d. ${ph?.end} WIB`:`● Tutup • Buka ${ph?.start} WIB`}</span>;})()}
          <h2 style={{color:'#fff',margin:'12px 0 6px',fontSize:27,fontWeight:800}}>{selectedCollector.depo_name}</h2>
          <p style={{margin:0,color:'#DCFCE7'}}>★ <b>{selectedCollector.rating}</b> ({180+(selectedCollector.id||0)*37} ulasan) • 📍 {selectedCollector.distance_km!=null?selectedCollector.distance_km.toFixed(1)+' km':'—'} dari rumahmu</p>
          {selectedCollector.is_verified&&<span className="badge b-ok" style={{marginTop:10}}>✓ Mitra Terverifikasi SampahKu</span>}
        </div>
        <div className="info3 span2" style={{margin:0}}>
          <div className="mini">🚚<br/><b>Armada Lengkap</b><br/><span className="small muted">Pickup &amp; motor</span></div>
          <div className="mini">⚖️<br/><b>Tera Digital</b><br/><span className="small muted">Akurat tersertifikasi</span></div>
          <div className="mini">🧭<br/><b>Gratis Jemput</b><br/><span className="small muted">Min. {selectedCollector.min_pickup_weight_kg} kg</span></div>
        </div>
        {selectedCollector.prices.length>0&&<div className="info-alert span2" style={{margin:0}}><span style={{fontSize:24}}>✅</span><span><b>Penawaran Paling Cocok</b><br/><span className="small">Pengepul ini membayar hingga <b>{rp(Math.max(...selectedCollector.prices.map(p=>p.price_per_kg)))}/kg</b> untuk komoditas termahalmu hari ini.</span></span></div>}
        <div className="card span2">
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>Katalog Harga Beli</h3><span className="badge b-gray">Update hari ini</span></div>
          <p className="small muted" style={{margin:'4px 0 8px'}}>Daftar harga komoditas per kilogram hari ini. Atur berat dengan stepper − / +.</p>
          {selectedCollector.prices.map((p,i)=>(
            <div key={p.commodity_id} className="price-row" style={i===0?{borderLeft:'4px solid #15803D',paddingLeft:12,borderRadius:6,background:'#F0FDF4'}:{}}>
              <span className="icon-tile green">{p.icon||'♻️'}</span>
              <span style={{flex:1}}><b>{p.name}</b> {i===0&&<span className="badge b-amber">Kategori Anda</span>}<br/><span className="muted small">Kering, tidak basah/berminyak</span></span>
              <span style={{textAlign:'right'}}><span className="amount" style={{fontSize:20}}>{rp(p.price_per_kg)}</span><span className="small muted"> /kg</span></span>
              <WeightStepper value={detailWeights[p.commodity_id]} onChange={v=>setDetailWeights(prev=>({...prev,[p.commodity_id]:v}))}/>
              <button className="btn small pill" onClick={()=>addToCart(selectedCollector,p,detailWeights[p.commodity_id])}>+ Keranjang</button>
            </div>))}
          {nestedTree&&<p className="small muted">Pohon kategori: <b>{Tree.fromNested(nestedTree).countNodes()} node</b> • tinggi {Tree.fromNested(nestedTree).height()} (rekursif)</p>}
        </div>
        <div className="card">
          <h3 style={{marginTop:0}}>Lokasi Depo &amp; Workshop <span className="small muted">• {selectedCollector.distance_km!=null?selectedCollector.distance_km.toFixed(1)+' km dari Anda (Dijkstra)':'—'}</span></h3>
          <GraphSVG graph={graph} highlight={selectedCollector.node_id&&graph?new Graph()&&(()=>{const g=new Graph(); graph.nodes.forEach(n=>g.addNode(n.id,n.label)); graph.edges.forEach(e=>g.addEdge(e.from,e.to,e.weight)); return g.shortestPath('home',selectedCollector.node_id).path;})():[]}/>
          <p className="small" style={{margin:'10px 0'}}><b>Alamat Lengkap</b><br/>Jl. Radio Dalam Raya No. 45, Kec. Gubeng, Kota Surabaya, Jawa Timur (alamat demo)</p>
          <a className="btn secondary pill" style={{width:'100%'}} href={`https://maps.google.com/?q=${encodeURIComponent(selectedCollector.depo_name+' Surabaya')}`} target="_blank" rel="noreferrer">🧭 Buka Petunjuk Arah</a>
        </div>
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>Ulasan Warga</h3><span className="small" style={{color:'#15803D',fontWeight:700}}>{selectedCollector.rating} / 5.0</span></div>
          <div style={{background:'#F8FAFC',border:'1px solid #EEF2F7',borderRadius:16,padding:'12px 14px',marginTop:12}}>
            <div className="row"><span className="avatar-circle" style={{width:36,height:36,fontSize:13}}>DR</span><span><b>Dian Rahmawati</b><br/><span className="small muted">Jual Kardus 32 kg • 2 hari lalu</span></span><span style={{marginLeft:'auto',color:'#D97706'}}>★★★★★</span></div>
            <p className="small" style={{margin:'8px 0 0'}}>“Timbangan pas dan jujur. Langsung ditimbang dan uang masuk SampahPay setelah selesai. Begitu acc, saldo langsung bertambah.”</p>
          </div>
        </div>
        <div className="card span2">
          <h3 style={{marginTop:0}}>Ketentuan &amp; Syarat Transaksi</h3>
          {['Sampah diikat rapi dan dalam keadaan kering (tidak basah kuyup terkena hujan/minyak).','Penimbangan wajib disaksikan bersama menggunakan timbangan digital resmi.','Pencairan saldo otomatis via SampahPay atau tunai tanpa potongan admin.'].map(t=>(
            <p key={t} className="small" style={{margin:'8px 0'}}>✅ {t}</p>))}
        </div>
        <div className="sticky-bar span2">
          <span><span className="small muted">Estimasi keranjang</span><br/><b className="amount">{cartItems.length?rp(cartTotal):rp(selectedCollector.prices[0]?.price_per_kg||0)}<span className="small muted"> {cartItems.length?`• ${cartWeight.toFixed(1)} kg`:'• mulai /kg'}</span></b></span>
          <button className="btn pill" onClick={()=>setView(cartItems.length?'keranjang':'beranda')}>{cartItems.length?'Ke Keranjang →':'Pilih Pengepul →'}</button>
        </div>
      </div>}

      {view==='keranjang'&&<div className="desktop-2col">
        <button className="btn secondary small pill span2" style={{justifySelf:'start'}} onClick={()=>setView('beranda')}>← Ubah Pilihan Pengepul</button>
        <h2 className="span2" style={{margin:'2px 0 4px'}}>Detail Transaksi</h2>
        <div className="steps-head span2"><span className="seg on"><span className="bar" style={{display:'block'}}/><span className="lbl">1. Input Sampah</span></span><span className="seg on"><span className="bar" style={{display:'block'}}/><span className="lbl">2. Tinjau &amp; Jadwal</span></span><span className="seg"><span className="bar" style={{display:'block'}}/><span className="lbl">3. Selesai</span></span></div>
        {cartItems.length===0?<div className="card empty">Keranjang masih kosong.<br/>Buka detail pengepul, atur berat dengan stepper +/−, lalu “+ Keranjang”.<br/><button className="btn pill" style={{marginTop:12}} onClick={()=>setView('beranda')}>Cari depo terdekat</button></div>:<>
        <div className="card span2 addr-top-card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <span className="small muted" style={{fontWeight:800,letterSpacing:'.04em'}}>📍 ALAMAT PENJEMPUTAN</span>
            <button type="button" className="switch-btn" onClick={()=>setAddrSheetOpen(true)}>{addresses.length?'Gunakan Alamat Lain':'Tambah Alamat'}</button>
          </div>
          {selectedAddress ? (
            <div style={{marginTop:10}}>
              <span className="row"><b style={{fontSize:16}}>{selectedAddress.recipient_name}</b><span className="small muted">{selectedAddress.phone||''}</span>
              <span className="badge b-amber">{selectedAddress.label||'Rumah'}{selectedAddress.is_main===1?' • Utama':''}</span></span>
              <p className="small" style={{margin:'8px 0 0'}}>{selectedAddress.full_address}</p>
              <p className="small muted" style={{margin:'4px 0 0'}}>Titik penjemputan: {nodeLabel(selectedAddress.node_id)}{selectedAddress.note?` • ${selectedAddress.note}`:''}</p>
              <div className="addr-dash" aria-hidden="true"/>
            </div>
          ) : (
            <p className="small muted" style={{margin:'10px 0 0'}}>Belum ada alamat. <button type="button" className="switch-btn" onClick={()=>setAddrSheetOpen(true)}>Tambah alamat penjemputan →</button></p>
          )}
        </div>
        <div className="info-alert span2" style={{margin:0}}><span style={{fontSize:22}}>⚖️</span><span className="small"><b>Jaminan Timbang Bersih &amp; Akurat</b><br/>Penimbangan menggunakan timbangan digital bersertifikat di hadapan Anda.</span></div>
        <div className="card span2">
          <div className="row" style={{justifyContent:'space-between'}}><span className="small muted" style={{fontWeight:800,letterSpacing:'.05em'}}>MITRA KOLEKTOR TERPILIH</span>{cartCollector?.is_verified&&<span className="badge b-ok">✓ Terverifikasi</span>}</div>
          <div className="row" style={{marginTop:10}}><span className="thumb-tile">{cartCollector?.depo_name?.includes('Jelantah')?'🫙':cartCollector?.depo_name?.includes('Logam')?'🔩':cartCollector?.depo_name?.includes('Kertas')?'📦':'🧴'}</span>
          <span style={{flex:1}}><b style={{fontSize:17}}>{cartCollector?.depo_name}</b><br/><span className="small">★ <b style={{color:'#D97706'}}>{cartCollector?.rating}</b> • 📍 {cartCollector?.distance_km!=null?cartCollector.distance_km.toFixed(1)+' km (Dijkstra)':'Surabaya'}</span></span>
          <button className="btn secondary small pill" onClick={()=>setView('beranda')}>Ganti</button></div>
        </div>
        <div className="card span2">
          <div className="row" style={{justifyContent:'space-between'}}><span className="small muted" style={{fontWeight:800,letterSpacing:'.05em'}}>DETAIL SAMPAH DIJUAL</span><span className="badge b-gray">{cartItems.length} Kategori</span></div>
          {cartItems.map((it,idx)=><div key={idx} className="price-row">
            <span className="icon-tile green">{it.icon||'♻️'}</span>
            <span style={{flex:1}}><b>{it.name}</b><br/><span className="muted small">Harga {rp(it.price_per_kg)}/kg • node #{idx}</span></span>
            <WeightStepper value={it.weight_kg} onChange={v=>{const cur=cartRef.current.getAt(idx); if(cur) cartRef.current.update(idx,{...cur,weight_kg:Number(v)||0}); bumpCart();}}/>
            <span style={{minWidth:92,textAlign:'right'}}><b>{rp(it.weight_kg*it.price_per_kg)}</b><br/><button className="small" style={{background:'none',border:'none',color:'#BA1A1A',fontWeight:700}} onClick={()=>deleteCartItem(idx)}>Hapus</button></span>
          </div>)}
          <div className="row" style={{justifyContent:'space-between'}}>
            <button className="btn ghost-green small pill" onClick={undoCart}>↩️ Urungkan hapus (Stack)</button>
            <span className="small">Berat total <b>{cartWeight.toFixed(1)} kg</b></span>
          </div>
          <p className="small" style={{background:'#F2F3FF',borderRadius:12,padding:'10px 12px'}}>{pickupMode==='jemput'?`🛵 ${cartWeight.toFixed(1)} kg ≥ batas ${minPickup} kg → opsi Jemput tersedia.`:`⚠️ Berat ${cartWeight.toFixed(1)} kg kurang dari batas ${minPickup} kg — pilih Antar Sendiri ke Depo, atau tambah sampahnya agar bisa dijemput.`}</p>
        </div>
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>📍 Penjemputan Sampah</h3><span className="badge b-ok">Gratis Biaya</span></div>
          {pickupMode==='jemput'&&!selectedAddress&&<div className="addr-empty">⚠️ Belum ada alamat penjemputan — <button type="button" className="switch-btn" onClick={()=>setAddrSheetOpen(true)}>tambah alamat di bagian atas</button> dulu ya.</div>}
          <div className="grid" style={{marginTop:12}}>
            <button type="button" className={`method-card ${pickupMode==='jemput'?'selected':''}`} disabled={cartWeight<minPickup} onClick={()=>setPickupChoice('jemput')}>
              <span className="radio-dot">{pickupMode==='jemput'?'✓':''}</span>
              <span><b>🛵 Jemput ke Rumah</b> <span className="badge b-ok">Gratis</span><br/><span className="small muted">{cartWeight<minPickup?`Minimal ${minPickup} kg — beratmu ${cartWeight.toFixed(1)} kg, tambah sampah dulu ya.`:'Kolektor siap berangkat dalam ±45 menit'}</span></span>
            </button>
            <button type="button" className={`method-card ${pickupMode==='antar'?'selected':''}`} onClick={()=>setPickupChoice('antar')}>
              <span className="radio-dot">{pickupMode==='antar'?'✓':''}</span>
              <span><b>🧍 Antar Sendiri ke Depo</b><br/><span className="small muted">Datang langsung ke lokasi depo pada jam operasional</span></span>
            </button>
          </div>
          <p className="small muted" style={{fontWeight:800,margin:'16px 0 8px'}}>Pilih Jadwal Penjemputan</p>
          <div className="grid">
            <button type="button" className={`method-card ${sched==='today'?'selected':''}`} onClick={()=>setSched('today')}><span className="radio-dot">{sched==='today'?'✓':''}</span><span><b>Hari Ini, 14:00 – 16:00 WIB</b> <span className="badge b-ok">Rekomendasi</span><br/><span className="small muted">Kolektor siap berangkat dalam 45 menit</span></span></button>
            <button type="button" className={`method-card ${sched==='tomorrow'?'selected':''}`} onClick={()=>setSched('tomorrow')}><span className="radio-dot">{sched==='tomorrow'?'✓':''}</span><span><b>Besok Pagi, 09:00 – 11:00 WIB</b><br/><span className="small muted">Penjemputan terjadwal besok</span></span></button>
          </div>
        </div>
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}><span className="small muted" style={{fontWeight:800,letterSpacing:'.05em'}}>PENERIMAAN HASIL JUAL</span><span className="small" style={{color:'#15803D',fontWeight:700}}>Ganti Metode</span></div>
          <div className="grid" style={{marginTop:12}}>
            <button type="button" className={`method-card ${payMethod==='sampahpay'?'selected':''}`} onClick={()=>setPayMethod('sampahpay')}><span className="radio-dot">{payMethod==='sampahpay'?'✓':''}</span><span><b>💳 Saldo Dompet SampahPay</b> <span className="badge b-ok">Instan</span><br/><span className="small muted">Langsung masuk detik itu juga tanpa potongan admin.</span><br/><span className="badge b-gray">GoPay</span> <span className="badge b-gray">OVO</span> <span className="badge b-gray">DANA</span> <span className="badge b-gray">BCA</span></span></button>
            <button type="button" className={`method-card ${payMethod==='cash'?'selected':''}`} onClick={()=>setPayMethod('cash')}><span className="radio-dot">{payMethod==='cash'?'✓':''}</span><span><b>💵 Tunai</b><br/><span className="small muted">Dibayar tunai saat serah-terima di lokasi.</span></span></button>
          </div>
        </div>
        <div className="card span2">
          <h3 style={{marginTop:0}}>Rincian Perhitungan Estimasi</h3>
          <div className="price-row"><span>Estimasi Sampah ({cartWeight.toFixed(1)} kg)</span><b>{rp(cartTotal)}</b></div>
          <div className="price-row"><span>Biaya Layanan Jemput</span><span><s className="muted small">Rp10.000</s> <b style={{color:'#15803D'}}>Gratis</b></span></div>
          <div className="price-row"><span>Biaya Platform SampahKu</span><b style={{color:'#15803D'}}>Rp0</b></div>
          <div className="row" style={{justifyContent:'space-between',marginTop:10}}><span><b>Total Estimasi Diterima</b><br/><span className="small muted">Sesuai penimbangan di tempat</span></span><span className="amount">{rp(cartTotal)}</span></div>
          <p className="small" style={{background:'#FEF3C7',borderRadius:12,padding:'10px 12px'}}>💡 Nilai akhir pembayaran akan disesuaikan otomatis dengan hasil timbangan digital resmi saat serah-terima oleh kolektor.</p>
          <div className="info-alert" style={{margin:'10px 0'}}><span>🍃</span><span className="small"><b>Dampak Nyata Aksi Anda</b><br/>Menghemat ±{(cartWeight*0.8).toFixed(1)} kg CO₂e dan ±{Math.round(cartWeight*2)} liter air dari daur ulang ini.</span></div>
          <label className="row small" style={{alignItems:'flex-start'}}><input type="checkbox" checked={agreeTerms} onChange={e=>setAgreeTerms(e.target.checked)}/><span>Saya menyetujui syarat &amp; ketentuan penimbangan transparan serta penjemputan SampahKu.</span></label>
          <button className="btn pill" style={{width:'100%',fontSize:16,marginTop:14}} disabled={!agreeTerms} onClick={checkout}>Konfirmasi &amp; Kirim Pesanan →</button>
          <p className="small muted" style={{textAlign:'center',margin:'8px 0 0'}}>Total final = berat terverifikasi × harga/kg (bukan estimasi).</p>
        </div></>}
      </div>}

      {view==='transaksi'&&<>
        <h2>🧾 Transaksi Saya</h2>
        {trxList.length===0?<div className="card empty">Belum ada transaksi.<br/>Setor sampah pertamamu dari beranda — dijemput atau antar sendiri ke depo.<br/><button className="btn" style={{marginTop:12}} onClick={()=>setView('beranda')}>Mulai dari Beranda</button></div>:
        <div className="grid grid2">{trxList.map(t=><article key={t.id} className="card collector-card" onClick={()=>openTrx(t.id)}>
          <div className="row"><span className="thumb-tile" style={{width:52,height:52,fontSize:24}}>{t.pickup_type==='jemput'?'🚚':'🧍'}</span>
          <span style={{flex:1}}><b>{t.id}</b> <span className={`badge ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span><br/>
          <span className="small muted">{t.pickup_type==='jemput'?'Jemput ke rumah':'Antar Sendiri ke Depo'} • estimasi {t.estimated_weight} kg{t.verified_weight?` → ${t.verified_weight} kg terverifikasi`:''} • {t.payment_method==='sampahpay'?'SampahPay':'Tunai'}</span></span>
          {t.total_amount_rp?<span className="amount" style={{fontSize:19}}>{rp(t.total_amount_rp)}</span>:<span className="badge b-amber">menunggu timbang</span>}</div>
        </article>)}</div>}
      </>}

      {view==='trxDetail'&&selectedTrx&&<div className="desktop-2col">
        <button className="btn secondary small pill span2" style={{justifySelf:'start'}} onClick={()=>setView(user.role==='collector'?'collector':'transaksi')}>← Status Transaksi</button>
        <div className="card span2" style={{marginTop:2,background:'linear-gradient(125deg,#062A20,#0B3D2E 60%,#14532D)',color:'#fff',border:'1px solid rgba(201,169,97,.5)'}}>
          <div className="row" style={{justifyContent:'space-between'}}>
            <span className="badge" style={{background:'#22C55E',color:'#052E16'}}>{selectedTrx.status==='on_the_way'?'● LIVE GPS':statusLabel(selectedTrx.status)}</span>
            <span className="small">#{selectedTrx.id} • {new Date(selectedTrx.created_at).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})}</span>
          </div>
          <h2 style={{color:'#fff',margin:'12px 0 4px',fontSize:24,fontWeight:800}}>{statusLabel(selectedTrx.status).replace(/^[^\w]+/,'')}</h2>
          <p className="small" style={{margin:0,color:'#DCFCE7'}}>🕐 {selectedTrx.status==='on_the_way'?'Tiba dalam ±12 menit':selectedTrx.status==='completed'?'Selesai — dana sudah masuk':'Perkiraan: ikuti langkah di bawah'} • ♻️ {selectedTrx.collector_name}</p>
        </div>
        <div className="card span2" style={{padding:10}}>
          <GraphSVG graph={graph} highlight={(()=>{const colNode=collectors.find(c=>c.id===selectedTrx.collector_id)?.node_id; if(!colNode||!graph) return []; const g=new Graph(); graph.nodes.forEach(n=>g.addNode(n.id,n.label)); graph.edges.forEach(e=>g.addEdge(e.from,e.to,e.weight)); return g.shortestPath(colNode,'home').path;})()}/>
          <div className="row" style={{justifyContent:'space-between',padding:'6px 6px 0'}}><span className="small">🧭 Rute terpendek depo → rumah Anda (Dijkstra)</span><span className="badge b-primary">{selectedTrx.pickup_type==='jemput'?'🛵 Jemput':'🧍 Antar Sendiri'}</span></div>
        </div>
        <div className="card">
          <div className="row"><span className="avatar-circle">{((user.role==='collector'?selectedTrx.seller_name:selectedTrx.collector_name)||'?').split(' ').map(w=>w[0]).slice(0,2).join('')}</span>
          <span style={{flex:1}}><b>{user.role==='collector'?selectedTrx.seller_name:selectedTrx.collector_name}</b><br/><span className="small muted">{user.role==='collector'?'Warga Pengguna • Menghubungi depo Anda':'Mitra Pengepul • Timbangan Tera Digital'}</span></span>
          {user.role==='collector'
            ? <span className={`badge ${statusBadge(selectedTrx.status)}`}>{statusLabel(selectedTrx.status)}</span>
            : <span className="badge b-amber">★ {collectors.find(c=>c.id===selectedTrx.collector_id)?.rating||'4.8'}</span>}</div>
          <div className="row" style={{marginTop:12}}>
            <a className="btn secondary pill" style={{flex:1}} href="tel:+6281200000010">📞 Telepon {user.role==='collector'?'Warga':'Depo'}</a>
            <a className="btn pill" style={{flex:1}} href="#chat-koordinasi">💬 {user.role==='collector'?'Chat Warga':'Chat Driver'}</a>
          </div>
          {selectedTrx.pickup_address_text&&<p className="small" style={{margin:'12px 0 0'}}>📍 <b>{user.role==='collector'?'Alamat Jemput dari Warga:':'Alamat Penjemputan:'}</b> {selectedTrx.pickup_address_text}</p>}
          <p className="small muted" style={{margin:'4px 0 0'}}>Penjual: <b>{selectedTrx.seller_name}</b> • Pengepul: <b>{selectedTrx.collector_name}</b> • Pembayaran: <b>{selectedTrx.payment_method==='sampahpay'?'SampahPay':'Tunai'}</b></p>
        </div>
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>Progres Penjemputan</h3><span className="badge b-gray">Langkah {Math.max(1,STATUS.findIndex(s=>s[0]===selectedTrx.status)+1)} dari 5</span></div>
          <Stepper status={selectedTrx.status}/>
          <h3 style={{margin:'16px 0 6px'}}>Rincian Komoditas <span className="badge b-gray">{selectedTrx.items.length} Kategori</span></h3>
          {selectedTrx.items.map(it=><div key={it.id} className="price-row"><span className="icon-tile green">📦</span><span style={{flex:1}}><b>{it.commodity_name}</b><br/><span className="muted small">Estimasi awal: {it.qty_kg_est} kg{it.qty_kg_verified?` • Terverifikasi: ${it.qty_kg_verified} kg`:''}</span></span><span className="small">{rp(it.price_per_kg)} /kg</span></div>)}
          <div className="price-row"><span>Perkiraan Berat</span><span>{selectedTrx.estimated_weight} kg</span></div>
          <div className="price-row"><span>Biaya Penjemputan Mitra</span><b style={{color:'#15803D'}}>GRATIS</b></div>
          <div className="row" style={{justifyContent:'space-between',marginTop:8}}><span><b>{selectedTrx.status==='completed'?'Total Diterima':'Perkiraan Penerimaan'}</b></span><span className="amount">{rp(selectedTrx.total_amount_rp||Math.round(trxEstTotal))}</span></div>
          <p className="small" style={{background:'#F2F3FF',borderRadius:12,padding:'10px 12px'}}>🛡️ <b>Jaminan Timbangan Jujur:</b> nilai transaksi akhir dihitung otomatis berdasarkan pembacaan timbangan digital saat serah-terima di lokasi.</p>
          {selectedTrx.status==='completed'&&<div className="receipt"><b>🧾 Struk / Bukti Timbang Digital</b>
            <div className="price-row"><span>Estimasi awal <span className="muted small">(sebelum timbang)</span></span><span>{selectedTrx.estimated_weight} kg · ±{rp(Math.round(trxEstTotal))}</span></div>
            <div className="price-row"><span>Berat <b>terverifikasi</b> <span className="muted small">(hasil timbangan, yang dibayar)</span></span><b>{selectedTrx.verified_weight} kg</b></div>
            <div className="price-row"><span>Total dibayar ({selectedTrx.payment_method})</span><b style={{color:'#14532D',fontSize:19}}>{rp(selectedTrx.total_amount_rp)}</b></div>
            <p className="small muted">Selisih estimasi vs terverifikasi adalah hal wajar. Yang dibayar selalu hasil timbang di lokasi — tanpa biaya tersembunyi.</p></div>}
          <div className="row" style={{justifyContent:'space-between',marginTop:12}}>
            <button className="btn secondary small pill" onClick={async()=>{const txt=`Lacak pesanan SampahKu ${selectedTrx.id}: ${statusLabel(selectedTrx.status)}`; if(navigator.share){try{await navigator.share({title:'Pelacakan SampahKu',text:txt});}catch{}} else {await navigator.clipboard?.writeText(txt); setOk('Link pelacakan disalin.');}}}>🔗 Bagikan Pelacakan</button>
            {user.role==='warga'&&['submitted','accepted'].includes(selectedTrx.status)&&<button className="small" style={{background:'none',border:'none',color:'#BA1A1A',fontWeight:800}} onClick={async()=>{try{await api(`/api/transactions/${selectedTrx.id}/status`,{method:'POST',token,body:{status:'cancelled'}}); setOk('Transaksi dibatalkan.'); openTrx(selectedTrx.id); loadTrx();}catch(e){setErr(e.message);}}}>✕ Batalkan Pesanan</button>}
          </div>
          {user.role==='collector'&&<p className="small muted" style={{marginTop:8}}>Kelola status dari Dashboard Pengepul (antrean FIFO harus diproses dari depan).</p>}
        </div>
        <div className="card span2" id="chat-koordinasi">
          <div className="row"><span className="avatar-circle">{((user.role==='collector'?selectedTrx.seller_name:selectedTrx.collector_name)||'?').split(' ').map(w=>w[0]).slice(0,2).join('')}</span>
            <span style={{flex:1}}><b>{user.role==='collector'?selectedTrx.seller_name:selectedTrx.collector_name} ✓</b><br/><span className="small" style={{color:'#15803D',fontWeight:700}}>● Online</span> <span className="small muted">• {user.role==='collector'?'Warga — pesan masuk dari warga':'Mitra pengepul Anda'}</span></span>
            <a className="icon-btn" href="tel:+6281200000010" aria-label="Telepon depo" style={{textDecoration:'none'}}>📞</a>
            <button className="icon-btn" aria-label="Info transaksi" onClick={()=>setOk(`#${selectedTrx.id} • ${selectedTrx.estimated_weight} kg • ${statusLabel(selectedTrx.status)}`)}>ⓘ</button></div>
          <div style={{background:'#F8FAFC',border:'1px solid #EEF2F7',borderRadius:16,padding:'12px 14px',marginTop:12}}>
            <div className="row" style={{justifyContent:'space-between'}}><b className="small">{user.role==='collector'?'💬 Chat Warga':'🚚 '+statusLabel(selectedTrx.status).replace(/^[^\w]+/,'')}</b><span className="badge b-primary">Tepat Waktu</span></div>
            <p className="small muted" style={{margin:'4px 0'}}>{user.role==='collector'?'Warga menghubungi Anda tentang penjemputan ini':'Estimasi tiba mengikuti progres di atas'} • #{selectedTrx.id}</p>
            <div className="row" style={{background:'#F0FDF4',borderRadius:12,padding:'8px 12px'}}><span className="small">{selectedTrx.estimated_weight} kg ({selectedTrx.items.map(i=>i.commodity_name).join(', ')}) — {selectedTrx.pickup_type==='jemput'?'permintaan Jemput':'Antar Sendiri ke Depo'} • {statusLabel(selectedTrx.status)}</span><span className="badge b-ok">✓ Valid</span></div>
          </div>
          <div style={{textAlign:'center'}}><span className="date-pill">Hari ini</span></div>
          <div>{(selectedTrx.chat||[]).map(m=><div key={m.id} className={`bubble ${m.sender_id===user.id?'me':'them'}`}>{m.image_data&&<img className="chat-photo" src={m.image_data} alt="Foto patokan dari chat"/>}{m.message}<div className="meta">{new Date(m.created_at).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}{m.sender_id===user.id?' ✓✓':''}</div></div>)}
          {(selectedTrx.chat||[]).length===0&&<p className="muted small" style={{textAlign:'center'}}>Belum ada pesan dari {user.role==='collector'?'warga':'mitra pengepulmu'} — mulai dengan quick reply di bawah ya.</p>}</div>
          <div className="row" style={{margin:'10px 0',flexWrap:'nowrap',overflowX:'auto'}}>
            {(user.role==='collector'
              ? ['Siap, saya berangkat sekarang','Sudah di dekat lokasi, tunggu ya','Sampahnya disiapkan di depan ya','Timbangan ready 👌']
              : ['Sudah siap di depan','Timbangan ready?','Bisa minta waktu tiba?','Terima kasih, hati-hati di jalan']).map(q=><button key={q} className="chip" style={{minHeight:40}} onClick={()=>sendChat(q)}>{q}</button>)}
          </div>
          {pendingPhoto&&<div className="photo-preview"><img src={pendingPhoto} alt="Pratinjau foto"/><span style={{flex:1}}><b>Foto siap dikirim</b><br/><span className="small muted">Tambahkan keterangan pada kolom pesan, lalu kirim.</span></span><button className="btn small pill" onClick={()=>sendChat(chatMsg||'Foto patokan rumah',pendingPhoto)}>Kirim Foto</button><button className="btn secondary small pill" onClick={()=>setPendingPhoto(null)}>Batal</button></div>}
          <input ref={camFileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPickPhoto}/>
          <div className="row" style={{flexWrap:'nowrap'}}>
            <button className="icon-btn" aria-label="Buka kamera atau lampirkan foto" title="Ambil foto patokan" onClick={openCamera}>📷</button>
            <input style={{flex:1,borderRadius:999}} placeholder={user.role==='collector'?'Balas pesan dari warga…':'Ketik pesan koordinasi penjemputan…'} value={chatMsg} onChange={e=>setChatMsg(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendChat()}/>
            <button className="btn pill" style={{borderRadius:'50%',width:52,height:52,minWidth:52,padding:0,fontSize:19}} aria-label="Kirim pesan" onClick={()=>sendChat()}>➤</button>
          </div>
          {camOpen&&<div className="addr-overlay" onClick={stopCam}><div className="cam-box" onClick={e=>e.stopPropagation()}>
            <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>📷 Kamera</h3><button className="icon-btn" aria-label="Tutup kamera" onClick={stopCam}>✕</button></div>
            <video ref={videoRef} autoPlay playsInline muted className="cam-video"/>
            <p className="small muted" style={{margin:'0 0 12px'}}>Arahkan kamera ke titik penjemputan / patokan rumah, lalu ambil foto.</p>
            <div className="row"><button className="btn pill" style={{flex:1}} onClick={capturePhoto}>📸 Ambil Foto</button><button className="btn secondary pill" onClick={()=>{stopCam(); camFileRef.current?.click();}}>Pilih dari Galeri</button></div>
          </div></div>}
        </div>
      </div>}

      {view==='dompet'&&user.role==='warga'&&<div className="desktop-2col">
        <div className="row span2" style={{justifyContent:'space-between'}}><div><h2 style={{margin:0}}>Profil &amp; SampahPay</h2><p className="small muted" style={{margin:'2px 0 0'}}>Pengaturan Dompet Saldo</p></div>
        <span className="row"><button className="icon-btn" aria-label="Notifikasi" onClick={()=>setOk('Tidak ada notifikasi baru.')} style={{position:'relative'}}>🔔<span className="dot"/></button><button className="icon-btn" aria-label="Pengaturan" onClick={()=>document.getElementById('menu-pengaturan')?.scrollIntoView({behavior:'smooth'})}>⚙️</button></span></div>
        <div className="card">
          <div className="row"><span className="avatar-circle" style={{width:56,height:56,fontSize:19}}>{user.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
          <span style={{flex:1}}><b style={{fontSize:18}}>{user.name}</b> <span className="badge b-ok">✓ KYC Valid</span><br/>
          <span className="small muted">{user.role==='collector'?'Mitra Pengepul':'Pejuang Kompos & Plastik'} • {user.email}<br/>📍 Kebayoran Baru, Surabaya (demo)</span></span></div>
        </div>
        <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>Dompet SampahPay</h3><span className="badge b-ok">Bebas Biaya Admin</span></div>
        <div className="wallet-card span2">
          <div className="row" style={{justifyContent:'space-between'}}><span><b>▣ SampahPay</b><br/><span className="small" style={{color:'#BBF7D0'}}>Saldo Aktif yang Dapat Ditarik</span></span><span className="badge" style={{background:'rgba(255,255,255,.18)',color:'#fff'}}>SampahPay Aktif</span></div>
          <div className="chip-line" aria-hidden="true"/>
          <div className="row" style={{gap:10}}><span className="wallet-balance">{showBalance?rp(wallet?.balance??user.wallet_balance):'Rp ••••••'}</span>
          <button aria-label={showBalance?'Sembunyikan saldo':'Tampilkan saldo'} onClick={()=>setShowBalance(!showBalance)} style={{background:'none',border:'none',color:'#fff',fontSize:20,minWidth:44,minHeight:44}}>{showBalance?'👁️':'🙈'}</button></div>
          <div className="row" style={{justifyContent:'space-between',marginTop:10,color:'#DCFCE7'}}>
            <span className="small">Tertahan (Settlement)<br/><b style={{color:'#fff'}}>Rp 0 • Lunas</b></span>
            <span className="small" style={{textAlign:'right'}}>Terakhir Masuk<br/><b style={{color:'#fff'}}>{lastCredit?`+${rp(lastCredit.nominal)} (${lastCredit.trx_id||'kredit'})`:'—'}</b></span>
          </div>
        </div>
        <div className="wallet-quick span2">
          <button onClick={()=>{setPinStep(1); document.getElementById('tarik-saldo')?.scrollIntoView({behavior:'smooth'});}}><span className="ic">🏦</span>Tarik Saldo</button>
          <button onClick={()=>document.getElementById('riwayat-mutasi')?.scrollIntoView({behavior:'smooth'})}><span className="ic">jp</span>Mutasi</button>
          <button onClick={()=>setOk('Rekening terhubung (demo): BCA ••••89 a.n. '+user.name)}><span className="ic">💳</span>Rekening</button>
          <button onClick={()=>setOk('QR Terima demo — tunjukkan kode ini ke pengepul untuk menerima bayaran tunai/QRIS.')}><span className="ic">▦</span>QR Terima</button>
        </div>
        <div className="card span2" style={{display:'flex',gap:12,alignItems:'center'}}>
          <span className="icon-tile green">🔄</span>
          <span style={{flex:1}}><b>Auto-Cashout Harian</b> {autoCash&&<span className="badge b-ok">Aktif</span>}<br/><span className="small muted">Cairkan otomatis ke BCA setiap saldo tembus Rp100.000 (simulasi rental).</span></span>
          <button className={`toggle ${autoCash?'on':''}`} role="switch" aria-checked={autoCash} aria-label="Auto-cashout harian" onClick={()=>{setAutoCash(!autoCash); setOk(autoCash?'Auto-cashout dinonaktifkan (demo).':'Auto-cashout diaktifkan (demo).');}}/>
        </div>
        <div className="row span2" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>🌱 Dampak Ekologis Saya</h3><span className="small muted">Update dari transaksimu</span></div>
        <div className="grid span2" style={{gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))'}}>
          <div className="card" style={{textAlign:'center'}}><div style={{fontSize:22}}>♻️</div><div style={{fontSize:22,fontWeight:800}}>{ecoKg.toFixed(1)} kg</div><div className="small muted">Sampah Terdaur Ulang</div></div>
          <div className="card" style={{textAlign:'center'}}><div style={{fontSize:22}}>☁️</div><div style={{fontSize:22,fontWeight:800}}>{(ecoKg*0.8).toFixed(0)} kg CO₂e</div><div className="small muted">Emisi Gas Dicegah</div></div>
          <div className="card" style={{textAlign:'center'}}><div style={{fontSize:22}}>🌳</div><div style={{fontSize:22,fontWeight:800}}>{(ecoKg/50).toFixed(1)} Pohon</div><div className="small muted">Pohon Diselamatkan (ekuivalen)</div></div>
          <div className="card" style={{textAlign:'center'}}><div style={{fontSize:22}}>💧</div><div style={{fontSize:22,fontWeight:800}}>{Math.round(ecoKg*2)} Liter</div><div className="small muted">Air Bersih Dihasilkan (ekuivalen)</div></div>
        </div>
        <div className="card" style={{marginTop:14}}>
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>🏦 Rekening &amp; E-Wallet</h3><button className="small" style={{background:'none',border:'none',color:'#15803D',fontWeight:800}} onClick={()=>setOk('Tambah rekening adalah fitur demo — gunakan BCA/GoPay terhubung di bawah.')}>+ Tambah</button></div>
          <div className="price-row"><span className="icon-tile" style={{fontWeight:800,fontSize:14}}>BCA</span><span style={{flex:1}}><b>Bank Central Asia</b> <span className="badge b-primary">Utama</span><br/><span className="small muted">8271 •••• ••89 • a.n. {user.name}</span></span><span style={{color:'#15803D'}}>✓</span></div>
          <div className="price-row"><span className="icon-tile green" style={{fontWeight:800,fontSize:13}}>GoPay</span><span style={{flex:1}}><b>GoPay Indonesia</b> <span className="badge b-gray">E-Wallet</span><br/><span className="small muted">0812-••••-5432 • Terhubung</span></span><span>⋮</span></div>
          <button className="menu-row" onClick={()=>setOk('Hubungkan OVO/DANA/Mandiri adalah fitur demo.')}><span className="ic">＋</span><span style={{color:'#15803D',fontWeight:700}}>Hubungkan Rekening / Dompet Lain (OVO, DANA, Mandiri)</span></button>
        </div>
        {lastWithdraw&&<div className="card span2" style={{textAlign:'center'}}>
          <div style={{width:76,height:76,margin:'4px auto 10px',borderRadius:'50%',background:'#15803D',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:36,boxShadow:'0 0 0 12px #DCFCE7'}}>✓</div>
          <span className="badge b-ok">● Pengajuan Terkirim</span>
          <h3 style={{margin:'10px 0 4px'}}>Penarikan Diajukan!</h3>
          <p className="small muted" style={{margin:0}}>Penarikan masuk antrean kliring admin (simulasi) dan akan diproses dari yang terdepan.</p>
          <div style={{fontSize:30,fontWeight:800,color:'#15803D',margin:'10px 0'}}>{rp(lastWithdraw.amount)}</div>
          <div className="price-row"><span className="small muted">No. Referensi SampahKu</span><b>TRX-WD-{lastWithdraw.ref}</b></div>
          <div className="price-row"><span className="small">🏦 {lastWithdraw.bank} (ter-sensor)</span><span>Sumber: SampahPay</span></div>
          <div className="price-row"><span>Biaya Layanan Bank</span><span><span className="badge b-ok">Gratis</span> <b>{rp(0)}</b></span></div>
          <div className="price-row"><span>Sisa Saldo SampahPay</span><b>{rp(lastWithdraw.balanceAfter)}</b></div>
          <div className="row" style={{marginTop:12}}>
            <button className="btn pill" style={{flex:1}} onClick={async()=>{const txt=`Bukti penarikan SampahKu TRX-WD-${lastWithdraw.ref}: ${rp(lastWithdraw.amount)} ke ${lastWithdraw.bank} (menunggu kliring, biaya Rp0)`; if(navigator.share){try{await navigator.share({title:'Bukti Penarikan SampahKu',text:txt});}catch{}} else {await navigator.clipboard?.writeText(txt); setOk('Resi penarikan disalin.');}}}>🔗 Bagikan Resi</button>
            <button className="btn secondary pill" style={{flex:1}} onClick={()=>setLastWithdraw(null)}>Kembali ke Dompet</button>
          </div>
        </div>}
        <div className="sheet span2" id="tarik-saldo">
          <div className="grab"/>
          <div className="row" style={{justifyContent:'space-between'}}><div><h3 style={{margin:0,fontSize:21}}>Tarik Saldo SampahPay</h3><p className="small muted" style={{margin:'2px 0 0'}}>Pencairan instan tanpa biaya admin transfer (simulasi kliring)</p></div>
          <button className="icon-btn" aria-label="Bersihkan form" onClick={()=>{setWithdraw({amount:'',bank_channel:'BCA',pin:'',dest:''}); setPinStep(1);}}>✕</button></div>
          <div style={{background:'#F2F3FF',borderRadius:16,padding:'14px 16px',marginTop:14}}>
            <div className="row" style={{justifyContent:'space-between'}}><span className="small">Saldo Tersedia yang Dapat Ditarik</span><button className="small" style={{background:'none',border:'none',color:'#15803D',fontWeight:800}} onClick={()=>setWithdraw({...withdraw,amount:String(wallet?.balance??user.wallet_balance)})}>Tarik Semua Saldo</button></div>
            <div style={{fontSize:27,fontWeight:800}}>{rp(wallet?.balance??user.wallet_balance)}</div>
          </div>
          <div className="pin-steps" style={{marginTop:16}}>{['1 · Nominal','2 · Tujuan','3 · PIN'].map((s,i)=><span key={s} className={`ps ${pinStep===i+1?'active':''}`}>{s}</span>)}</div>
          {pinStep===1&&<>
            <label className="field-label">💵 Nominal Penarikan (min Rp10.000)</label>
            <input type="number" value={withdraw.amount} onChange={e=>setWithdraw({...withdraw,amount:e.target.value})} placeholder="50.000" style={{fontSize:20,fontWeight:800}}/>
            <button className="btn pill" style={{width:'100%',marginTop:14}} onClick={()=>{ if(Number(withdraw.amount)>=10000) setPinStep(2); else setErr('Minimal penarikan Rp10.000 ya.'); }}>🔒 Lanjutkan Penarikan {withdraw.amount?rp(Number(withdraw.amount)||0):''} →</button>
          </>}
          {pinStep===2&&<>
            <label className="field-label">🏦 Pilih Bank / E-Wallet Tujuan</label>
            <div className="grid" style={{gridTemplateColumns:'repeat(3,1fr)'}}>{['BCA','BNI','GoPay','OVO','DANA','Mandiri'].map(b=>(
              <button key={b} type="button" className={`bank-chip ${withdraw.bank_channel===b?'selected':''}`} onClick={()=>setWithdraw({...withdraw,bank_channel:b})}>{b}</button>))}</div>
            <label className="field-label">🔢 Nomor Tujuan (hanya ditampilkan ter-sensor)</label>
            <input value={withdraw.dest} onChange={e=>setWithdraw({...withdraw,dest:e.target.value})} placeholder="08xx / no. rekening"/>
            <div className="row" style={{marginTop:14}}><button className="btn secondary pill" onClick={()=>setPinStep(1)}>← Kembali</button>
            <button className="btn pill" style={{flex:1}} onClick={()=>{ setPinOrder(shuffleDigits()); setPinStep(3); }}>Lanjut ke PIN →</button></div>
          </>}
          {pinStep===3&&<>
            <p className="small muted" style={{margin:0}}>Tarik <b>{rp(Number(withdraw.amount)||0)}</b> ke {withdraw.bank_channel}{withdraw.dest?` •••${withdraw.dest.slice(-3)}`:''} · Biaya admin Rp0</p>
            <div className="pin-dots" aria-label={`PIN terisi ${(withdraw.pin||'').length} dari 6 digit`}>{[0,1,2,3,4,5].map(i=><span key={i} className={i<(withdraw.pin||'').length?'filled':''}/>)}</div>
            <div className="pin-pad">
              {pinOrder.map(d=><button key={d} type="button" onClick={()=>{ if((withdraw.pin||'').length<6) setWithdraw({...withdraw,pin:(withdraw.pin||'')+d}); }}>{d}</button>)}
              <button type="button" aria-label="Hapus digit terakhir" onClick={()=>setWithdraw({...withdraw,pin:(withdraw.pin||'').slice(0,-1)})}>⌫</button>
              <button type="button" onClick={()=>setPinOrder(shuffleDigits())} aria-label="Acak ulang keypad" title="Acak ulang keypad">⇄</button>
            </div>
            <p className="small muted" style={{textAlign:'center'}}>Urutan angka keypad diacak setiap dibuka — ketuk ⇄ untuk mengacak ulang.</p>
            <div className="row"><button className="btn secondary pill" onClick={()=>{setPinStep(2); setWithdraw({...withdraw,pin:''});}}>← Kembali</button>
            <button className="btn pill" style={{flex:1}} disabled={(withdraw.pin||'').length!==6} onClick={submitWithdraw}>🔒 Tarik {rp(Number(withdraw.amount)||0)}</button></div>
          </>}
          <p className="small muted" style={{textAlign:'center',margin:'10px 0 0'}}>Batal</p>
        </div>
        <div className="card" id="riwayat-mutasi" style={{marginTop:14}}><h3 style={{marginTop:0}}>📜 Riwayat Mutasi Saldo</h3>
          <div className="row"><input type="date" style={{flex:1}} value={mutFilter.from} onChange={e=>setMutFilter({...mutFilter,from:e.target.value})}/><input type="date" style={{flex:1}} value={mutFilter.to} onChange={e=>setMutFilter({...mutFilter,to:e.target.value})}/></div>
          {(wallet?.mutations||[]).filter(m=>{
            const d=(m.created_at||'').slice(0,10);
            return (!mutFilter.from||d>=mutFilter.from)&&(!mutFilter.to||d<=mutFilter.to);
          }).map(m=><div key={m.id} className="price-row"><span>{m.type==='credit'?'🟢 Masuk':'🔴 Keluar'} {m.trx_id?'· '+m.trx_id:''}<br/><span className="muted small">{m.created_at} · {m.status}{m.bank_channel?' · '+m.bank_channel:''}</span></span><b style={{color:m.type==='credit'?'#15803D':'#BA1A1A'}}>{m.type==='credit'?'+':'−'}{rp(m.nominal)}</b></div>)}
          {(wallet?.mutations||[]).length===0&&<p className="empty">Belum ada mutasi. Penjualan pertamamu akan muncul di sini.</p>}
        </div>
        <div className="card" id="daftar-alamat">
          <div className="row" style={{justifyContent:'space-between'}}><h3 style={{margin:0}}>📍 Daftar Alamat Jemputan</h3>
          <button className="btn small pill" onClick={()=>setAddrSheetOpen(true)}>＋ Tambah Alamat</button></div>
          {addresses.length===0?<p className="empty">Belum ada alamat tersimpan.<br/>Klik “Tambah Alamat” untuk menambahkan titik penjemputan pertamamu.</p>:
          addresses.map(a=><div key={a.id} className="price-row">
            <span className="icon-tile green">📍</span>
            <span style={{flex:1}}><b>{a.label||'Rumah'}</b> {a.is_main===1&&<span className="badge b-ok">Utama</span>}<br/>
            <span className="small"><b>{a.recipient_name}</b>{a.phone?` • ${a.phone}`:''}</span><br/>
            <span className="small muted">{a.full_address}</span><br/>
            <span className="small muted">Titik: {nodeLabel(a.node_id)}{a.note?` • ${a.note}`:''}</span></span>
            <span className="row" style={{flexWrap:'nowrap'}}>
              {a.is_main!==1&&<button className="btn secondary small pill" onClick={()=>setMainAddress(a.id)}>Jadikan Utama</button>}
              <button className="btn danger small pill" onClick={()=>{ if(window.confirm('Hapus alamat ini?')) deleteAddress(a.id); }}>Hapus</button>
            </span></div>)}
        </div>
        <div className="card" id="menu-pengaturan" style={{marginTop:14}}>
          <h3 style={{marginTop:0}}>Pengaturan &amp; Preferensi</h3>
          <button className="menu-row" onClick={()=>document.getElementById('daftar-alamat')?.scrollIntoView({behavior:'smooth'})}><span className="ic">📍</span><span><b>Daftar Alamat Jemputan</b><br/><span className="small muted">Rumah Utama &amp; Kantor</span></span><span className="chev">›</span></button>
          <button className="menu-row" onClick={()=>{setPinStep(3); setPinOrder(shuffleDigits()); document.getElementById('tarik-saldo')?.scrollIntoView({behavior:'smooth'});}}><span className="ic">🔒</span><span><b>Keamanan &amp; PIN SampahPay</b> <span className="badge b-ok">Biometrik ON</span><br/><span className="small muted">Ubah PIN 6 Digit &amp; Sidik Jari</span></span><span className="chev">›</span></button>
          <button className="menu-row" onClick={()=>setOk('Notifikasi deposit & WhatsApp alert aktif untuk demo ini.')}><span className="ic">🔔</span><span><b>Notifikasi &amp; WhatsApp Alert</b><br/><span className="small muted">Kirim nota digital otomatis via WA</span></span><span className="chev">›</span></button>
          <button className="menu-row" onClick={()=>setView('transaksi')}><span className="ic">🧾</span><span><b>Preferensi Penjualan</b><br/><span className="small muted">Jemputan rutin mingguan, mitra bank sampah</span></span><span className="chev">›</span></button>
          <button className="menu-row" onClick={()=>setOk('Bantuan & CS WhatsApp demo: 08.00–20.00 WIB.')}><span className="ic">🎧</span><span><b>Bantuan &amp; CS WhatsApp</b><br/><span className="small muted">Layanan aktif 08:00 - 20:00 WIB</span></span><span className="chev">›</span></button>
        </div>
        <button className="btn pill span2" style={{width:'100%',background:'#FEF3F3',color:'#BA1A1A',border:'1px solid #FECACA'}} onClick={logout}>➜ Keluar dari Akun</button>
        <p className="small muted span2" style={{textAlign:'center'}}>SampahKu App — Proyek Akhir Struktur Data • Data demo, bukan layanan bank sungguhan</p>
      </div>}
      {view==='dompet'&&user.role==='collector'&&<div className="card">
        <h3 style={{marginTop:0}}>👤 Akun Mitra Pengepul</h3>
        <p className="small">{user.name} • {user.email}</p>
        <div className="row"><button className="btn pill" onClick={()=>setView('collector')}>🏪 Dashboard Pengepul</button><button className="btn danger pill" onClick={logout}>Keluar</button></div>
      </div>}
    </main>

    <AddressSheet open={addrSheetOpen} onClose={()=>setAddrSheetOpen(false)} addresses={addresses} nodes={graph?.nodes||[]} selectedId={selectedAddress?.id} onSelect={(a)=>setSelectedAddressId(a.id)} onSave={saveAddress} onDelete={deleteAddress}/>
    {toast&&<div className="toast" role="status"><span>{toast.msg}</span><button onClick={()=>{toast.action(); setToast(null);}}>{toast.label}</button><button aria-label="Tutup notifikasi" onClick={()=>setToast(null)}>✕</button></div>}
    {user.role==='warga'&&cartItems.length>0&&view!=='keranjang'&&<div className="sticky-cart" onClick={()=>setView('keranjang')} style={{cursor:'pointer'}}>
      <span>🧺 {cartItems.length} item · {cartWeight.toFixed(1)} kg</span><b>{rp(cartTotal)}</b><span>Lihat Keranjang →</span>
    </div>}
    <nav className="bottomnav" aria-label="Navigasi utama">
      {user.role==='warga'&&<>
        <button className={view==='beranda'||view==='detail'?'active':''} onClick={()=>setView('beranda')}><span style={{fontSize:20}}>🏠</span>Beranda</button>
        <button className={view==='keranjang'?'active':''} onClick={()=>setView(cartItems.length?'keranjang':'beranda')} aria-label="Jual Sampah"><span className="fab" style={{display:'flex',alignItems:'center',justifyContent:'center'}}>♻️</span><span style={{marginTop:-14}}>Jual Sampah</span>{cartItems.length>0&&<span className="bn-badge">{cartItems.length}</span>}</button>
        <button className={view==='transaksi'||view==='trxDetail'?'active':''} onClick={()=>setView('transaksi')}><span style={{fontSize:20}}>🧾</span>Transaksi{trxList.filter(t=>!['completed','cancelled'].includes(t.status)).length>0&&<span className="bn-badge">{trxList.filter(t=>!['completed','cancelled'].includes(t.status)).length}</span>}</button>
        <button className={view==='dompet'?'active':''} onClick={()=>setView('dompet')}><span style={{fontSize:20}}>👤</span>Profil</button>
      </>}
      {user.role==='collector'&&<>
        <button className={view==='collector'?'active':''} onClick={()=>setView('collector')}><span style={{fontSize:20}}>🏠</span>Beranda</button>
        <button className={view==='collector'?'active':''} onClick={()=>setView('collector')}><span style={{fontSize:20}}>🧾</span>Penawaran</button>
        <button onClick={()=>setView('collector')}><span style={{fontSize:20}}>🏷️</span>Katalog</button>
        <button onClick={()=>setView('dompet')}><span style={{fontSize:20}}>👤</span>Akun</button>
      </>}
    </nav>
  </div>;
}
