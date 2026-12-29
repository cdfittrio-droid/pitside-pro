// Offline first storage. Every read and write uses IndexedDB on the phone.
// With Supabase set up and a signed-in user, changes sync in the background.
const URL_=import.meta.env.VITE_SUPABASE_URL,KEY=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloud=!!(URL_&&KEY);
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let ME=cloud?ls.get("pitside-srv"):null,ORG=null,rej=0,sb=null,user=cloud?ls.get("pitside-user"):null,session=null,db,busy=false,again=false,failed=false,dirty=0,recover=/type=recovery/.test(location.hash),swWaiting=null,offline=false;
const changed=new Set(),stat=new Set(),tellS=()=>stat.forEach(f=>f()),tell=c=>changed.forEach(f=>f(c));
const uid8=()=>user?(ORG?user.id+"_"+ORG.id:user.id):"local";
const ALL=["machines","jobs","manuals","manualparts","safety","plan","field","orders","admin","customers","quotes","stock","tools"];
function pickOrg(){const L=ME?.orgs||[],w=ls.get("pitside-org");ORG=L.find(o=>o.id===w)||L[0]||null}
// The server says who this person is: their companies, role in each, and whether the subscription allows changes.
export const me=()=>ME,org=()=>ORG,team=()=>!!(user&&ORG),rejected=()=>rej,userId=()=>user?.id||"";
export const writable=()=>!(user&&ORG&&ORG.writable===false);
async function reopen(){const n=uid8();if(db?.name==="pitside-"+n)return;const prev=db;db=await openDb(n);
  if(prev&&user&&prev.name==="pitside-"+user.id){const old=await req(prev.transaction("docs").objectStore("docs").getAll());if(old.length){const t=db.transaction("docs","readwrite");old.forEach(d=>t.objectStore("docs").put({...d,dirty:1}));await done(t);const c=prev.transaction("docs","readwrite");c.objectStore("docs").clear();await done(c)}}
  prev?.close();await count()}
let lastMe=0,meOnce=false;async function loadMe(){if(!session||!navigator.onLine)return;lastMe=Date.now();try{await sb.rpc("pitside_claim");const{data,error}=await sb.rpc("pitside_me");if(error)throw error;const before=JSON.stringify([ORG?.id,ORG?.role,ORG?.writable,ORG?.modules]);ME=data;ls.set("pitside-srv",ME);pickOrg();
  if(JSON.stringify([ORG?.id,ORG?.role,ORG?.writable,ORG?.modules])!==before){await reopen();tell([...ALL,"me"])}else if(!meOnce)tell(["me"]);meOnce=true;tellS()}catch(e){console.warn("me",e)}}
export async function setOrg(id){ls.set("pitside-org",id);pickOrg();await reopen();tell([...ALL,"me"]);sync()}
export const rpc=async(f,a)=>{if(!sb||!session)throw new Error("Sign in first, with signal.");const{data,error}=await sb.rpc(f,a);if(error)throw new Error(error.message);return data};
export const from=t=>sb.from(t);
export const refreshMe=loadMe;
const openDb=name=>new Promise((ok,no)=>{const r=indexedDB.open("pitside-"+name,1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore("docs",{keyPath:"k"});s.createIndex("col","col");s.createIndex("ref","ref");s.createIndex("dirty","dirty");r.result.createObjectStore("meta")};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const done=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)});
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idx=(d,i,v)=>req(d.transaction("docs").objectStore("docs").index(i).getAll(v));
const meta=k=>req(db.transaction("meta").objectStore("meta").get(k));
const setMeta=(k,v)=>{const t=db.transaction("meta","readwrite");t.objectStore("meta").put(v,k);return done(t)};
async function count(){dirty=await req(db.transaction("docs").objectStore("docs").index("dirty").count(1));tellS()}

