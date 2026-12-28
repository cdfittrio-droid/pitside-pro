// Diagrams and drawings: the original files kept on this device only, never uploaded or synced.
const DB="pitside-files";let dbp;
const db=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("meta",{keyPath:"id"});d.createObjectStore("blob")};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(s,m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction(s,m);let v;const st=Array.isArray(s)?s.map(x=>t.objectStore(x)):t.objectStore(s);Promise.resolve(f(st)).then(x=>v=x);t.oncomplete=()=>ok(v);t.onerror=t.onabort=()=>no(t.error)})};
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
export const list=()=>tx("meta","readonly",s=>rq(s.getAll()));
export const blob=id=>tx("blob","readonly",s=>rq(s.get(id)));
export const add=(meta,b)=>tx(["meta","blob"],"readwrite",([m,bl])=>{m.put(meta);bl.put(b,meta.id)});
export const remove=id=>tx(["meta","blob"],"readwrite",([m,bl])=>{m.delete(id);bl.delete(id)});
export const update=meta=>tx("meta","readwrite",s=>{s.put(meta)});
export async function usage(){try{const e=await navigator.storage?.estimate?.();return e?{used:e.usage||0,quota:e.quota||0}:null}catch{return null}}
export function search(L,q){q=String(q||"").trim().toLowerCase();if(q.length<2)return[];const W=q.split(/\s+/),out=[];
  for(const f of L){const head=(f.name+" "+(f.tags||"")).toLowerCase();if(W.every(w=>head.includes(w)))out.push({f,p:1,t:"Name or tags match"});
    for(const pg of f.text||[]){const t=pg.t.toLowerCase();if(W.every(w=>t.includes(w))){const i=t.indexOf(W[0]);out.push({f,p:pg.p,t:pg.t.slice(Math.max(0,i-60),i+120)})}if(out.length>80)return out}}
  return out}
let pj;async function pdfjs(){if(!pj){const[p,w]=await Promise.all([import("pdfjs-dist/legacy/build/pdf.min.mjs"),import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")]);p.GlobalWorkerOptions.workerSrc=w.default;pj=p}return pj}
export async function textOf(file,say){const p=await pdfjs(),pdf=await p.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise,out=[];
  try{for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),c=await pg.getTextContent(),t=c.items.map(x=>x.str).join(" ").replace(/\s+/g," ").trim();if(t)out.push({p:i,t:t.slice(0,6000)});pg.cleanup();if(i%10===0)say?.(`Reading page ${i} of ${pdf.numPages}`)}return{pages:pdf.numPages,text:out}}finally{pdf.destroy()}}
// Viewer: render one page of a PDF, or an image, into a container
let cur=null;
export async function view(el,b,page,zoom,name=""){if(!b)return;if(!(b.type||"").startsWith("application/pdf")&&!/\.pdf$/i.test(b.name||name)){const u=URL.createObjectURL(b);el.innerHTML=`<img src="${u}" alt="Diagram" style="width:${Math.round(zoom*100)}%;max-width:none">`;return{pages:1}}
  const p=await pdfjs();if(!cur||cur.b!==b){cur?.pdf.destroy();cur={b,pdf:await p.getDocument({data:new Uint8Array(await b.arrayBuffer()),isEvalSupported:false}).promise}}
  const n=cur.pdf.numPages,pg=await cur.pdf.getPage(Math.min(Math.max(1,page),n)),base=pg.getViewport({scale:1}),fit=Math.max(320,el.clientWidth||900)/base.width,sc=fit*zoom,dpr=Math.min(2,window.devicePixelRatio||1),vp=pg.getViewport({scale:sc*dpr});
  const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;c.style.width=vp.width/dpr+"px";c.style.height=vp.height/dpr+"px";await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;el.replaceChildren(c);pg.cleanup();return{pages:n}}
export function closeView(){cur?.pdf.destroy();cur=null}
