import{defineConfig}from"vite";import{createHash}from"node:crypto";import{readdirSync,readFileSync}from"node:fs";
// Writes sw.js with the full list of built files, so the whole app is on the phone after the first visit.
const offline=()=>({name:"offline",apply:"build",generateBundle(_,b){
  const files=["/",...Object.keys(b).filter(f=>f!=="index.html"&&!f.endsWith(".map")&&!/\.woff$/.test(f)).map(f=>"/"+f),...readdirSync("public").map(f=>"/"+f)];
  const h=createHash("sha256");h.update(readFileSync("index.html"));for(const f of readdirSync("public"))h.update(readFileSync("public/"+f));for(const f of Object.values(b))h.update(f.fileName).update(String(f.code??f.source));
  this.emitFile({type:"asset",fileName:"sw.js",source:`const C="pitside-${h.digest("hex").slice(0,12)}",F=${JSON.stringify(files)};
addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:"reload"}))))));
addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("pitside-")).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener("message",e=>{if(e.data==="go")skipWaiting()});
addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
e.respondWith(caches.open(C).then(c=>c.match(e.request.mode==="navigate"?"/":u.pathname)).then(m=>m||fetch(e.request)))});`})}});
export default defineConfig({plugins:[offline()],build:{target:"es2022",chunkSizeWarningLimit:2500}});
