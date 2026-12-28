// Parts price list: supplier part numbers, the agent (OEM) number they replace, prices and stock.
// Kept on this device in its own database, so big supplier lists do not slow down sync.
const DB="pitside-parts";let dbp;
const db=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("p",{keyPath:"id"});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction("p",m);let v;Promise.resolve(f(t.objectStore("p"))).then(x=>v=x);t.oncomplete=()=>ok(v);t.onerror=t.onabort=()=>no(t.error)})};
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
export const norm=s=>String(s??"").toUpperCase().replace(/\bBQ\b/g,"").replace(/[^A-Z0-9]/g,"");
const num=v=>{const n=parseFloat(String(v??"").replace(/[^\d.,-]/g,"").replace(/,(?=\d{3}\b)/g,"").replace(",","."));return isFinite(n)?n:0};
export const all=()=>tx("readonly",s=>rq(s.getAll()));
export const put=L=>tx("readwrite",s=>{for(const p of L)s.put(p)});
export const del=id=>tx("readwrite",s=>{s.delete(id)});
export const clearSup=async sup=>{const L=(await all()).filter(p=>p.sup===sup);await tx("readwrite",s=>{for(const p of L)s.delete(p.id)});return L.length};
export const mk=(sup,o)=>{const oem=String(o.oem||"").trim(),ref=String(o.ref||oem).trim();return{id:sup+"|"+norm(ref||oem),sup,oem,ref,k:norm(oem||ref),kr:norm(ref),d:String(o.d||"").trim(),brand:String(o.brand||"").trim(),price:num(o.price),stock:String(o.stock??"").trim(),upd:o.upd||new Date().toISOString().slice(0,10)}};
// Guess which columns hold what, from the header row
const H={oem:/oem|original|cross|replaces|ref.*(orig|oem)|agent|competitor/i,ref:/^(?!.*(oem|orig|cross)).*(part|code|ref|article|item|sku|stock ?code|no\b|number)/i,d:/desc|name|product|item desc/i,price:/price|nett|net|cost|rand|zar|amount|rrp/i,brand:/brand|make|manuf|machine|application|fits/i,stock:/stock|soh|qty|avail/i};
export function guess(head){const m={};head.forEach((h,i)=>{for(const[k,re]of Object.entries(H))if(m[k]==null&&re.test(String(h)))m[k]=i});if(m.ref==null&&m.oem!=null)m.ref=m.oem;return m}
export async function readTable(file){if(/\.(xlsx|xls|ods)$/i.test(file.name)){const X=await import("xlsx"),wb=X.read(await file.arrayBuffer(),{type:"array"}),ws=wb.Sheets[wb.SheetNames[0]];return X.utils.sheet_to_json(ws,{header:1,defval:"",raw:false})}
  const t=await file.text(),sep=(t.split("\n")[0].match(/;/g)||[]).length>(t.split("\n")[0].match(/,/g)||[]).length?";":t.includes("\t")?"\t":",",rows=[];let row=[],cur="",q=false;
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'&&t[i+1]==='"'){cur+='"';i++}else if(c==='"')q=false;else cur+=c}else if(c==='"')q=true;else if(c===sep){row.push(cur);cur=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&t[i+1]==="\n")i++;row.push(cur);rows.push(row);row=[];cur=""}else cur+=c}
  if(cur||row.length){row.push(cur);rows.push(row)}return rows.filter(r=>r.some(c=>String(c).trim()))}
export function headerRow(rows){let best=0,bi=0;rows.slice(0,15).forEach((r,i)=>{const g=Object.keys(guess(r)).length;if(g>best){best=g;bi=i}});return bi}
export function build(rows,hi,map,sup){const out=[];for(const r of rows.slice(hi+1)){const o={};for(const[k,i]of Object.entries(map))if(i!==""&&i!=null)o[k]=r[+i];if(!(o.ref||o.oem))continue;out.push(mk(sup,o))}return out}
export function find(L,q){q=String(q||"").trim();if(!q)return[];const n=norm(q),W=q.toLowerCase().split(/\s+/);
  const exact=L.filter(p=>n.length>=4&&(p.k===n||p.kr===n));const loose=L.filter(p=>!exact.includes(p)&&(n.length>=4&&(p.k.includes(n)||p.kr.includes(n))||W.every(w=>(p.d+" "+p.brand+" "+p.oem+" "+p.ref).toLowerCase().includes(w))));
  return[...exact,...loose].slice(0,100)}
// Match a job card or order line ("VOE17515206 fuel filter") to the list, cheapest first
export function match(L,line){const toks=String(line||"").split(/\s+/).filter(t=>/\d/.test(t)&&t.length>=4);for(const t of toks){const n=norm(t),m=L.filter(p=>p.k===n||p.kr===n).sort((a,b)=>(a.price||1e12)-(b.price||1e12));if(m.length)return m}return[]}
export function csv(L){const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';return"\ufeff"+[["Supplier","Supplier part number","Agent part number","Description","Machine or brand","Price N$ ex VAT","Stock","Updated"],...L.map(p=>[p.sup,p.ref,p.oem,p.d,p.brand,p.price,p.stock,p.upd])].map(r=>r.map(q).join(",")).join("\r\n")}
