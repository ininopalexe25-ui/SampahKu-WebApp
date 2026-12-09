// Sorting manual (merge sort & quick sort) + binary search — nilai plus opsional dari prompt.
// Sengaja ditulis sendiri, BUKAN memakai Array.prototype.sort, agar bisa diuji & dijelaskan.
export function mergeSort(arr, keyFn=(x)=>x){
  if(arr.length<=1) return [...arr];               // base case
  const mid=Math.floor(arr.length/2);
  const left=mergeSort(arr.slice(0,mid),keyFn), right=mergeSort(arr.slice(mid),keyFn); // recursive case: bagi dua
  const out=[]; let i=0,j=0;
  while(i<left.length&&j<right.length){ if(keyFn(left[i])<=keyFn(right[j])) out.push(left[i++]); else out.push(right[j++]); }
  return [...out,...left.slice(i),...right.slice(j)];
}
export function quickSort(arr,keyFn=(x)=>x){
  if(arr.length<=1) return [...arr];               // base case
  const pivot=arr[arr.length-1];                   // pivot = elemen terakhir (sederhana untuk dijelaskan)
  const rest=arr.slice(0,-1);
  const lo=rest.filter(x=>keyFn(x)<keyFn(pivot)), hi=rest.filter(x=>keyFn(x)>=keyFn(pivot));
  return [...quickSort(lo,keyFn),pivot,...quickSort(hi,keyFn)]; // rekursif pada partisi kiri & kanan
}
// Binary search pada data TERURUT naik menurut keyFn. Mengembalikan indeks atau -1.
export function binarySearch(sortedArr,target,keyFn=(x)=>x){
  let lo=0, hi=sortedArr.length-1;
  while(lo<=hi){
    const mid=Math.floor((lo+hi)/2), v=keyFn(sortedArr[mid]);
    if(v===target) return mid;
    if(v<target) lo=mid+1; else hi=mid-1;
  }
  return -1;
}
export default { mergeSort, quickSort, binarySearch };
