// Graph berbobot dengan representasi Adjacency List.
// Dipakai: depo terdekat & rute jemput (Dijkstra), BFS/DFS untuk penelusuran.
// Kompleksitas Dijkstra implementasi ini O(V^2) tanpa heap — cukup untuk graf kota skala tugas akhir,
// dan mudah dijelaskan saat presentasi dibanding priority queue manual.
import { Queue } from './Queue.js';
export class GraphNode { constructor(id,label='',data={}){ this.id=id; this.label=label||id; this.data=data; } }
export class Graph {
  constructor(){ this.adj=new Map(); this.nodes=new Map(); }
  addNode(id,label='',data={}){
    if(!this.nodes.has(id)){ this.nodes.set(id,new GraphNode(id,label,data)); this.adj.set(id,new Map()); }
    return this.nodes.get(id);
  }
  hasNode(id){ return this.nodes.has(id); }
  addEdge(from,to,weight=1,undirected=true){
    if(!this.hasNode(from)) this.addNode(from);
    if(!this.hasNode(to)) this.addNode(to);
    this.adj.get(from).set(to,weight);
    if(undirected) this.adj.get(to).set(from,weight);
    return this;
  }
  removeEdge(from,to){ this.adj.get(from)?.delete(to); this.adj.get(to)?.delete(from); }
  removeNode(id){ this.nodes.delete(id); this.adj.delete(id); this.adj.forEach(m=>m.delete(id)); }
  neighbors(id){ return [...(this.adj.get(id)?.entries()||[])].map(([to,weight])=>({to,weight})); }
  nodeIds(){ return [...this.nodes.keys()]; }
  edges(){ const out=[]; const seen=new Set(); this.adj.forEach((m,from)=>m.forEach((w,to)=>{ const k=[from,to].sort().join('|'); if(!seen.has(k)){ seen.add(k); out.push({from,to,weight:w}); } })); return out; }
  bfs(start){
    if(!this.hasNode(start)) return [];
    const visited=new Set([start]), q=new Queue(), order=[];
    q.enqueue(start);
    while(!q.isEmpty()){ const cur=q.dequeue(); order.push(cur); for(const {to} of this.neighbors(cur)){ if(!visited.has(to)){ visited.add(to); q.enqueue(to); } } }
    return order;
  }
  dfs(start){ // REKURSIF: base case = sudah dikunjungi / tidak ada; recursive case = kunjungi tetangga belum dikunjungi
    const visited=new Set(), order=[];
    const walk=(id)=>{ if(visited.has(id)) return; visited.add(id); order.push(id); for(const {to} of this.neighbors(id)) walk(to); };
    if(this.hasNode(start)) walk(start);
    return order;
  }
  dijkstra(start){
    const dist=new Map(), prev=new Map(), done=new Set();
    this.nodes.forEach((_,id)=>dist.set(id,Infinity));
    if(!this.hasNode(start)) return {distances:{},previous:{},dist,prev};
    dist.set(start,0);
    while(true){
      let u=null,best=Infinity;
      dist.forEach((d,id)=>{ if(!done.has(id)&&d<best){ best=d; u=id; } }); // pilih node berjarak terkecil (O(V^2))
      if(u===null) break;
      done.add(u);
      for(const {to,weight} of this.neighbors(u)){
        const alt=dist.get(u)+weight;
        if(alt<dist.get(to)){ dist.set(to,alt); prev.set(to,u); }
      }
    }
    return {distances:Object.fromEntries(dist), previous:Object.fromEntries(prev), dist, prev};
  }
  shortestPath(start,end){
    const {dist,prev}=this.dijkstra(start);
    if(!dist.has(end)||dist.get(end)===Infinity) return {path:[],distance:Infinity};
    const path=[]; let cur=end;
    while(cur!==undefined){ path.unshift(cur); if(cur===start) break; cur=prev.get(cur); }
    return {path, distance:dist.get(end)};
  }
  nearest(start,candidates){ // candidates: id node depo
    const {dist}=this.dijkstra(start);
    return candidates.filter(id=>dist.has(id)).map(id=>({id,distance:dist.get(id)})).sort((a,b)=>a.distance-b.distance);
  }
  tampilkan(){ return {nodes:this.nodeIds(),edges:this.edges()}; }
}
export default Graph;
