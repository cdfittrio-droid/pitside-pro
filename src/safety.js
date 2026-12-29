// Safety section: pre-start checks, risk assessments, permits, incidents, toolbox talks and people.
import{items,PERMITS,CARDS,DUTIES,INC,SERIOUS}from"./safety-data.js";import{TYPES}from"./data.js";
import*as S2 from"./safety2.js";
export const KINDS={check:"Pre-start checks",risk:"Risk assessments",permit:"Permits",incident:"Incidents",talk:"Toolbox talks",person:"People and tickets",...S2.KINDS2};
export const NEW={check:"Pre-start check",risk:"Risk assessment",permit:"Permit to work",incident:"Report an incident",talk:"Toolbox talk",person:"Add a person",...S2.NEW2};
const p2=n=>String(n).padStart(2,"0"),MON="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const day=(d=new Date())=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
export const now=(d=new Date())=>day(d)+"T"+p2(d.getHours())+":"+p2(d.getMinutes());
export const nice=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/.exec(s||"");return m?+m[3]+" "+MON[m[2]-1]+" "+m[1]+(m[4]?", "+m[4]:""):""};
const addDays=(s,n)=>{const d=new Date(s.length>10?s:s+"T00:00");d.setDate(d.getDate()+n);return day(d)};
export const lastCheck=(L,mid)=>L.filter(x=>x.kind==="check"&&x.machineId===mid).sort((a,b)=>b.at.localeCompare(a.at))[0];
export const stopped=(L,mid)=>lastCheck(L,mid)?.result==="stop";
export const expired=(p,on=day())=>(p?.tickets||[]).filter(t=>t.what&&t.until&&t.until<on);
const soon=p=>(p.tickets||[]).filter(t=>t.what&&t.until&&t.until>=day()&&t.until<=addDays(day(),30));
export const permitState=(p,t=now())=>p.status==="Closed"?"Closed":t<p.from?"Not started":t>p.to?"Expired":"Active";
export const score=r=>(+r.l||0)*(+r.s||0);
export const level=n=>n>=15?"Very high":n>=10?"High":n>=5?"Medium":n?"Low":"";
// Checks and talks lock once the day is over. Incidents and permits stay on record.
export const locked=(x,id)=>!!id&&(x.kind==="check"||x.kind==="talk"&&x.date!==day()||x.kind==="permit"&&x.status==="Closed");
export const canDelete=(x,id)=>!!id&&(x.kind==="person"||x.kind==="risk"||x.kind==="chem"||x.made===day());
export function fresh(kind){if(S2.KINDS2[kind])return S2.fresh2(kind,day(),now());return{kind,made:day(),...({check:{at:now(),ans:{}},risk:{date:day(),rows:[{}]},permit:{type:Object.keys(PERMITS)[0],from:now(),to:now(new Date(Date.now()+8*36e5)),ok:{},status:"Open"},incident:{type:INC[0],at:now(),status:"Open"},talk:{date:day(),topic:CARDS[0][0]},person:{tickets:[{what:"Machine operator licence"},{what:"Medical fitness certificate"},{what:"Site induction"}]}})[kind]}}
export function alerts(L,machines){
  const a=[];for(const m of machines){if(stopped(L,m.id))a.push(["r",m,"must not be used. The last check failed."]);}
  for(const x of L)if(x.kind==="permit"&&permitState(x)==="Expired")a.push(["r",x,x.type+" permit has expired. Stop the work or close it."]);
  for(const x of L)if(x.kind==="incident"&&x.status!=="Closed"&&SERIOUS.includes(x.type)&&!x.sent)a.push(["r",x,x.type+": written report due "+nice(addDays(x.at,7))+"."]);
  for(const x of L)if(x.kind==="person"){const e=expired(x),s=soon(x);if(e.length)a.push(["r",x,x.name+": "+e.map(t=>t.what).join(", ")+" expired."]);if(s.length)a.push(["y",x,x.name+": "+s.map(t=>t.what+" ends "+nice(t.until)).join(", ")+"."])}
  return[...a,...S2.alerts2(L,day(),nice)]}
