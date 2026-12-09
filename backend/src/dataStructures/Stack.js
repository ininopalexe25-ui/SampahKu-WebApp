// Stack (LIFO) berbasis node berantai — BUKAN array JS.
// Dipakai: undo hapus item keranjang & undo ubah harga.
// Alasan: operasi hanya di "puncak" (top), jadi rantai node cukup dan tak perlu geser indeks.
export class StackNode { constructor(value){ this.value=value; this.next=null; } }
export class Stack {
  constructor(){ this.top=null; this._size=0; }
  push(value){ const n=new StackNode(value); n.next=this.top; this.top=n; this._size++; return this._size; }
  pop(){ if(this.isEmpty()) return null; const v=this.top.value; this.top=this.top.next; this._size--; return v; }
  peek(){ return this.isEmpty()?null:this.top.value; }
  isEmpty(){ return this.top===null; }
  size(){ return this._size; }
  clear(){ this.top=null; this._size=0; }
  toArray(){ const out=[]; let c=this.top; while(c){ out.push(c.value); c=c.next; } return out; } // top -> bottom
  tampilkan(){ return this.toArray(); }
}
export default Stack;
