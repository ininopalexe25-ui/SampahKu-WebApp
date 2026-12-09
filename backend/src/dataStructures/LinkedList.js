// Doubly Linked List dari nol (node + next/prev).
// Dipakai: item keranjang setoran & pesan chat — keduanya sering disisip/dihapus di tengah.
// Alasan vs Array: sisip/hapus di tengah O(1) relink pointer (Array O(n) geser). Kelemahan: akses indeks O(n).
export class LinkedListNode { constructor(value){ this.value=value; this.next=null; this.prev=null; } }
const eq=(a,b)=> typeof a==='function' ? a(b) : b===a;
export class LinkedList {
  constructor(values=[]){ this.head=null; this.tail=null; this._size=0; values.forEach(v=>this.insertLast(v)); }
  isEmpty(){ return this._size===0; }
  size(){ return this._size; }
  clear(){ this.head=this.tail=null; this._size=0; }
  _nodeAt(index){
    if(index<0||index>=this._size) return null;
    // jalan dari ujung yang lebih dekat: keuntungan doubly linked list
    let cur, steps;
    if(index<=this._size/2){ cur=this.head; for(let i=0;i<index;i++) cur=cur.next; }
    else { cur=this.tail; for(let i=this._size-1;i>index;i--) cur=cur.prev; }
    return cur;
  }
  getAt(index){ const n=this._nodeAt(index); return n?n.value:undefined; }
  insertFirst(value){ const n=new LinkedListNode(value); if(this.isEmpty()){ this.head=this.tail=n; } else { n.next=this.head; this.head.prev=n; this.head=n; } this._size++; return this; }
  insertLast(value){ const n=new LinkedListNode(value); if(this.isEmpty()){ this.head=this.tail=n; } else { n.prev=this.tail; this.tail.next=n; this.tail=n; } this._size++; return this; }
  insertAt(index,value){
    if(index<=0) return this.insertFirst(value);
    if(index>=this._size) return this.insertLast(value);
    const after=this._nodeAt(index), before=after.prev, n=new LinkedListNode(value);
    n.prev=before; n.next=after; before.next=n; after.prev=n; this._size++; return this;
  }
  _unlink(node){
    if(node.prev) node.prev.next=node.next; else this.head=node.next;
    if(node.next) node.next.prev=node.prev; else this.tail=node.prev;
    this._size--; return node.value;
  }
  deleteFirst(){ return this.isEmpty()?undefined:this._unlink(this.head); }
  deleteLast(){ return this.isEmpty()?undefined:this._unlink(this.tail); }
  deleteAt(index){ const n=this._nodeAt(index); return n?this._unlink(n):undefined; }
  deleteByValue(value){
    let cur=this.head;
    while(cur){ if(eq(value,cur.value)) return this._unlink(cur); cur=cur.next; }
    return undefined;
  }
  search(value){ let cur=this.head,i=0; while(cur){ if(eq(value,cur.value)) return i; cur=cur.next; i++; } return -1; }
  find(value){ const i=this.search(value); return i===-1?undefined:this.getAt(i); }
  update(index,value){ const n=this._nodeAt(index); if(!n) return false; n.value=value; return true; }
  updateByValue(oldValue,newValue){ let cur=this.head; while(cur){ if(eq(oldValue,cur.value)){ cur.value=newValue; return true; } cur=cur.next; } return false; }
  traverse(fn){ let cur=this.head,i=0; while(cur){ fn(cur.value,i); cur=cur.next; i++; } }
  toArray(){ const out=[]; this.traverse(v=>out.push(v)); return out; }
  reverseArray(){ const out=[]; let cur=this.tail; while(cur){ out.push(cur.value); cur=cur.prev; } return out; }
  tampilkan(){ return this.toArray(); }
}
export default LinkedList;