export function title(x){if(S2.KINDS2[x.kind])return S2.title2(x);return({check:()=>x.machineName||"Machine",risk:()=>x.task,permit:()=>x.type,incident:()=>x.type,talk:()=>x.topic,person:()=>x.name})[x.kind]()||""}
export function sub(x){if(S2.KINDS2[x.kind])return S2.sub2(x,nice);return({check:()=>nice(x.at)+", "+x.by,risk:()=>nice(x.date)+", "+(x.by||""),permit:()=>(x.place||"")+", until "+nice(x.to),incident:()=>nice(x.at)+", "+(x.place||""),talk:()=>nice(x.date)+", "+(x.by||"")+", "+names(x.who).length+" present",person:()=>[x.role,x.company].filter(Boolean).join(", ")})[x.kind]()}
export const names=s=>String(s||"").split(/[\n,;]+/).map(t=>t.trim()).filter(Boolean);
export function badge(x){if(S2.KINDS2[x.kind])return S2.badge2(x,day());
  if(x.kind==="check")return x.result==="stop"?["r","Do not use"]:x.result==="defect"?["y","Defects"]:["","Passed"];
  if(x.kind==="permit"){const s=permitState(x);return[s==="Expired"?"r":s==="Active"?"y":"",s]}
  if(x.kind==="incident")return x.status==="Closed"?["","Closed"]:[SERIOUS.includes(x.type)?"r":"y","Open"];
  if(x.kind==="risk"){const n=Math.max(0,...(x.rows||[]).map(r=>score({l:r.l2,s:r.s2})));return n?[n>=10?"r":n>=5?"y":"",level(n)+" after controls"]:null}
  if(x.kind==="person")return expired(x).length?["r","Expired ticket"]:soon(x).length?["y","Ends soon"]:null;return null}
const when=x=>x.at||x.from||x.date||"0";
export function tab(L,machines,f,esc,ready){
  if(!ready)return"<h2>Safety</h2><p class=\"mute\">Loading saved records...</p>";
  const al=alerts(L,machines),un=machines.filter(m=>!(lastCheck(L,m.id)?.at||"").startsWith(day())),show=L.filter(x=>x.kind===f).sort((a,b)=>f==="person"?a.name.localeCompare(b.name):when(b).localeCompare(when(a)));
  const pend=S2.pendingActions(L);
  return`<h2>Safety</h2>${S2.kpis2(L,day(),nice)}${al.map(([c,x,t])=>`<button class="al ${c}" data-a="${x.kind?"editsafe":"newcheck"}" data-id="${esc(x.id)}">${x.kind?"":esc([x.fleet,x.brand,x.model].filter(Boolean).join(" "))+" "}${esc(t)}</button>`).join("")}
${un.length?`<p style="margin-top:12px"><b>Not checked today</b></p><div class="row">${un.slice(0,12).map(m=>`<button class="b2" data-a="newcheck" data-id="${esc(m.id)}">${esc(m.fleet||m.model)}</button>`).join("")}</div>`:machines.length?`<p style="margin-top:12px">Every machine has been checked today.</p>`:""}
${pend.length?`<details class="pend" style="margin-top:12px"><summary><b>${pend.length} fault${pend.length>1?"s":""} and incident fix${pend.length>1?"es":""} not yet on the corrective action list</b></summary>${pend.slice(0,30).map(p=>`<div class="src2"><span>${esc(p.what)}<br><span class="sm mute">${esc(p.from)}</span></span><button class="b2" data-a="actadd" data-r="${esc(p.ref)}">Track it</button></div>`).join("")}</details>`:""}
<div class="sg">${Object.entries(NEW).map(([k,v],i)=>`<button class="${i?"b2":""}" data-a="newsafe" data-k="${k}">${v}</button>`).join("")}</div>
<div class="row" style="margin-top:26px"><label style="flex:1;max-width:280px">Records<select id="sf">${Object.entries(KINDS).map(([k,v])=>`<option value="${k}"${k===f?" selected":""}>${v}</option>`).join("")}</select></label>${show.length?`<button class="b2" data-a="scsv" style="align-self:end">Download CSV</button>`:""}</div>
<div style="margin-top:12px">${show.map(x=>{const b=badge(x);return`<button class="item" data-a="editsafe" data-id="${esc(x.id)}"><span class="row sp"><b>${esc(title(x))}</b>${b?`<span class="tag ${b[0]}">${esc(b[1])}</span>`:""}</span><span class="mute">${esc(sub(x))}</span></button>`}).join("")||`<p class="mute">No ${KINDS[f].toLowerCase()} yet.</p>`}</div>
<h3 style="margin:28px 0 8px">Risk controls for earthmoving mines</h3>${CARDS.map(([t,c,p])=>`<details><summary>${esc(t)} <span class="mute">${c}</span></summary><ul>${p.map(i=>`<li>${esc(i)}</li>`).join("")}</ul><button class="b2" data-a="talkon" data-t="${esc(t)}" style="margin-bottom:14px">Use as toolbox talk</button></details>`).join("")}
<h3 style="margin:28px 0 8px">Main legal duties in Namibia</h3>${DUTIES.map(([t,d,r])=>`<details><summary>${esc(t)}</summary><p>${esc(d)}</p><p class="sm mute">${esc(r)}</p></details>`).join("")}
<p class="sm mute" style="margin-top:14px">Regulation numbers refer to the Regulations relating to the Health and Safety of Employees at Work, Government Notice 156 of 1997, kept under the Labour Act 11 of 2007. This is a summary, not the full law. Mines also follow the 1968 mine safety rules, which are due to be replaced, and their licence conditions. Confirm with the Chief Inspector of Mines. Checked December 2026.</p>`}

