import{closePrint}from"./more.js";
// Job card extras: checklists, Volvo hauler service kits, code lookup in the extra lists, printable job card.
import{GROUPS}from"./codes2.js";
import{KITS}from"./kits.js";
import*as PLN from"./plans.js";
export{PLN};
const num=v=>{const n=parseFloat(String(v??"").replace(/\s/g,"").replace(",","."));return isFinite(n)?n:0};

// Checklists written for Pitside, based on the inspection programmes in the documents folder.
export const CHECKS={
"Daily maintenance":PLN.DAILY,
"Weekly maintenance":PLN.WEEKLY,
"Repair":["Customer complaint confirmed with the operator","Fault codes read and saved, active and inactive","Machine parked level, attachments lowered, wheels chocked","Isolated and locked out with personal locks","Cause found and confirmed before ordering parts","Old parts kept for the customer or warranty","Repair done to the manual's torque and settings","Fluid levels topped up after the repair","Test run: no leaks, no codes, normal temperatures","Codes cleared and machine handed back to the operator"],
"Service":["Service hours and interval confirmed","Oil samples taken before draining","Engine oil and filters changed","Fuel filters changed and water separator drained","Air filters checked or changed","Hydraulic, transmission and axle levels checked","Greasing done on every point","Belts, hoses and leaks checked","Tyres, wheel nuts or undercarriage checked","Brakes, steering and lights tested","Service sticker and service record updated"],
"Arrival inspection":["Transport damage checked and reported to the carrier","Machine equipped as ordered","Operator's manual and documents supplied","All filler caps present and not damaged","Washed with fresh water within 2 days and greased again","Decals and paint checked","Visible components and safety equipment fitted and not damaged","Corrosion protection renewed, storage plan if longer than 3 months"],
"Delivery to customer":["Machine equipped as ordered, documents and tool kit supplied","Components, decals and paint checked","Emergency switch seal in place","Cab and compartments clean","Cylinder rods, tyres and rubber parts in good condition","Engine, hydraulic, axle, transmission and dropbox oil levels checked","Coolant level and freeze point checked","Tyre pressures set and wheel nuts torqued","Battery charged","All grease points lubricated, transport protection removed","Test run: engine, lights, alarms, brakes, steering, hydraulics","Operator shown daily checks and safe use"],
"Stored machine":["Machine clean and parked on firm ground","Corrosion protection on rods and bare metal","Batteries disconnected or on a charger","Fuel tank full to prevent condensation","Engine started and run to temperature every month","Hydraulic functions worked through every month","Tyres checked and pressures kept up","Covers and seals checked for animals and dust"],
"Hydraulic breaker":["Breaker and machine serial numbers noted","Service history checked","Machine readout of breaker hours and modes taken","Breaker flow and pressure settings checked","Hydraulic oil at working temperature and level correct","Nitrogen pressure checked in accumulator and back head","Housing, bushings and tool checked for wear and cracks","Hoses and couplings checked","Greasing checked"],
"Transmission failure report":["Photo of the transmission ID plate, serial number readable","Active and inactive codes recorded","Diagnostic tool work order saved","Operating data readout saved","Abnormal noise recorded on video, if present","Speed sensor checked and photographed","Drain plug checked for debris and photographed","Housing checked for cracks","Earlier transmission replacement recorded with hours","Hydraulic modification kit status checked"]};
export const CKV=["","OK","Fault","N/A"];
export function ckStat(x){const L=CHECKS[x.ck?.tpl]||[],r=x.ck?.r||{};return{n:L.length,done:L.filter((_,i)=>r[i]).length,faults:L.filter((_,i)=>r[i]==="Fault")}}

// Service kits
export const kitKeys=()=>Object.keys(KITS);
export function kitFor(model){const m=String(model||"").toUpperCase().replace(/\s+/g,"");return kitKeys().filter(k=>m&&m.includes(KITS[k].m.replace(/\s+/g,"")))}
export function kitHours(key){const k=KITS[key];if(!k)return[];const s=new Set();for(const[, ,f,e]of k.ops){if(f)s.add(f);if(e)for(let h=e;h<=12000;h+=e)s.add(h)}return[...s].sort((a,b)=>a-b).filter(h=>h<=12000)}
export function kitOps(key,h){const k=KITS[key];if(!k)return[];return k.ops.filter(([, ,f,e])=>f===h||(e&&h%e===0))}
export function kitParts(key,h){const m={};for(const o of kitOps(key,h))for(const[pn,n,q,u]of o[4]){const k=pn+"|"+n;(m[k]??={pn,n,q:0,u}).q+=q}return Object.values(m)}
export const kit=k=>KITS[k];

