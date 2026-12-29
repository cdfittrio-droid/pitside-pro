// Job card close-out (failure report, downtime, fluids, test run, sign-offs) and extra planner views (forecast, defects, costs).
import{num}from"./logic.js";
const tg=(c,t)=>`<span class="tag ${c}">${t}</span>`,r1=n=>Math.round(n*10)/10;
const addD=(t,n)=>{const d=new Date(t+"T12:00:00");d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const mon=t=>{const d=new Date(t+"T12:00:00");return addD(t,-((d.getDay()+6)%7))};
export const SYS=["Engine","Fuel system","Cooling","Electrical","Electronics and sensors","Hydraulics","Transmission and drivetrain","Axles and final drives","Brakes","Steering","Undercarriage and tracks","Tyres and wheels","Body, frame and bucket","Cab and controls","Air conditioning","Lubrication","Fire suppression","Other"];
export const MODE=["Leak","Wear","Breakage or crack","Overheating","No power or low performance","Noise or vibration","Electrical fault","Sensor or fault code","Contamination","Seized","Loose or misaligned","Other"];
export const CAUSE=["Normal wear","Lack of maintenance","Operator error or abuse","Contaminated fluid","Wrong part or fitting","Design or manufacturing fault","Accident or damage","Overloading","Dust, heat or water","Unknown"];
export const ACT=["Replaced","Repaired","Adjusted","Cleaned","Refilled or topped up","Reset or reprogrammed","Temporary fix","No fault found"];
export const OLDP=["Not applicable","Returned to customer","Scrapped","Sent for exchange or rebuild","Kept for warranty claim"];
const sel=(l,n,L,v,esc)=>`<label>${l}<select id="f-${n}" name="${n}"><option value=""></option>${L.map(o=>`<option${o===v?" selected":""}>${esc(o)}</option>`).join("")}</select></label>`;
export function closeHTML(x,id,U){const{esc,F,A}=U,N='inputmode="decimal"',ck=(n,t)=>`<label class="ck"><input type="checkbox" id="f-${n}" name="${n}"${x[n]?" checked":""}>${esc(t)}</label>`;
  return`<details class="close"${x.status==="Closed"||x.sys?" open":""}><summary><b>Failure report and close-out</b></summary><div class="stk" style="margin-top:10px">
  <div class="g2">${F("Machine stopped","downFrom",'type="datetime-local"')}${F("Back in service","downTo",'type="datetime-local"')}</div>
  <div class="g2">${sel("System","sys",SYS,x.sys,esc)}${sel("What failed","mode",MODE,x.mode,esc)}</div>
  <div class="g2">${sel("Why it failed","cause",CAUSE,x.cause,esc)}${sel("What was done","act",ACT,x.act,esc)}</div>
  ${F("Hours or km when it came in","inH",N)}
  <div class="g2">${ck("warranty","Warranty claim")}${x.warranty?F("Claim number","claimNo"):""}</div>
  ${sel("Old parts","oldParts",OLDP,x.oldParts,esc)}
  <div class="g3">${F("Oil added, litres","oilL",N)}${F("Coolant added, litres","coolL",N)}${F("Waste oil out, litres","wasteL",N)}</div>
  ${ck("test","Test run done: no leaks, no fault codes, all functions working")}
  <div class="g2">${F("Quality checked by","qcBy",'list="dl-ppl"')}${F("Supervisor sign-off","supBy",'list="dl-ppl"')}</div>
  ${A("Follow-up work needed","follow",'placeholder="Parts on order, work to do at the next service"')}
  ${id&&String(x.follow||"").trim()&&!x.followJob?`<button type="button" class="b2" data-a="jfollow">Make a job card for the follow-up</button>`:x.followJob?`<p class="sm">Follow-up on job card #${esc(x.followJob)}</p>`:""}
  </div></details>`}
export function closeCheck(x){
  if(x.downFrom&&x.downTo){if(x.downTo<x.downFrom)return"Back in service must be after the machine stopped.";x.downH=Math.round((new Date(x.downTo)-new Date(x.downFrom))/36e5*10)/10}
  if(x.status==="Closed"&&(x.wtype==="Breakdown"||x.wtype==="Corrective")&&!x.sys)return"Choose the system that failed before closing a breakdown or repair.";
  if(x.status==="Closed"&&x.test===undefined&&x.wtype!=="Inspection"&&false)return"";
  return""}
export function closePrint(j,esc){const R=(k,v)=>v?`<tr><th>${k}</th><td>${esc(v)}</td></tr>`:"";
  const rows=[R("Machine stopped",(j.downFrom||"").replace("T"," ")),R("Back in service",(j.downTo||"").replace("T"," ")),R("System",j.sys),R("What failed",j.mode),R("Why",j.cause),R("What was done",j.act),R("Hours or km in",j.inH),R("Warranty claim",j.warranty?"Yes"+(j.claimNo?", "+j.claimNo:""):""),R("Old parts",j.oldParts),R("Oil added",j.oilL&&j.oilL+" L"),R("Coolant added",j.coolL&&j.coolL+" L"),R("Waste oil out",j.wasteL&&j.wasteL+" L"),R("Test run",j.test?"Done, all working":""),R("Quality checked by",j.qcBy),R("Supervisor",j.supBy),R("Follow-up",j.follow)].join("");
  return rows?`<h2>Failure report and close-out</h2><table class="pt">${rows}</table>`:""}

// ---------- planner extras ----------
export function forecastHTML(c){const{S,esc,t}=c,W=[...Array(12)].map((_,i)=>addD(mon(t),7*i)),ev=[];
  for(const m of S.machines){const iv=num(m.interval),hpd=num(m.hpd);if(!iv||!hpd)continue;let next=num(m.lastService)+iv;const svcH=num(m.svcH)||Math.max(2,Math.round(iv/250)*2);
    for(let k=0;k<12;k++){const d=Math.max(0,Math.ceil((next-num(m.hours))/hpd)),date=addD(t,d);if(date>addD(W[11],6))break;ev.push({m,date,h:next,svcH,open:S.jobs.some(j=>j.machineId===m.id&&j.status!=="Closed"&&j.wtype==="Preventive service")&&k===0});next+=iv}}
  for(const x of S.plan.filter(p=>p.kind==="comp")){const m=S.machines.find(m=>m.id===x.machineId),hpd=num(m?.hpd),life=num(x.life);if(!m||!hpd||!life)continue;const d=Math.ceil((life-(num(m.hours)-num(x.fitH)))/hpd),date=addD(t,Math.max(0,d));if(date<=addD(W[11],6))ev.push({m,date,comp:x.name,svcH:num(x.estH)||8})}
  const cap=(()=>{const st={crew:[],days:5,...(S.plan.find(p=>p.id==="settings")||{})};return st.crew.reduce((s,r)=>s+num(r.n)*num(r.h),0)*(num(st.days)||5)})();
  const nm=m=>[m.fleet,m.brand,m.model].filter(Boolean).join(" "),noH=S.machines.filter(m=>num(m.interval)&&!num(m.hpd));
  return`<p class="sm">Services and component changes coming in the next 12 weeks, from each machine's hours a day. Book them before they become breakdowns.</p>${noH.length?`<p class="sm" style="color:var(--red)">${noH.length} machine${noH.length>1?"s have":" has"} no hours a day, so ${noH.length>1?"they are":"it is"} not in the forecast: ${esc(noH.slice(0,6).map(nm).join(", "))}.</p>`:""}
  <div class="tw"><table><tr><th>Week</th><th>Work due</th><th>Hours</th><th>Crew hours</th></tr>${W.map(w=>{const L=ev.filter(e=>e.date>=w&&e.date<=addD(w,6)),h=L.reduce((s,e)=>s+e.svcH,0);return`<tr><td>${w.slice(5)}</td><td>${L.map(e=>`<button class="chip" data-a="${e.comp?"pv":"pmjob"}" data-v="components" data-id="${esc(e.m.id)}">${esc(nm(e.m))}: ${e.comp?esc(e.comp)+" change":e.h+" h service"}${e.open?" "+tg("","job open"):""}</button>`).join("")||'<span class="mute">Nothing due</span>'}</td><td>${h||""}</td><td>${cap?`${cap}${h>cap?" "+tg("r","Over"):""}`:"Set crew"}</td></tr>`}).join("")}</table></div>
  <p class="sm mute">Service hours are an estimate: 2 hours for every 250 hours of interval, unless you set "Hours a service takes" on the machine.</p>`}
export function defectsHTML(c){const{S,esc}=c,L=[];
  for(const x of S.safety.filter(s=>s.kind==="check"&&s.result&&s.result!=="ok")){const d=(x.list||[]).filter(i=>i.a==="Defect").map(i=>i.t);if(!d.length)continue;const has=S.jobs.some(j=>j.defectId===x.id);if(!has)L.push({x,d})}
  for(const x of S.safety.filter(s=>s.kind==="inspect"&&s.result==="faults"&&s.type==="Service vehicle and field site"))if(!S.jobs.some(j=>j.defectId===x.id))L.push({x,d:(x.faults||[]).map(f=>f.t)});
  L.sort((a,b)=>(b.x.at||b.x.date||"").localeCompare(a.x.at||a.x.date||""));
  return`<p class="sm">Defects reported on pre-start checks that have no job card yet. Turn each into a job so nothing reported is forgotten.</p>${L.map(({x,d})=>`<div class="item"><span class="row sp"><b>${esc(x.machineName||x.type||"Machine")}</b>${x.result==="stop"?tg("r","Do not use"):tg("y","Defect")}</span><span class="mute">${esc((x.at||x.date||"").replace("T"," ")+(x.by?", "+x.by:""))}</span><span>${esc(d.join("; "))}${x.notes?". "+esc(x.notes):""}</span><div class="row" style="margin-top:6px"><button class="b2" data-a="defjob" data-id="${esc(x.id)}">Make job card</button></div></div>`).join("")||`<div class="empty"><h3>No open defects</h3><p>Every reported defect is on a job card.</p></div>`}`}
export function costsHTML(c){const{S,esc,money,t}=c,st={budget:0,...(S.plan.find(p=>p.id==="settings")||{})},months=[...Array(6)].map((_,i)=>{const d=new Date(t+"T12:00:00");d.setDate(1);d.setMonth(d.getMonth()-5+i);return d.toISOString().slice(0,7)});
  const jc=j=>{const lab=num(j.labourH)*num(j.rate),pt=(j.parts||[]).reduce((s,p)=>s+num(p.q)*(p.cost!=null&&p.cost!==""?num(p.cost):num(p.c)),0);return lab+pt};
  const ocost=o=>(o.lines||[]).reduce((s,l)=>s+num(l.q)*num(l.c),0);
  const per=m=>{const J=S.jobs.filter(j=>(j.closed||j.sched||"").startsWith(m)),O=S.orders.filter(o=>!o.jobId&&o.status!=="Cancelled"&&(o.received||o.date||"").startsWith(m));return{j:J.reduce((s,j)=>s+jc(j),0),o:O.reduce((s,o)=>s+ocost(o),0)}};
  const B=num(st.budget),rows=months.map(m=>{const p=per(m),tot=p.j+p.o;return{m,...p,tot}});
  const yr=t.slice(0,4),byM={};S.jobs.filter(j=>(j.closed||"").startsWith(yr)).forEach(j=>{const k=j.machineId||j.machineName||"Other";(byM[k]??={c:0,n:0,d:0,name:j.machineName||"Other"});byM[k].c+=jc(j);byM[k].n++;byM[k].d+=num(j.downH)});
  const sys={};S.jobs.filter(j=>j.sys&&(j.closed||"").startsWith(yr)).forEach(j=>{(sys[j.sys]??={n:0,d:0});sys[j.sys].n++;sys[j.sys].d+=num(j.downH)});
  const cause={};S.jobs.filter(j=>j.cause&&(j.closed||"").startsWith(yr)).forEach(j=>{cause[j.cause]=(cause[j.cause]||0)+1});
  return`<h3>Maintenance spend against budget</h3><p class="sm">Labour and parts on job cards, plus parts orders not linked to a job.${B?"":" Set a monthly budget under Crew and targets."}</p>
  <div class="tw"><table><tr><th>Month</th><th>Job cards</th><th>Other parts</th><th>Total</th>${B?"<th>Budget</th><th>Left</th>":""}</tr>${rows.map(r=>`<tr><td>${r.m}</td><td>${esc(money(r.j))}</td><td>${esc(money(r.o))}</td><td><b>${esc(money(r.tot))}</b></td>${B?`<td>${esc(money(B))}</td><td${r.tot>B?' style="color:var(--red)"':""}>${esc(money(B-r.tot))}</td>`:""}</tr>`).join("")}</table></div>
  <h3>Cost per machine, ${yr}</h3>${Object.keys(byM).length?`<div class="tw"><table><tr><th>Machine</th><th>Jobs</th><th>Cost</th><th>Downtime</th><th>Cost per hour run</th></tr>${Object.entries(byM).sort((a,b)=>b[1].c-a[1].c).map(([k,v])=>{const m=S.machines.find(m=>m.id===k),run=m?num(m.hours)-num((m.hlog||[]).find(h=>(h.date||"").startsWith(yr))?.h??m.hours):0;return`<tr><td>${esc(m?[m.fleet,m.brand,m.model].filter(Boolean).join(" "):v.name)}</td><td>${v.n}</td><td>${esc(money(v.c))}</td><td>${r1(v.d)} h</td><td>${run>0?esc(money(v.c/run)):"Needs hour readings"}</td></tr>`}).join("")}</table></div>`:`<p class="mute">No closed jobs this year yet.</p>`}
  <h3>Where failures happen, ${yr}</h3>${Object.keys(sys).length?`<div class="tw"><table><tr><th>System</th><th>Failures</th><th>Downtime</th></tr>${Object.entries(sys).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${v.n}</td><td>${r1(v.d)} h</td></tr>`).join("")}</table></div><p class="sm"><b>Main causes:</b> ${esc(Object.entries(cause).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>k+" ("+n+")").join(", ")||"not recorded")}</p>`:`<p class="mute">Fill in the failure report when closing breakdowns to see this.</p>`}`}
