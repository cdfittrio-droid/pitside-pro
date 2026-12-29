// Link from our company app to the subscription app's database: customer requests arrive here, we quote, book, take the deposit and the balance, and turn them into our job cards.
import{rMoney,payLine,RSTAT}from"./team.js";
const URL=import.meta.env.VITE_PRO_URL,KEY=import.meta.env.VITE_PRO_KEY;
export const on=!!(URL&&KEY)&&(import.meta.env.VITE_EDITION||"company")!=="subscription";
let sb=null,sess=null;
async function c(){if(!sb){const{createClient}=await import("@supabase/supabase-js");sb=createClient(URL,KEY,{auth:{storageKey:"pitside-pro-link",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})}return sb}
export async function init(){if(!on)return null;try{const{data}=await(await c()).auth.getSession();sess=data.session}catch{sess=null}return sess}
export const email=()=>sess?.user?.email||"";
export async function signIn(e,p){const{data,error}=await(await c()).auth.signInWithPassword({email:e,password:p});if(error)throw new Error(error.message==="Invalid login credentials"?"That email or password is wrong.":error.message);sess=data.session}
export async function signOut(){try{await(await c()).auth.signOut({scope:"local"})}catch{}sess=null}
export async function load(){const s=await c(),[pf,o,r]=await Promise.all([s.rpc("pitside_is_platform"),s.rpc("pitside_orgs_all"),s.from("pitside_requests").select("*").order("created_at",{ascending:false}).limit(1000)]);
  if(pf.error||!pf.data)throw new Error("This login is not the platform admin of the subscription app.");if(o.error)throw new Error(o.error.message);if(r.error)throw new Error(r.error.message);return{list:o.data,reqs:r.data,pays:[]}}
export async function upd(id,patch){const{error}=await(await c()).from("pitside_requests").update({...patch,updated_at:new Date().toISOString()}).eq("id",id);if(error)throw new Error(error.message)}
const tg=(c,t)=>`<span class="tag ${c}">${t}</span>`;
const WT={Breakdown:"Breakdown",Inspection:"Inspection","Service call":"Preventive service","Parts order":"Corrective",Training:"Modification",Other:"Corrective"};
const PRI={"Machine down":"Machine down",Urgent:"Soon",Normal:"Planned"};
export function jobFrom(r,orgName,base,no){const lines=(r.lines||[]);return{...base,no,customer:orgName,site:r.site||"",contact:[r.contact,r.phone].filter(Boolean).join(", "),orderNo:"R"+r.no,machineName:r.machine||"",wtype:WT[r.kind]||"Corrective",priority:PRI[r.urgency]||"Planned",need:r.wanted||"",sched:r.booked_for||"",fault:`${r.kind} requested by ${r.created_name||orgName}${r.details?": "+r.details:""}`,parts:lines.map(l=>({d:l.d,q:l.q||1,c:""})),reqId:r.id,reqNo:r.no}}
// Requests that are accepted (or booked) and have no job card yet
export const needJob=Q=>(Q?.reqs||[]).filter(r=>["Accepted","Booked","In progress"].includes(r.status)&&!r.job_ref);
export function panelHTML(c){const{esc,money,Q,auto}=c;
  if(!on)return"";
  if(!email())return`<details class="pq" open><summary><b>Customer requests</b> <span class="sm mute">from the subscription app</span></summary><p class="sm">Sign in once with the platform login of the subscription app (pitside-pro) to receive customers' service requests and parts orders here.</p><div class="stk" style="max-width:420px"><label>Email<input id="pq-em" type="email" autocomplete="username"></label><label>Password<input id="pq-pw" type="password" autocomplete="current-password"></label><button data-a="pqin">Connect</button></div></details>`;
  if(!Q)return`<details class="pq" open><summary><b>Customer requests</b></summary><p>Loading requests...</p></details>`;
  if(Q.err)return`<details class="pq" open><summary><b>Customer requests</b></summary><p class="stop">${esc(Q.err)}</p><div class="row"><button class="b2" data-a="pqload">Try again</button><button class="bx" data-a="pqout">Sign out</button></div></details>`;
  const on_=id=>Q.list.find(g=>g.id===id)?.name||"Company",L=Q.reqs,G=[["To quote",L.filter(r=>r.status==="New")],["Waiting for the customer",L.filter(r=>r.status==="Quoted")],["Accepted: take the deposit and book",L.filter(r=>["Accepted","Booked"].includes(r.status))],["In progress",L.filter(r=>r.status==="In progress")],["Done: balance due",L.filter(r=>r.status==="Done"&&!r.balance_on&&(+r.quote||+r.invoice))]];
  const act=r=>{const b=[];if(r.status==="New")b.push(`<button class="b2" data-a="preq" data-id="${esc(r.id)}">Quote</button>`);
    if(["Accepted","Booked","In progress"].includes(r.status)&&!r.job_ref)b.push(`<button class="b2" data-a="pqjob" data-id="${esc(r.id)}">Make job card</button>`);
    if(["Accepted","Booked"].includes(r.status)&&!r.deposit_on&&(+r.quote||+r.invoice))b.push(`<button class="b2" data-a="pqdep" data-id="${esc(r.id)}">Deposit ${esc(money(rMoney(r).dep))} paid</button>`);
    if(["Accepted","Booked"].includes(r.status)&&(r.deposit_on||!(+r.quote||+r.invoice)))b.push(`<button class="b2" data-a="pqstart" data-id="${esc(r.id)}">Start work</button>`);
    if(r.status==="In progress")b.push(`<button class="b2" data-a="pqdone" data-id="${esc(r.id)}">Work done</button>`);
    if(r.status==="Done"&&!r.balance_on&&(+r.quote||+r.invoice))b.push(`<button class="b2" data-a="pqbal" data-id="${esc(r.id)}">Balance ${esc(money(rMoney(r).bal))} paid</button>`);
    return b.length?`<div class="row" style="margin-top:6px">${b.join("")}</div>`:""};
  const n=L.filter(r=>r.status==="New").length;
  return`<details class="pq" open><summary><b>Customer requests</b> ${n?tg("y",n+" new"):""}</summary>
  <div class="row sp" style="margin:8px 0"><label class="ck" style="margin:0"><input type="checkbox" id="pq-auto"${auto?" checked":""}>Make a job card automatically when a customer accepts a quote</label><span class="row"><button class="b2" data-a="pqload">Refresh</button><button class="bx" data-a="pqout">Sign out</button></span></div>
  <p class="sm mute">Signed in to the subscription app as ${esc(email())}. Half the quote is paid before work starts and the rest on completion.</p>
  ${G.filter(([,l])=>l.length).map(([h,l])=>`<h3>${h}</h3>${l.map(r=>`<div class="item"><span class="row sp"><b>R${r.no} ${esc(on_(r.org_id))}: ${esc(r.kind)}</b>${r.urgency!=="Normal"?tg(r.urgency==="Machine down"?"r":"y",r.urgency):""}</span><span class="mute">${esc([String(r.created_at).slice(0,10),r.machine,r.site,r.created_name,r.quote?"quote "+money(r.quote):"",r.job_ref?"job card "+r.job_ref:""].filter(Boolean).join(", "))}</span>${r.details?`<span class="sm" style="display:block">${esc(r.details).slice(0,220)}</span>`:""}${(r.lines||[]).length?`<span class="sm" style="display:block">${esc(r.lines.map(l=>(l.q||1)+" x "+l.d).join("; "))}</span>`:""}${payLine(r,money)?`<span style="display:block;margin-top:4px">${payLine(r,money)}</span>`:""}${act(r)}<button class="bx" data-a="preq" data-id="${esc(r.id)}" style="margin-top:6px">Open</button></div>`).join("")}`).join("")||`<p class="mute">No open requests.</p>`}</details>`}