export const onChange=f=>changed.add(f),onStatus=f=>stat.add(f),pending=()=>dirty,signedIn=()=>!!session,recovering=()=>recover;
export const all=async c=>(await idx(db,"col",c)).filter(r=>!r.deleted).map(r=>({...r.data,id:r.id}));
export const where=async(c,ref)=>(await idx(db,"ref",c+"/"+ref)).filter(r=>!r.deleted).map(r=>r.data).sort((a,b)=>a.n-b.n);
const row=(col,id,data,x)=>({k:col+"/"+id,col,id,data,ref:data?.manualId?col+"/"+data.manualId:"",deleted:0,dirty:1,v:crypto.randomUUID?.()||Math.random().toString(36),...x});
export async function put(col,id,data){if(!writable())throw Object.assign(new Error("read only"),{name:"ReadOnly"});const t=db.transaction("docs","readwrite");t.objectStore("docs").put(row(col,id,JSON.parse(JSON.stringify(data))));await done(t);tell([col]);await count();sync()}
export async function remove(col,id){if(!writable())throw Object.assign(new Error("read only"),{name:"ReadOnly"});const t=db.transaction("docs","readwrite");const s=t.objectStore("docs");user?s.put(row(col,id,null,{deleted:1})):s.delete(col+"/"+id);await done(t);tell([col]);await count();sync()}

export async function sync(){
  if(!session||!ORG||!navigator.onLine)return tellS();if(busy){again=true;return}
  busy=true;tellS();
  try{
    for(;;){ // push in small batches, because manual pages are large
      const rows=await req(db.transaction("docs").objectStore("docs").index("dirty").getAll(1,8));if(!rows.length)break;
      const up=L=>sb.from("pitside_docs").upsert(L.map(r=>({org_id:ORG.id,col:r.col,id:r.id,data:r.data,deleted:!!r.deleted})),{onConflict:"org_id,col,id"});
      let{error}=await up(rows);const no=new Set();
      if(error&&error.code==="42501"){if(!ORG.writable)throw error;for(const r of rows){const x=await up([r]);if(x.error){if(x.error.code==="42501")no.add(r.k);else throw x.error}}}else if(error)throw error;
      const t=db.transaction("docs","readwrite"),s=t.objectStore("docs");rej+=no.size;
      for(const r of rows){const q=s.get(r.k);q.onsuccess=()=>{if(q.result?.v===r.v)r.deleted&&!no.has(r.k)?s.delete(r.k):s.put({...q.result,dirty:no.has(r.k)?2:0})}}
      await done(t);await count()}
    let since=await meta("since")||"1970-01-01T00:00:00Z",after=null;const cols=new Set();
    const from=new Date(new Date(since).getTime()-6e4).toISOString(); // overlap, so a slow write on another device is not missed
    for(;;){
      let q=sb.from("pitside_docs").select("col,id,data,deleted,updated_at,seq").eq("org_id",ORG.id).gte("updated_at",from).order("seq").limit(20);if(after!=null)q=q.gt("seq",after);
      const{data,error}=await q;if(error)throw error;
      const t=db.transaction("docs","readwrite"),s=t.objectStore("docs");
      for(const r of data){const k=r.col+"/"+r.id,g=s.get(k);g.onsuccess=()=>{const c=g.result;if(c?.dirty||c?.seq===r.seq)return;if(r.deleted){if(c){s.delete(k);cols.add(r.col)}}else{s.put(row(r.col,r.id,r.data,{dirty:0,seq:r.seq}));cols.add(r.col)}};if(r.updated_at>since)since=r.updated_at;after=r.seq}
      await done(t);if(data.length<20)break}
    await setMeta("since",since);failed=false;if(cols.size)tell([...cols])
  }catch(e){failed=true;console.warn("sync",e)}
  busy=false;await count();if(again){again=false;sync()}}

export function status(){
  if(swWaiting)return{kind:"new",text:"Update ready, tap to restart"};
  const on=navigator.onLine,n=dirty+" change"+(dirty===1?"":"s")+" waiting";
  if(!user)return{kind:on?"ok":"off",text:on?(offline?"Ready for offline use":"Not ready for offline yet"):"Offline, saved on this phone"};
  if(!on)return{kind:"off",text:"Offline"+(dirty?", "+n:", all saved")};
  if(!session)return{kind:"bad",text:"Sign in again to sync"};
  if(!ORG)return ME?.platform?{kind:"ok",text:"Platform admin"}:{kind:"bad",text:"Not linked to a company yet"};if(ORG.writable===false)return{kind:"bad",text:"Read only, subscription not active"};
  if(busy)return{kind:"ok",text:"Syncing"};if(failed)return{kind:"bad",text:"Could not sync, "+(dirty?n:"will retry")};
  return{kind:"ok",text:"Synced"}}
