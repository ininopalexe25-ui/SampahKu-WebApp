// Queue (FIFO) berbasis node dengan pointer head & tail.
// Dipakai: antrean jemputan pengepul, antrean kliring penarikan admin.
// Alasan: enqueue di tail, dequeue di head — keduanya O(1), tanpa geser elemen seperti array shift().
export class QueueNode { constructor(value){ this.value=value; this.next=null; } }
export class Queue {
  constructor(){ this.head=null; this.tail=null; this._size=0; }
  enqueue(value){
    const n=new QueueNode(value);
    if(this.isEmpty()){ this.head=this.tail=n; } else { this.tail.next=n; this.tail=n; }
    this._size++; return this._size;
  }
  dequeue(){ if(this.isEmpty()) return null; const v=this.head.value; this.head=this.head.next; if(!this.head) this.tail=null; this._size--; return v; }
  front(){ return this.isEmpty()?null:this.head.value; }
  back(){ return this.isEmpty()?null:this.tail.value; }
  isEmpty(){ return this.head===null; }
  size(){ return this._size; }
  clear(){ this.head=this.tail=null; this._size=0; }
  toArray(){ const out=[]; let c=this.head; while(c){ out.push(c.value); c=c.next; } return out; } // front -> back
  tampilkan(){ return this.toArray(); }
}
export default Queue;
