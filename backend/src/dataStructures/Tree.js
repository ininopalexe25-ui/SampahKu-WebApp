// Tree n-ary (kategori & wilayah) + operasi REKURSIF nyata.
// Base case: node null / daun (children kosong). Recursive case: panggil fungsi yang sama pada tiap anak.
// Traversal: preorder (node->anak), inorder n-ary (anak pertama->node->anak lain), postorder, BFS (pakai Queue sendiri), DFS.
import { Queue } from './Queue.js';
export class TreeNode {
  constructor(id,name,data={}){ this.id=id; this.name=name; this.data=data; this.children=[]; this.parent=null; }
  addChild(child){ child.parent=this; this.children.push(child); return child; }
  isLeaf(){ return this.children.length===0; }
}
export class Tree {
  constructor(root){ this.root=root||null; }
  static fromNested(obj){ // bangun dari {id,name,children,data}
    const build=(o)=>{ const node=new TreeNode(o.id,o.name,o.data||{}); (o.children||[]).forEach(c=>node.addChild(build(c))); return node; };
    return new Tree(build(obj));
  }
  insertNode(parentId, node){ // node: TreeNode | {id,name,data}
    const parent=this.searchById(parentId);
    if(!parent) throw new Error(`Parent ${parentId} tidak ditemukan`);
    const child=node instanceof TreeNode?node:new TreeNode(node.id,node.name,node.data||{});
    parent.addChild(child); return child;
  }
  searchById(id){ // rekursif DFS
    const walk=(n)=>{ if(!n) return null; if(n.id===id) return n; for(const c of n.children){ const r=walk(c); if(r) return r; } return null; };
    return walk(this.root);
  }
  searchByName(name){ const walk=(n)=>{ if(!n) return null; if(n.name.toLowerCase()===String(name).toLowerCase()) return n; for(const c of n.children){ const r=walk(c); if(r) return r; } return null; }; return walk(this.root); }
  deleteNode(id){
    const walk=(n)=>{ if(!n) return false; const idx=n.children.findIndex(c=>c.id===id); if(idx!==-1){ n.children.splice(idx,1); return true; } return n.children.some(c=>walk(c)); };
    if(this.root && this.root.id===id){ this.root=null; return true; }
    return walk(this.root);
  }
  preorder(fn){ const walk=(n)=>{ if(!n) return; fn(n); n.children.forEach(walk); }; walk(this.root); return this; }
  inorder(fn){ // n-ary: anak pertama, node, sisa anak
    const walk=(n)=>{ if(!n) return; if(n.children[0]) walk(n.children[0]); fn(n); n.children.slice(1).forEach(walk); }; walk(this.root); return this;
  }
  postorder(fn){ const walk=(n)=>{ if(!n) return; n.children.forEach(walk); fn(n); }; walk(this.root); return this; }
  bfs(fn){ // level-order, memakai Queue buatan sendiri
    if(!this.root) return this; const q=new Queue(); q.enqueue(this.root);
    while(!q.isEmpty()){ const n=q.dequeue(); fn(n); n.children.forEach(c=>q.enqueue(c)); } return this;
  }
  dfs(fn){ const walk=(n)=>{ if(!n) return; fn(n); n.children.forEach(walk); }; walk(this.root); return this; }
  toArrayBy(method='preorder'){ const out=[]; const m={preorder:n=>out.push(n),inorder:n=>out.push(n),postorder:n=>out.push(n),bfs:n=>out.push(n),dfs:n=>out.push(n)}[method]||((n)=>out.push(n)); this[method](m); return out; }
  height(node=this.root){ if(!node||node.isLeaf()) return node?0:-1; return 1+Math.max(...node.children.map(c=>this.height(c))); } // rekursif
  depthOf(id){ const node=this.searchById(id); if(!node) return -1; let d=0,c=node; while(c.parent){ d++; c=c.parent; } return d; }
  findPath(id){ // breadcrumb rekursif: base case = akar; recursive case = gabung path induk + node
    const walk=(n,path)=>{ if(!n) return null; const p=[...path,n]; if(n.id===id) return p; for(const c of n.children){ const r=walk(c,p); if(r) return r; } return null; };
    return walk(this.root,[])||[];
  }
  countNodes(node=this.root){ if(!node) return 0; return 1+node.children.reduce((s,c)=>s+this.countNodes(c),0); } // rekursif
  countLeaves(node=this.root){ if(!node) return 0; if(node.isLeaf()) return 1; return node.children.reduce((s,c)=>s+this.countLeaves(c),0); }
  // total item per cabang: items = [{commodityId, qty}] — rekursif menjumlahkan seluruh sub-tree
  countItemsPerBranch(items){
    const perId={}; items.forEach(it=>{ perId[it.commodityId]=(perId[it.commodityId]||0)+(it.qty||1); });
    const walk=(n)=>{ if(!n) return 0; let total=perId[n.id]||0; for(const c of n.children) total+=walk(c); n.data._count=total; return total; };
    walk(this.root); return this.root?this.root.data._count:0;
  }
  toNested(node=this.root){ if(!node) return null; return {id:node.id,name:node.name,data:node.data,children:node.children.map(c=>this.toNested(c))}; } // rekursif
  tampilkan(){ return this.toNested(); }
}
export default Tree;