export const offlineReady=()=>offline;
export const account=()=>user?{email:user.email,expired:!session&&navigator.onLine}:null;
export const token=async()=>(await sb.auth.getSession()).data.session?.access_token||"";
const remember=s=>{session=s;user={id:s.user.id,email:s.user.email};ls.set("pitside-user",user)};
const friendly=e=>/fetch|network/i.test(e.message)?"No connection. Try again when you have signal.":e.message;
export async function signIn(email,password){const{data,error}=await sb.auth.signInWithPassword({email,password});if(error)return friendly(error);remember(data.session);return""}
export async function signUp(email,password){const{data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(error)return friendly(error);if(!data.session)return"Check your email and tap the link, then sign in here.";remember(data.session);return""}
export async function forgot(email){const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});return error?friendly(error):""}
export async function newPassword(password){const{error}=await sb.auth.updateUser({password});if(error)return friendly(error);recover=false;return""}
export async function signOut(){await sb.auth.signOut({scope:"local"}).catch(()=>{});const n=uid8();ls.set("pitside-user",null);ls.set("pitside-srv",null);db.close();await new Promise(r=>{const q=indexedDB.deleteDatabase("pitside-"+n);q.onsuccess=q.onerror=q.onblocked=r})}
export async function dump(){const docs=await req(db.transaction("docs").objectStore("docs").getAll());return{app:"pitside",version:1,docs:docs.filter(d=>!d.deleted).map(({col,id,data})=>({col,id,data}))}}
export async function restore(b){if(b?.app!=="pitside"||!Array.isArray(b.docs))throw 0;const ok=b.docs.filter(d=>["machines","jobs","manuals","manualparts","safety","plan","field","orders","admin","customers","quotes","stock","tools"].includes(d.col)&&/^[\w-]{1,80}$/.test(d.id)&&d.data&&typeof d.data==="object");
  const t=db.transaction("docs","readwrite");ok.forEach(d=>t.objectStore("docs").put(row(d.col,d.id,d.data)));await done(t);tell(["machines","jobs","manuals","manualparts","safety","plan","field","orders","admin","customers","quotes","stock","tools"]);await count();sync();return ok.filter(d=>d.col!=="manualparts").length}

export function applyUpdate(){swWaiting?.postMessage("go")}
function worker(){
  if(!("serviceWorker"in navigator)||import.meta.env.DEV)return;const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("/sw.js").then(r=>{const look=()=>{if(r.waiting&&had){swWaiting=r.waiting;tellS()}};look();r.addEventListener("updatefound",()=>r.installing?.addEventListener("statechange",look));setInterval(()=>navigator.onLine&&r.update().catch(()=>{}),36e5)}).catch(e=>console.warn("offline",e));
  navigator.serviceWorker.ready.then(()=>{offline=true;tellS()});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&swWaiting)location.reload()})}

export async function init(){
  pickOrg();db=await openDb(uid8());
  if(user){ // records made before signing in move into the account
    const l=await openDb("local"),old=await req(l.transaction("docs").objectStore("docs").getAll());
    if(old.length){const t=db.transaction("docs","readwrite");old.forEach(d=>t.objectStore("docs").put({...d,dirty:1}));await done(t);const c=l.transaction("docs","readwrite");c.objectStore("docs").clear();await done(c)}l.close()}
  await count();navigator.storage?.persist?.().catch(()=>{});worker();
  addEventListener("online",()=>{loadMe().then(sync)});document.addEventListener("visibilitychange",()=>{if(document.hidden)return;if(Date.now()-lastMe>3e5)loadMe().then(sync);else sync()});setInterval(()=>{if(!document.hidden)sync()},6e4);
  if(cloud)cloudStart()}
async function cloudStart(){
  const{createClient}=await import("@supabase/supabase-js");sb=createClient(URL_,KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>{
    if(s){if(user&&user.id===s.user.id){const first=!session;session=s;tellS();(first?loadMe():Promise.resolve()).then(sync)}else if(!user){remember(s);if(ev!=="PASSWORD_RECOVERY"&&!recover)location.reload();else{session=s}}}
    else if(ev==="SIGNED_OUT"){session=null;tellS()}},0)})}
