import{FMI,FMIDO,SPN,VMID,VCODE,KCODE,CAT,CATE,CUM,HIT,HYU,G}from"./data.js";
// Pure functions: fault code decoder, symptom match, manual search, job totals.
function decode(raw,brand=""){
  const s=String(raw||"").toUpperCase().replace(/[:;,#]/g," ").replace(/\s+/g," ").trim();
  if(!s)return null;
  const fmiOf=n=>n==null?null:{n,text:FMI[n]?FMI[n][0]:"Reserved or not listed",act:FMI[n]?FMIDO[FMI[n][1]]:FMIDO.other};
  const k=s.replace(/\s*@\s*/,"@").replace(/^\[|\]$/g,"");
  if(KCODE[k]||/^B@[A-Z0-9]{4}$|^C[AB]\d{3,4}$/.test(k)||/komatsu/i.test(brand)&&/^[A-Z0-9]{4}[A-Z][A-Z0-9]$/.test(k)){const h=KCODE[k];
    return{format:"Komatsu failure code",code:k,unit:"",name:h?h[0]:"Not in the built-in list",guide:h?h[1]:"",known:!!h,fmi:null,note:h?(h[2]?"From the "+h[2]+" list. ":"")+"Codes can differ between models. Confirm in the shop manual for your serial number.":"Open this code in the Komatsu shop manual for your serial number, or add the manual so Pitside can search it."}}
  if(/komatsu/i.test(brand)&&/^E\d\w{1,2}$/.test(k))return{format:"Komatsu action or user code",code:k,unit:"",name:"Find the failure code behind "+k,guide:"",known:false,fmi:null,note:"On many Komatsu monitors an E code shows how urgent the fault is, and on some older excavators it names a system. Open the abnormality record in service mode and enter the longer code from there."};
  const mk=(format,code,h,f,miss,note)=>({format,code:code+(f!=null?" FMI "+ +f:""),unit:"",name:h?h[0]:miss,guide:h?h[1]:"",known:!!h,fmi:fmiOf(f==null?null:+f),note});
  let q;
  if(q=s.match(/^HCE ?SPN ?(\d+)(?:.*?FMI ?(\d+)|[ -](\d{1,2})$)?/)||/hyundai/i.test(brand)&&s.match(/^(1\d\d|301)[ -](?:FMI ?)?(\d{1,2})$/))return mk("Hyundai HCESPN","HCESPN "+ +q[1],HYU[+q[1]],q[2]??q[3],"Not in the built-in list","From -9 series excavator lists. Loaders and other series use some numbers differently. Confirm in the Hyundai manual.");
  if(q=s.match(/^(11[0-4]\d\d)[ -](\d{1,2})$/))return mk("Hitachi machine controller code",q[1]+"-"+q[2],HIT[q[1]],q[2],"Not in the built-in list","From ZX-3 series lists. Confirm in the Hitachi manual for your serial number.");
  if(CATE[s]&&!/komatsu|doosan|develon|hyundai|hitachi/i.test(brand)&&(/cat/i.test(brand)||!brand))return mk("Caterpillar event code",s,CATE[s],null,"","An event means the engine saw a real condition. Confirm it with a gauge before you change a sensor.");
  if(q=s.match(/(?:^|MID ?\d+ ?)CID ?(\d+)(?:.*?FMI ?(\d+)|[ -](\d{1,2})$)?/)||/cat/i.test(brand)&&s.match(/^(\d{1,4})[ -](\d{1,2})$/)){const h=CAT[+q[1]];return mk("Caterpillar CID-FMI","CID "+ +q[1],h,q[2]??q[3],"Component number "+ +q[1]+" needs the Cat manual","The same CID can mean something else on another controller, so check which module (MID) reported it. A CID is not the same as a J1939 SPN. If your display says SPN, type SPN in front of the number.")}
  if((q=s.match(/^(?:CUMMINS|FC|FAULT CODE) ?(\d{3,4})$/)||/cummins/i.test(brand)&&s.match(/^(\d{3,4})$/)))return mk("Cummins fault code","Cummins "+q[1],CUM[+q[1]],null,"Not in the built-in list","Meanings can differ between Cummins engine families. Confirm in QuickServe Online with the engine serial number.");
  if(/doosan|develon/i.test(brand)&&(q=s.match(/^([VE])(\d{3})(?:[ -](\d{1,2}))?$/)))return mk("Develon (Doosan) code",q[1]+q[2],null,q[3],(q[1]==="V"?"Machine":"Engine")+" code "+q[2]+" needs the shop manual","V codes come from the machine and E codes from the engine. The same E number means different things on different Doosan engines, so Pitside does not guess.");
  let m=s.match(/(?:MID ?(\d+) ?)?\b(PPID|PSID|PID|SID) ?(\d+)(?:.*?FMI ?(\d+))?/);
  if(m){const key=m[2]+" "+ +m[3],mid=m[1]?+m[1]:null;
    const hit=(mid!=null&&VCODE[mid+" "+key])||VCODE[key];
    return{format:"J1587 / Volvo style",code:(mid!=null?"MID "+mid+" ":"")+key+(m[4]?" FMI "+ +m[4]:""),unit:mid!=null?(VMID[mid]||"Control unit "+mid+" (not in the library)"):"Control unit not given. Add the MID for a firm answer.",name:hit?hit[0]:"Not in the built-in list",guide:hit?hit[1]:"",known:!!hit,fmi:fmiOf(m[4]==null?null:+m[4]),note:/^P/.test(m[2])&&m[2]!=="PID"?"PPID and PSID numbers are specific to Volvo and change between models. "+(hit?.[2]?"This one comes from information for the "+hit[2]:"The built-in ones come from a published EC330B and EC360B list")+". Confirm in the manual for your serial number.":""}}
  m=s.match(/SPN ?(\d+)(?:.*?FMI ?(\d+)|[ \-\/.](\d{1,2})\b)?/);
  let spn,f;
  if(m){spn=+m[1];f=m[2]??m[3]}
  else if(m=s.match(/^(\d{1,6}) ?[-\/. ] ?(\d{1,2})$/)){
    if(/volvo/i.test(brand))return{format:"Incomplete Volvo code",code:s,unit:"",name:"Add the MID and PID, PPID or SID from the display",guide:"",known:false,fmi:fmiOf(+m[2]),note:"Example: MID 128 PID 100 FMI 1. If your display says SPN, type SPN in front of the number."};
    spn=+m[1];f=m[2]}
  if(spn!=null){const h=SPN[spn];return{format:"J1939 SPN/FMI",code:"SPN "+spn+(f!=null?" FMI "+ +f:""),unit:"",name:h?h[0]:"Not in the built-in list",guide:h?h[1]:"",known:!!h,fmi:fmiOf(f==null?null:+f),note:h?"":"SPNs above 516096 are set by the manufacturer. Look this one up in the manual."}}
  if(m=s.match(/^([PCBU][0-9][0-9A-F]{3})(?:[- ]?([0-9A-F]{2}))?$/))return{format:"OBD style code",code:m[1]+(m[2]?"-"+m[2]:""),unit:"",name:({P:"Engine or drivetrain",C:"Chassis: brakes, steering or suspension",B:"Body or cab",U:"Data link between control units"})[m[1][0]]+" fault",guide:m[1][0]==="U"?"can":"",known:m[1][0]==="U",fmi:null,note:"Newer Volvo machines and trucks use this style. The letter gives the area only. Open the full code in Tech Tool or PROSIS for its meaning."};
  if(m=s.match(/^(SE|SW|MA|MO|RE|FU|PWM|M)\s?-?(\d{3,4})$/)){const k={SE:"Sensor",SW:"Switch",MA:"Solenoid valve",MO:"Electric motor",M:"Electric motor",RE:"Relay",FU:"Fuse",PWM:"Proportional valve"}[m[1]];
    return{format:"Volvo part label",code:m[1]+m[2],unit:"",name:k+" "+m[1]+m[2],guide:"",known:false,fmi:null,part:true,note:`${m[1]}${m[2]} is the label of a ${k.toLowerCase()} on Volvo wiring diagrams, not a fault code. The fault code shows next to it on the display or in Tech Tool, for example MID 187 PPID 1156 FMI 0 or an ECU code. Type that code here. To find which ${k.toLowerCase()} ${m[1]}${m[2]} is, look it up in the machine's wiring diagram or in Tech Tool, then check its plug, wiring, supply and earth before you replace it.`}}
  return{format:"Not in the code lists yet",code:s,unit:"",name:"No match in Pitside's code lists",guide:"",known:false,fmi:null,note:"Check the letters and numbers, and type the whole code as the display shows it, with MID and FMI or SPN and FMI where shown. If it still does not match, add this machine's manual under Manuals and Pitside will search it for this code."};
}
const words=t=>(String(t||"").toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>w.length>2&&!["the","and","for","with","when","not","has","are","but","machine","that","this","from","after"].includes(w));
const stem=w=>w.replace(/(ing|ed|es|s)$/,"");
function match(text,guideId,type){
  const q=words(text).map(stem);
  return G.map(g=>{const kw=new Set(words(g.kw).map(stem)),ti=new Set(words(g.title).map(stem));
    let n=g.id===guideId?100:0;for(const w of new Set(q)){if(kw.has(w))n+=2;if(ti.has(w))n+=2}
    if(n&&type==="Generator"&&g.sys==="Generator")n+=3;if(type&&type!=="Generator"&&type!=="Other machine"&&g.sys==="Generator")n=0;
    if(/truck|roller|wheel loader|backhoe|underground|grader|generator|telehandler|forklift/i.test(type||"")&&g.id==="track")n=0;
    return{g,n}}).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).filter((x,i,a)=>i===0||x.n>=(a[0].n>=100?6:a[0].n*.6)).slice(0,3).map(x=>x.g)}
function searchPages(parts,query,limit=8){
  const qs=[...new Set((String(query).toLowerCase().match(/[a-z0-9][a-z0-9\-.]*/g)||[]).filter(w=>w.length>1&&!["the","and","for","with","not","is","to","of","in","on","it","when"].includes(w)))];
  if(!qs.length)return[];const out=[];
  for(const p of parts)for(const pg of p.pages||[]){const low=String(pg.t).toLowerCase();let s=0,hit=0,at=-1;
    for(const w of qs){const i=low.indexOf(w);if(i<0)continue;hit++;let c=low.split(w).length-1;s+=(/\d/.test(w)?6:2)+Math.min(c,5)*.5;if(at<0||/\d/.test(w))at=i}
    if(hit)out.push({manualId:p.manualId,p:pg.p,t:pg.t,s:s*(hit/qs.length+.3),at})}
  out.sort((a,b)=>b.s-a.s);return out.filter(x=>x.s>=out[0].s*.35).slice(0,limit)}
function chunk(pages,max=60000){const out=[];let cur=[],n=0;
  for(const pg of pages){const t=String(pg.t).slice(0,max);if(n+t.length>max&&cur.length){out.push(cur);cur=[];n=0}cur.push({p:pg.p,t});n+=t.length}
  if(cur.length)out.push(cur);return out}
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const jobTotal=j=>num(j.labourH)*num(j.rate)+(j.parts||[]).reduce((a,p)=>a+num(p.q)*num(p.c),0);
const due=m=>num(m.interval)?num(m.lastService)+num(m.interval)-num(m.hours):null;
// Finds every code in a pasted or uploaded diagnostic report.
function parseReport(text,brand=""){
  const t=String(text||"").toUpperCase().replace(/[ \t]+/g," "),hits=[],seen=new Set();
  const add=(at,code)=>{if(seen.has(code)||/^P?[PS]ID/.test(code)&&[...seen].some(c=>c.endsWith(" "+code)))return;seen.add(code);const near=t.slice(at,t.indexOf("\n",at)<0?at+200:t.indexOf("\n",at));
    hits.push({at,...decode(code,brand),status:/INACTIVE|STORED|HISTORIC|PASSIVE/.test(near)?"Stored":/\bACTIVE\b/.test(near)?"Active":""})};
  let mid=null,m;
  const re=/MID[ :=]*(\d+)|\b(PPID|PSID|PID|SID)[ :=]*(\d+)(?:[^A-Z0-9\n]{0,6}FMI[ :=]*(\d+))?|\bSPN[ :=]*(\d+)(?:[^A-Z0-9\n]{0,6}FMI[ :=]*(\d+))?|\b([PCBU][0-9][0-9A-F]{3})(?:[- ]?([0-9][0-9A-F]))?\b|\b(B ?@ ?[A-Z0-9]{4}|C[AB]\d{3,4}|AA10NX|AB00KE|D[A-Z0-9]{3}[KM][A-Z]|989[LMN]00|15[GHJKL]0MW)\b|\b(HCE ?SPN[ :=]*\d+(?:[^A-Z0-9\n]{0,6}FMI[ :=]*\d+)?|CID[ :=]*\d+(?:[^A-Z0-9\n]{0,6}FMI[ :=]*\d+)?|11[0-4]\d\d-\d{1,2})\b|\n\s*\n/g;
  while(m=re.exec(t)){
    if(m[1])mid=+m[1];
    else if(m[2])add(m.index,(mid!=null?"MID "+mid+" ":"")+m[2]+" "+ +m[3]+(m[4]?" FMI "+ +m[4]:""));
    else if(m[5])add(m.index,"SPN "+ +m[5]+(m[6]?" FMI "+ +m[6]:""));
    else if(m[7])add(m.index,m[7]+(m[8]?"-"+m[8]:""));
    else if(m[9])add(m.index,m[9].replace(/ /g,""));
    else if(m[10]){const c=m[10].replace(/[:=,;]/g," ").replace(/ +/g," "),d=decode(c,brand);if(d.known||/^(CID|HCE)/.test(c))add(m.index,c)}
    else mid=null}
  const base=hits.filter(h=>h.guide==="charge"||h.guide==="can").length;
  const rank=h=>(h.guide==="charge"?0:h.guide==="can"?1:2)+(h.status==="Stored"?3:0);
  return{codes:hits.sort((a,b)=>rank(a)-rank(b)||a.at-b.at),power:hits.length>2&&base>0}}
export{decode,match,searchPages,chunk,jobTotal,due,num,parseReport};
