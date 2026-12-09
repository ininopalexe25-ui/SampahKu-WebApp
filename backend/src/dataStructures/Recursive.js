// Util rekursif lepas (dipakai Lab & fitur): hitung total, cari kategori, breadcrumb.
// Semua fungsi di sini rekursif murni (tanpa loop) supaya jelas base case vs recursive case untuk presentasi.
export function sumWeights(items){ // items: [{weight}]
  if(items.length===0) return 0;                                  // base case
  return items[0].weight + sumWeights(items.slice(1));            // recursive case
}
// Cari node pada nested tree {id,name,children}. Base case: null.
export function findRecursive(node,id){
  if(!node) return null;
  if(node.id===id) return node;
  for(const c of node.children||[]){ const r=findRecursive(c,id); if(r) return r; }
  return null;
}
// Breadcrumb untuk nested plain object. Base case: node adalah target / null.
export function breadcrumbRecursive(node,id,trail=[]){
  if(!node) return null;
  const path=[...trail,node.name];
  if(node.id===id) return path;
  for(const c of node.children||[]){ const r=breadcrumbRecursive(c,id,path); if(r) return r; }
  return null;
}
// Total item per cabang pada nested tree.
export function countPerBranchRecursive(node,perId={}){
  if(!node) return 0;                                             // base case
  let total=perId[node.id]||0;
  for(const c of node.children||[]) total+=countPerBranchRecursive(c,perId); // recursive case
  return total;
}
// Flatten nested tree -> daftar dengan kedalaman (dipakai render menu bertingkat).
export function flattenRecursive(node,depth=0,out=[]){
  if(!node) return out;
  out.push({id:node.id,name:node.name,depth});
  (node.children||[]).forEach(c=>flattenRecursive(c,depth+1,out));
  return out;
}
export default { sumWeights, findRecursive, breadcrumbRecursive, countPerBranchRecursive, flattenRecursive };
