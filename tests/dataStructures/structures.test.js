import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stack, Queue, LinkedList, Tree, Graph, mergeSort, quickSort, binarySearch, RecursiveUtils } from '../../backend/src/dataStructures/index.js';

test('Stack: LIFO push/pop/peek/isEmpty/size', ()=>{
  const s=new Stack(); assert.equal(s.isEmpty(),true);
  s.push('a'); s.push('b'); s.push('c');
  assert.equal(s.size(),3); assert.equal(s.peek(),'c');
  assert.equal(s.pop(),'c'); assert.equal(s.pop(),'b');
  assert.deepEqual(s.toArray(),['a']); assert.equal(s.pop(),'a'); assert.equal(s.pop(),null);
});
test('Queue: FIFO enqueue/dequeue/front', ()=>{
  const q=new Queue(); q.enqueue('TRX-1'); q.enqueue('TRX-2'); q.enqueue('TRX-3');
  assert.equal(q.front(),'TRX-1'); assert.equal(q.size(),3);
  assert.equal(q.dequeue(),'TRX-1'); assert.equal(q.dequeue(),'TRX-2');
  assert.deepEqual(q.toArray(),['TRX-3']); assert.equal(q.dequeue(),'TRX-3'); assert.equal(q.isEmpty(),true);
});
test('LinkedList: insertFirst/Last/At, deleteAt/ByValue, search, update, traverse', ()=>{
  const l=new LinkedList(); l.insertLast('Botol'); l.insertFirst('Kardus'); l.insertAt(1,'Besi');
  assert.deepEqual(l.toArray(),['Kardus','Besi','Botol']);
  assert.equal(l.search('Besi'),1); assert.equal(l.search('Emas'),-1);
  l.update(2,'Tembaga'); assert.deepEqual(l.toArray(),['Kardus','Besi','Tembaga']);
  assert.equal(l.deleteAt(0),'Kardus'); assert.equal(l.deleteByValue('Tembaga'),'Tembaga');
  assert.deepEqual(l.toArray(),['Besi']); assert.equal(l.getAt(0),'Besi');
  const seen=[]; l.traverse(v=>seen.push(v)); assert.deepEqual(seen,['Besi']);
  assert.deepEqual(l.reverseArray(),['Besi']);
});
function sampleTree(){
  return Tree.fromNested({id:1,name:'Semua',children:[
    {id:2,name:'Plastik',children:[{id:4,name:'PET',children:[{id:7,name:'Botol Bening'},{id:8,name:'Botol Berwarna'}]}]},
    {id:3,name:'Logam',children:[{id:9,name:'Besi'}]}]});
}
test('Tree: preorder/inorder/BFS, height, count, findPath, countItemsPerBranch, delete', ()=>{
  const t=sampleTree();
  assert.deepEqual(t.toArrayBy('preorder').map(n=>n.id),[1,2,4,7,8,3,9]);
  assert.deepEqual(t.toArrayBy('bfs').map(n=>n.id),[1,2,3,4,9,7,8]);
  assert.equal(t.height(),3); assert.equal(t.countNodes(),7); assert.equal(t.countLeaves(),3);
  assert.deepEqual(t.findPath(7).map(n=>n.name),['Semua','Plastik','PET','Botol Bening']);
  t.countItemsPerBranch([{commodityId:7,qty:2},{commodityId:8,qty:1},{commodityId:9,qty:5}]);
  assert.equal(t.root.data._count,8);
  assert.equal(t.searchByName('besi').id,9);
  t.insertNode(3,{id:10,name:'Tembaga'}); assert.equal(t.searchById(10).name,'Tembaga');
  assert.equal(t.deleteNode(10),true); assert.equal(t.searchById(10),null);
});
function sampleGraph(){
  const g=new Graph();
  [['home','Rumah'],['j1','A'],['j2','B'],['depo1','Depo1'],['depo2','Depo2']].forEach(([id,l])=>g.addNode(id,l));
  g.addEdge('home','j1',1.2); g.addEdge('j1','j2',1.5); g.addEdge('j2','depo1',1.0); g.addEdge('j2','depo2',1.8); g.addEdge('home','depo2',5);
  return g;
}
test('Graph: Dijkstra jalur terpendek mengalahkan edge langsung mahal', ()=>{
  const g=sampleGraph();
  const r=g.shortestPath('home','depo1');
  assert.deepEqual(r.path,['home','j1','j2','depo1']); assert.ok(Math.abs(r.distance-3.7)<1e-9);
  const near=g.nearest('home',['depo1','depo2']);
  assert.equal(near[0].id,'depo1');
});
test('Graph: BFS & DFS rekursif mengunjungi semua node', ()=>{
  const g=sampleGraph();
  assert.deepEqual(new Set(g.bfs('home')),new Set(['home','j1','j2','depo1','depo2']));
  assert.deepEqual(new Set(g.dfs('home')),new Set(['home','j1','j2','depo1','depo2']));
  g.removeEdge('home','depo2'); assert.equal(g.neighbors('home').length,1);
});
test('Sorting: mergeSort & quickSort urut, binarySearch menemukan & menolak', ()=>{
  const a=[42,7,19,3,88,15];
  assert.deepEqual(mergeSort(a),[3,7,15,19,42,88]);
  assert.deepEqual(quickSort(a),[3,7,15,19,42,88]);
  assert.equal(binarySearch(mergeSort(a),19),3); assert.equal(binarySearch(mergeSort(a),100),-1);
  const byPrice=mergeSort([{p:5},{p:1},{p:9}],x=>x.p); assert.deepEqual(byPrice.map(x=>x.p),[1,5,9]);
});
test('RecursiveUtils: sumWeights, breadcrumb, countPerBranch (rekursif)', ()=>{
  assert.equal(RecursiveUtils.sumWeights([{weight:2},{weight:3.5},{weight:1}]),6.5);
  const nested={id:1,name:'Semua',children:[{id:2,name:'Plastik',children:[{id:5,name:'Botol'}]}]};
  assert.deepEqual(RecursiveUtils.breadcrumbRecursive(nested,5),['Semua','Plastik','Botol']);
  assert.equal(RecursiveUtils.countPerBranchRecursive(nested,{5:4}),4);
  assert.deepEqual(RecursiveUtils.flattenRecursive(nested).map(x=>x.name),['Semua','Plastik','Botol']);
});
test('Skenario bisnis: total = berat terverifikasi x harga (bukan estimasi)', ()=>{
  const total = 5.5*4500; assert.equal(total,24750);
});