export function dialog(x,id,U){
  const{esc,F,A,Q,machines,L}=U,lk=locked(x,id),people=L.filter(p=>p.kind==="person");
  const dt=(l,n,t="datetime-local")=>F(l,n,`type="${t}" required`),list=`<datalist id="ppl">${people.map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist>`;
  const mach=`<label>Machine<select id="f-machineId" name="machineId"><option value="">Not registered</option>${machines.map(m=>`<option value="${esc(m.id)}"${m.id===x.machineId?" selected":""}>${esc([m.fleet,m.brand,m.model].filter(Boolean).join(" "))}</option>`).join("")}</select></label>`;
  const tick=(n,v,t)=>`<label class="ck"><input type="checkbox" id="f-${n.replace(".","-")}" name="${n}"${v?" checked":""}>${esc(t)}</label>`;
  const sel=(l,n,v)=>`<label class="sm">${l}<select id="r-${n.replaceAll(".","-")}" name="${n}"><option value="">-</option>${[1,2,3,4,5].map(i=>`<option${i==v?" selected":""}>${i}</option>`).join("")}</select></label>`;
  let h="";
  if(x.kind==="check"){const m=machines.find(m=>m.id===x.machineId);x.type=m?m.type:x.type||TYPES[0];
    h=`${mach}${m?"":Q("Machine type","type",TYPES)}<div class="g2">${F("Operator","by",'list="ppl" required autocomplete="off"')}${F("Hours","hours",'inputmode="decimal"')}</div>${tick("fit",x.fit,"I am rested, sober, licensed and fit to operate this machine")}
    ${items(x.type).map(([t,c],i)=>`<fieldset class="qa"><legend>${esc(t)}${c?' <span class="mute sm">stops the machine</span>':""}</legend>${["OK","Defect","N/A"].map(v=>`<label><input type="radio" id="q${i}-${v[0]}" name="ans.${i}" value="${v}"${x.ans?.[i]===v?" checked":""}><span>${v}</span></label>`).join("")}</fieldset>`).join("")}${A("Describe any defect","notes")}`}
  if(x.kind==="risk")h=`${F("Task","task","required")}<div class="g2">${dt("Date","date","date")}${F("Place","place")}</div>${F("Done by","by",'list="ppl" required autocomplete="off"')}${A("Team who took part","who")}
    <p class="sm mute">Likelihood times severity, each 1 to 5. Try to remove the hazard first, then use a safer method, then guards, then rules. Protective equipment comes last.</p>
    ${(x.rows||[]).map((r,i)=>`<div class="rk">${["h|Hazard","c|Controls"].map(s=>{const[k,l]=s.split("|");return`<label>${l}<textarea id="r-${k}${i}" name="rows.${i}.${k}" style="min-height:60px">${esc(r[k])}</textarea></label>`}).join("")}<div class="g4">${sel("Likelihood before",`rows.${i}.l`,r.l)}${sel("Severity before",`rows.${i}.s`,r.s)}${sel("Likelihood after",`rows.${i}.l2`,r.l2)}${sel("Severity after",`rows.${i}.s2`,r.s2)}</div>${F("Who makes sure",`rows.${i}.o`,"",r.o)}${x.rows.length>1?`<button type="button" class="bx" data-a="rmrow" data-l="rows" data-i="${i}">Remove hazard</button>`:""}</div>`).join("")}<button type="button" class="b2" data-a="addrow" data-l="rows">Add a hazard</button>`;
  if(x.kind==="permit")h=`${Q("Work type","type",Object.keys(PERMITS))}${mach}${F("Place","place","required")}${A("Work to be done","work","required")}<div class="g2">${dt("From","from")}${dt("Until","to")}</div><div><h3>Controls in place</h3>${PERMITS[x.type].map((t,i)=>tick("ok."+i,x.ok?.[i],t)).join("")}</div><div class="g2">${F("Issued by","issuer",'list="ppl" required autocomplete="off"')}${F("Accepted by","holder",'list="ppl" required autocomplete="off"')}</div>${id?`<div><h3>Close the permit</h3>${tick("safe",x.safe,"Work finished or stopped, tools and people clear, area left safe")}${F("Closed by","closedBy",'list="ppl" autocomplete="off"')}</div>`:""}`;
  if(x.kind==="incident"){const s=SERIOUS.includes(x.type);
    h=`${Q("What kind","type",INC)}${s?`<p class="stop">${x.type==="Fatality"?"Do not disturb the scene except to rescue people, prevent another accident or remove the dead. ":""}Get medical help first. Phone the Chief Inspector at once. The written report, Form F.5, is due within 7 days.</p>`:""}<div class="g2">${dt("When","at")}${F("Place","place","required")}</div>${mach}${A("What happened","what","required")}${A("People involved and witnesses","who")}${x.type==="Injury"||x.type==="Fatality"?F("Work days lost, 0 if none","lost",'inputmode="numeric"'):""}${A("Action taken straight away","first")}${A("Why it happened. Ask why until you reach a cause you can fix","why")}${A("What will stop it happening again","fix")}<div class="g2">${F("Who will do it","owner",'list="ppl" autocomplete="off"')}${F("Due","due",'type="date"')}</div>${s?`<div class="g2">${F("Chief Inspector told","told",'type="datetime-local"')}${F("Form F.5 sent","sent",'type="date"')}</div>${F("Safety representative told","rep",'type="date"')}`:""}${Q("Status","status",["Open","Closed"])}`}
  if(x.kind==="talk"){const c=CARDS.find(c=>c[0]===x.topic);h=`${Q("Topic","topic",[...CARDS.map(c=>c[0]),"Other"])}${c?`<ul style="margin:0;padding-left:20px">${c[2].map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`:""}<div class="g2">${dt("Date","date","date")}${F("Led by","by",'list="ppl" required autocomplete="off"')}</div>${A("Who was there, one name per line","who","required")}${A("Questions and actions","notes")}`}
  if(S2.KINDS2[x.kind])h=S2.dialog2(x,{esc,F,A,Q,tick});
  if(x.kind==="person")h=`${F("Name","name","required")}<div class="g2">${F("Role","role")}${F("Company","company")}</div><h3>Tickets and certificates</h3><p class="sm mute">Record only the expiry date of a medical, never the result.</p>${(x.tickets||[]).map((t,i)=>`<div class="tk">${F("Ticket",`tickets.${i}.what`,"",t.what)}${F("Expires",`tickets.${i}.until`,'type="date"',t.until)}<button type="button" class="b2" data-a="rmrow" data-l="tickets" data-i="${i}" aria-label="Remove ticket">&times;</button></div>`).join("")}<button type="button" class="b2" data-a="addrow" data-l="tickets">Add a ticket</button>`;
  return`<h2>${id?esc(KINDS[x.kind].replace("People and tickets","Person").replace(/s$/,"")):NEW[x.kind]}</h2>${lk?`<p class="dec">This record is locked to keep it trustworthy. Make a new one if something changed.</p>`:""}<fieldset class="bare stk"${lk?" disabled":""}>${h}</fieldset>${list}${id?`<button type="button" class="bx" data-a="copysafe">Copy as text</button>`:""}`}

// Returns an error message, or "" when the record may be saved.
export function check(x,id,L,machines){
  const m=machines.find(m=>m.id===x.machineId);x.machineName=m?[m.fleet,m.brand,m.model].filter(Boolean).join(" "):"";
  const bad=n=>{const p=L.find(p=>p.kind==="person"&&p.name.toLowerCase()===String(n||"").trim().toLowerCase()),e=expired(p);return e.length?`${p.name} may not do this: ${e.map(t=>t.what+" expired "+nice(t.until)).join(", ")}.`:""};
  if(x.kind==="check"){
    x.machineName||=x.type;const it=items(x.type),miss=it.findIndex((_,i)=>!x.ans?.[i]);
    if(!x.fit)return"The operator must confirm they are fit for work.";const e=bad(x.by);if(e)return e;
    if(miss>=0)return`Answer every item. Missing: ${it[miss][0]}.`;
    const d=it.filter((_,i)=>x.ans[i]==="Defect");if(d.length&&!String(x.notes||"").trim())return"Describe the defect.";
    x.list=it.map(([t,c],i)=>({t,c,a:x.ans[i]}));x.result=d.some(i=>i[1])?"stop":d.length?"defect":"ok";x.at=now()}
  if(x.kind==="risk"){x.rows=x.rows.filter(r=>r.h||r.c);if(!x.rows.length){x.rows=[{}];return"Add at least one hazard."}
    for(const r of x.rows){if(!r.h||!r.c||!score(r)||!score({l:r.l2,s:r.s2}))return"Give each hazard a control and all four ratings.";if(score({l:r.l2,s:r.s2})>score(r))return"Risk after controls cannot be higher than before."}
    if(x.rows.some(r=>score({l:r.l2,s:r.s2})>=15))return"A very high risk remains. Do not start. Add stronger controls until it drops below 15."}
  if(x.kind==="permit"){if(!(x.to>x.from))return"The end time must be after the start time.";if(new Date(x.to)-new Date(x.from)>12*36e5)return"A permit covers one shift, 12 hours at most. Issue a new one for the next shift.";
    if(PERMITS[x.type].some((_,i)=>!x.ok?.[i]))return"Every control must be in place before the permit is issued.";
    if(x.issuer.trim().toLowerCase()===x.holder.trim().toLowerCase())return"One person cannot issue and accept the same permit.";if(!id){const e=bad(x.holder);if(e)return e}
    if(x.safe&&!String(x.closedBy||"").trim())return"Enter who closed the permit.";if(x.safe){x.status="Closed";x.closedAt=now()}}
  if(x.kind==="incident"&&x.status==="Closed"){if(!x.why||!x.fix)return"Enter the cause and the action before closing.";if(SERIOUS.includes(x.type)&&!(x.told&&x.sent))return"Enter when the Chief Inspector was told and when Form F.5 was sent before closing."}
  if(x.kind==="person")x.tickets=(x.tickets||[]).filter(t=>t.what);
  if(x.kind==="incident"&&(x.type==="Injury"||x.type==="Fatality")&&x.lost!=null&&x.lost!==""&&!(+x.lost>=0))return"Enter the days lost as a number.";
  return S2.check2(x)}
export function defects(x){return(x.list||[]).filter(i=>i.a==="Defect").map(i=>i.t)}
export function text(x){const R=(k,v)=>v?k+": "+v:"";if(S2.KINDS2[x.kind])return[(KINDS[x.kind]||"").toUpperCase(),title(x),sub(x),...S2.text2(x,nice)].filter(Boolean).join("\n");
  return[(KINDS[x.kind]||"").toUpperCase(),title(x),sub(x),...({
    check:()=>[R("Hours",x.hours),R("Result",{ok:"Passed",defect:"Passed with defects",stop:"DO NOT USE"}[x.result]),...defects(x).map(d=>"Defect: "+d),R("Notes",x.notes)],
    risk:()=>[R("Team",x.who),...x.rows.map((r,i)=>`${i+1}. ${r.h}. Before: ${score(r)} ${level(score(r))}. Controls: ${r.c}. After: ${score({l:r.l2,s:r.s2})} ${level(score({l:r.l2,s:r.s2}))}.${r.o?" Responsible: "+r.o:""}`)],
    permit:()=>[R("Work",x.work),R("From",nice(x.from)),...PERMITS[x.type].map((t,i)=>(x.ok?.[i]?"Yes: ":"No: ")+t),R("Issued by",x.issuer),R("Accepted by",x.holder),R("Closed by",x.closedBy&&x.closedBy+", "+nice(x.closedAt))],
    incident:()=>[R("Machine",x.machineName),R("What happened",x.what),R("People",x.who),R("First action",x.first),R("Cause",x.why),R("Prevention",x.fix),R("Responsible",x.owner),R("Due",nice(x.due)),R("Chief Inspector told",nice(x.told)),R("Form F.5 sent",nice(x.sent)),R("Status",x.status)],
    talk:()=>[...(CARDS.find(c=>c[0]===x.topic)?.[2]||[]).map(t=>"- "+t),R("Present",names(x.who).join(", ")),R("Notes",x.notes)],
    person:()=>(x.tickets||[]).map(t=>t.what+": "+(nice(t.until)||"no date"))})[x.kind]()].filter(Boolean).join("\n")}