// Look up a typed code in the extra code lists
const norm=s=>String(s||"").toUpperCase().replace(/[\s,()]+/g," ").trim();
export function lookup(raw){const q=norm(raw);if(!q||q.length<3)return[];const out=[];
  const pc=q.match(/\b[PUBC][0-9A-F]{4}(?:[0-9A-F]{2}|-\d\d)?\b/),spn=q.match(/SPN\s*(\d+)/),fmi=q.match(/FMI\s*(\d+)/),mid=q.match(/MID\s*(\d+)\s*(PID|PPID|SID|PSID)\s*(\d+)/),ev=q.match(/\bE\d{3}\b/),fl=q.match(/\b[A-F]-\d{2}\b/),ko=q.match(/\b[A-Z]{2}[0-9A-Z]{4}\b/);
  for(const g of GROUPS)for(const[c,t]of g.r){const C=norm(c);let ok=false;
    if(pc&&C.split(" ")[0].startsWith(pc[0]))ok=true;
    else if(spn&&C.includes("SPN "+spn[1]+" ")&&(!fmi||C.includes("FMI "+fmi[1]+" ")||C.endsWith("FMI "+fmi[1])))ok=true;
    else if(mid&&C.startsWith(`MID ${mid[1]} ${mid[2]} ${mid[3]}`)&&C.length===`MID ${mid[1]} ${mid[2]} ${mid[3]}`.length)ok=true;
    else if(mid&&C.includes(`(MID ${mid[1]} ${mid[2]} ${mid[3]})`))ok=true;
    else if(ev&&C===ev[0]&&g.id==="c35")ok=true;else if(fl&&C===fl[0])ok=true;else if(ko&&!pc&&C===ko[0])ok=true;
    if(ok)out.push({g:g.t,c,t});if(out.length>=12)return out}
  return out}
export const groups=()=>GROUPS;

// Printable job card
export function printHTML(j,esc,money,co,nm){const P=j.parts||[],lab=num(j.labourH)*num(j.rate),pt=P.reduce((s,p)=>s+num(p.q)*num(p.c),0),L=CHECKS[j.ck?.tpl]||[],r=j.ck?.r||{};
  const row=(a,b)=>b?`<tr><th>${a}</th><td>${esc(b)}</td></tr>`:"";
  return`<div class="pc"><div class="ph"><div><h1>Job card ${j.no?"#"+esc(j.no):""}</h1><p>${esc(co||"")}</p></div><div><p>Opened ${esc(j.opened||"")}</p><p>Status: ${esc(j.status||"")}</p></div></div>
  <table class="pt">${row("Customer",j.customer)}${row("Site",j.site)}${row("Order number",j.orderNo)}${row("Contact",j.contact)}${row("Machine",j.machineName)}${row("Work type",j.wtype)}${row("Priority",j.priority)}${row("Scheduled",j.sched)}${row("Fault code",j.code)}${row("Reported fault",j.fault)}${row("What we found",j.found)}${row("What fixed it",j.fix)}</table>
  ${(j.tasks||[]).length?`<h2>Tasks</h2><table class="pt">${j.tasks.map(t=>`<tr><td style="width:2em">${t.done?"&#10003;":"&#9744;"}</td><td>${esc(t.t)}</td></tr>`).join("")}</table>`:""}
  ${L.length?`<h2>${esc(j.ck.tpl)} checklist</h2><table class="pt">${L.map((t,i)=>`<tr><td>${esc(t)}</td><td style="width:5em">${esc(r[i]||"")}</td></tr>`).join("")}</table>`:""}
  ${nm?`<h2>Parts</h2><table class="pt"><tr><th>Part</th><th>Qty</th></tr>${P.map(p=>`<tr><td>${esc(p.d)}</td><td>${esc(p.q)}</td></tr>`).join("")||`<tr><td colspan="2">None</td></tr>`}</table><table class="pt"><tr><th>Labour</th><td>${num(j.labourH)} h</td></tr>`:`<h2>Parts</h2><table class="pt"><tr><th>Part</th><th>Qty</th><th>Each</th><th>Total</th></tr>${P.map(p=>`<tr><td>${esc(p.d)}</td><td>${esc(p.q)}</td><td>${esc(money(num(p.c)))}</td><td>${esc(money(num(p.q)*num(p.c)))}</td></tr>`).join("")||`<tr><td colspan="4">None</td></tr>`}</table>
  <table class="pt"><tr><th>Labour</th><td>${num(j.labourH)} h at ${esc(money(num(j.rate)))} = ${esc(money(lab))}</td></tr><tr><th>Parts</th><td>${esc(money(pt))}</td></tr><tr><th>Total ex VAT</th><td><b>${esc(money(lab+pt))}</b></td></tr>`}<tr><th>Downtime</th><td>${num(j.downH)} h</td></tr><tr><th>Isolated by</th><td>${esc(j.isoBy||"")}</td></tr>${j.preBy?`<tr><th>Job safety check by</th><td>${esc(j.preBy)}</td></tr>`:""}</table>
  ${closePrint(j,esc)}${(j.clock||[]).length?`<h2>Time on the job</h2><table class="pt"><tr><th>Who</th><th>On</th><th>Off</th></tr>${j.clock.map(c=>`<tr><td>${esc(c.n)}</td><td>${esc(c.on.slice(0,16).replace("T"," "))}</td><td>${esc((c.off||"").slice(0,16).replace("T"," "))}</td></tr>`).join("")}</table>`:""}
  ${(j.photos||[]).length?`<h2>Photos</h2><div class="pphotos">${j.photos.map(p=>`<figure><img src="${p.d}" alt=""><figcaption>${esc(p.t)}</figcaption></figure>`).join("")}</div>`:""}
  ${j.sig?`<div class="sig"><div>Technician<br><br>______________________</div><div>Customer sign-off<br><img src="${j.sig}" alt="Signature" style="height:60px"><br>${esc(j.sigName||"")}</div><div>Date<br><br>${esc((j.sigAt||"").slice(0,10))}</div></div></div>`:`<div class="sig"><div>Technician<br><br>______________________</div><div>Customer sign-off<br><br>______________________</div><div>Date<br><br>______________</div></div></div>`}`}
