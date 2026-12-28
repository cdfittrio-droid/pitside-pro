import assert from"node:assert/strict";
import*as JX from"../src/jobx.js";import*as OR from"../src/orders.js";import*as AD from"../src/admin.js";
// code lookup
let r=JX.lookup("P0072");assert(r.some(x=>x.g.includes("Deutz EMR5")&&/Ambient air temperature sensor/i.test(x.t)),"deutz P0072");assert(r.some(x=>x.g.includes("PACCAR")),"paccar P0072");
r=JX.lookup("SPN 168 FMI 3");assert(r.some(x=>/Battery voltage/i.test(x.t)),"spn 168");
r=JX.lookup("MID 130 PID 37");assert(r.length&&/Air Pressure/i.test(r[0].t),"mid130");
assert(JX.lookup("E017").some(x=>/Coolant/i.test(x.t)));assert(JX.lookup("D-52").some(x=>/Battery/i.test(x.t)));assert(JX.lookup("AB00KE").length);
assert.equal(JX.lookup("xx").length,0);
// kits
const k=JX.kitFor("Volvo A40G")[0];assert(k&&k.startsWith("A40G"),k);const hs=JX.kitHours("A40G Stage V");assert(hs.includes(1000)&&hs.includes(2000)&&hs.includes(6000));
const p=JX.kitParts("A40G Stage V",1000);assert(p.find(x=>x.pn==="VOE17515206"));const oil=p.find(x=>x.pn==="1152ENG");assert.equal(oil.q,50);
const p2=JX.kitParts("A40G Stage V",2000);assert(p2.find(x=>x.pn==="1111TRA"&&x.q===43));assert(p2.find(x=>x.pn==="VOE17515206"),"2000 includes 1000 items");
assert(!JX.kitParts("A40G Stage V",1000).find(x=>x.pn==="1111TRA"),"trans oil not at 1000");
assert.equal(JX.kitOps("A40G Stage V",6000).some(o=>o[0]==="173-457"),true);
// checklist + print
const job={no:7,status:"Open",opened:"2026-12-22",customer:"Acme <b>",parts:[{d:"Filter",q:2,c:100}],labourH:2,rate:500,ck:{tpl:"Service",r:{0:"OK",1:"Fault"}},tasks:[{t:"Oil",done:true}]};
assert.equal(JX.ckStat(job).faults.length,1);const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));const html=JX.printHTML(job,esc,n=>"N$"+n,"Pitside");assert(html.includes("Acme &lt;b&gt;")&&html.includes("N$1200"));
// orders
const o=OR.fromJob({id:"j1",no:3,parts:[{d:"A",q:2,c:10},{d:"B",q:1,c:5}]},[{jobId:"j1",status:"Ordered",lines:[{d:"A"}]}]);assert.deepEqual(o.lines.map(l=>l.d),["B"]);
const x={supplier:"S",lines:[{d:"A",q:2,c:10,got:1},{d:""}],status:"Ordered"};assert.equal(OR.check(x),"");assert.equal(x.status,"Part received");assert.equal(x.lines.length,1);
x.lines[0].got=2;OR.check(x);assert.equal(x.status,"Received");assert.equal(OR.total(x),20);assert.equal(OR.check({lines:[{d:"A"}]}),"Enter the supplier.");
assert(OR.text({...x,no:5,date:"2026-12-22"},n=>"N$"+n).includes("PO0005"));
// admin rules
assert.equal(AD.payeYear(100000),0);assert.equal(AD.payeYear(150000),9000);assert.equal(AD.payeYear(350000),59000);assert.equal(AD.payeYear(2000000),429000+450000*.37);
assert.equal(AD.ssc(20000,"2026-12-01"),112.5);assert.equal(AD.ssc(20000,"2026-08-01"),99);assert.equal(AD.ssc(20000,"2027-04-01"),126);assert.equal(AD.ssc(300,"2026-12-01"),4.5);assert.equal(AD.ssc(8000,"2026-12-01"),72);
const A={recs:[{kind:"staff",id:"s1",name:"Jo",payType:"Monthly",rate:20000,wd:"5",start:"2024-01-15"},{kind:"time",staffId:"s1",date:"2026-12-05",otH:10},{kind:"leave",staffId:"s1",type:"Annual",from:"2026-02-01",to:"2026-02-05",days:5},{kind:"leave",staffId:"s1",type:"Sick",from:"2025-03-01",days:4}]};
const l=AD.payLine(A,A.recs[0],"2026-12");assert.equal(l.basic,20000);assert.equal(l.ot,Math.round(10*20000/(45*52/12)*1.5*100)/100);assert.equal(l.sscE,112.5);assert.equal(l.paye,Math.round(AD.payeYear(l.gross*12)/12*100)/100);assert(l.net<l.gross);
const b=AD.leaveBal(A,A.recs[0],"2026-12-22");assert.equal(b.annual,15);assert.equal(b.sick,26);assert.equal(b.comp,5);
assert.equal(AD.check({kind:"leave",staffId:"s1",type:"Sick",from:"2026-12-01",to:"2026-12-04"},A).slice(0,10),"Sick leave");
const M=AD.month({recs:[{kind:"inv",date:"2026-12-03",amount:1000,vatRate:"15%"},{kind:"exp",date:"2026-12-04",amount:115,vat:15,cat:"Rent"},{kind:"fuel",date:"2026-12-05",total:230,vat:30}]},"2026-12");assert.equal(M.inc,1000);assert.equal(M.outV,150);assert.equal(M.inV,45);assert.equal(M.vat,105);assert.equal(M.profit,1000-100-200);
// crypto round trip
const{key,lock}=await AD.makeLock("123456");const e=await AD.enc(key,{a:1});assert.deepEqual(await AD.dec(key,e),{a:1});assert(await AD.openLock("123456",lock));assert.equal(await AD.openLock("654321",lock),null);assert(!JSON.stringify(e).includes('"a"'));
console.log("extra tests pass");
import*as PLN from"../src/plans.js";import{TYPES}from"../src/data.js";
for(const t of TYPES){const p=PLN.planFor(t);assert(p.length>30,t);for(const[i,s,x]of p){assert(PLN.LEVELS.includes(i),t+i);assert(s&&x)}}
const d1=PLN.due("Excavator",1000);assert(d1.some(x=>x[0]===500&&/engine oil/i.test(x[2])));assert(d1.some(x=>x[0]===1000));assert(!d1.some(x=>x[0]===2000));
assert(PLN.due("Generator",250).every(x=>250%x[0]===0));assert(JX.CHECKS["Daily maintenance"].length>10);
console.log("plan tests pass");
import{decode}from"../src/logic.js";
{const d=decode("SE2304","Volvo Construction Equipment");assert.equal(d.format,"Volvo part label");assert.equal(d.name,"Sensor SE2304");assert(/not a fault code/.test(d.note));
 assert.equal(decode("MA 4401","Volvo").name,"Solenoid valve MA4401");assert.equal(decode("ZZ99X","").format,"Not in the code lists yet");console.log("label tests pass")}

// Parts price list
{const ok=assert;const PT=await import("../src/parts.js");
 const rows=[["Blumaq S.A. price list"],["Ref. Blumaq","Ref. Original","Description","Price ZAR","Make"],["VOE17515206 BQ","VOE17515206","Fuel filter","R 1 234,50","Volvo"],["1R-0750 BQ","1R0750","Fuel filter","890","Caterpillar"]];
 const hi=PT.headerRow(rows);ok(hi===1,"header row found");const m=PT.guess(rows[hi]);ok(m.ref===0&&m.oem===1&&m.d===2&&m.price===3&&m.brand===4,"columns guessed "+JSON.stringify(m));
 const L=PT.build(rows,hi,m,"Blumaq");ok(L.length===2&&L[0].price===1234.5&&L[0].k==="VOE17515206","rows built "+L[0].price);
 ok(PT.find(L,"voe 17515206")[0].ref.startsWith("VOE"),"find by OEM with spaces");ok(PT.find(L,"1R0750").length===1,"find by Cat number");ok(PT.find(L,"fuel filter").length===2,"find by words");
 L.push(PT.mk("Volvo agent",{ref:"VOE17515206",d:"Fuel filter",price:2100}));ok(PT.match(L,"VOE17515206 fuel filter")[0].sup==="Blumaq","cheapest first");}

// Business module
{const BZ=await import("../src/biz.js");const ok=assert;
 const q={lines:[{k:"Labour",d:"Labour",q:4,c:650},{k:"Part",d:"VOE1 filter",q:2,c:100}],vatRate:"15%"};ok.deepEqual(BZ.qTot(q),{ex:2800,v:420,inc:3220});
 ok.equal(BZ.qState({status:"Sent",valid:"2026-01-01"},"2026-02-01"),"Expired");
 const j=BZ.toJob({...q,customer:"Navachab",desc:"Replace pump",no:3},"qid",{status:"Open",rate:""});ok.equal(j.estH,4);ok.equal(j.rate,650);ok.equal(j.parts.length,1);ok.equal(j.quoteNo,3);
 const inv=BZ.invFromJob({id:"j1",no:7,customer:"Navachab",labourH:5,rate:600,parts:[{d:"Seal",q:2,c:50}]},{id:"c1",terms:14,vat:"123"},"2026-12-01",9);ok.equal(BZ.invTot(inv).ex,3100);ok.equal(inv.due,"2026-12-15");ok.equal(inv.no,9);
 inv.pays=[{date:"2026-12-10",amt:1000}];ok.equal(BZ.invBal(inv),r2(3565-1000));
 const ag=BZ.aging([{...inv,kind:"inv"}],"2027-01-20");ok.equal(ag[0].b[2],2565);
 ok.equal(BZ.invBal({amount:100,vatRate:"15%",paid:"2026-01-01"}),0);
 ok.equal(BZ.clockH({clock:[{n:"A",on:"2026-12-01T08:00:00Z",off:"2026-12-01T12:10:00Z"},{n:"B",on:"2026-12-01T08:00:00Z",off:"2026-12-01T09:00:00Z"}]}),5.25);
 const cd=BZ.clockDays({jobs:[{no:1,clock:[{n:"A",on:"2026-12-01T08:00:00Z",off:"2026-12-01T12:00:00Z"},{n:"A",on:"2026-12-01T13:00:00Z",off:"2026-12-01T15:00:00Z"}]}]},"2026-12");ok.equal(cd.length,1);ok.equal(cd[0].h,6);
 ok.equal(BZ.hpdFrom([{date:"2026-12-01",h:1000},{date:"2026-12-11",h:1120}]),12);
 const S={stock:[{id:"s",pn:"VOE-21707134",d:"Oil filter",qty:1,min:2,cost:500,sup:"Blumaq"}],orders:[]};ok.equal(BZ.sFind(S,"VOE21707134 oil filter").id,"s");ok.equal(BZ.lowOrders(S,"2026-12-01")[0].lines[0].q,3);
 ok.deepEqual(BZ.tabsFor("Technician",["diagnose","customers","jobs","admin"]),["diagnose","jobs"]);ok.equal(BZ.tabsFor("Manager",["jobs","admin"]).length,1);
 ok(BZ.vBad({r:{2:"Fault"}}));ok(!BZ.vBad({r:{5:"Fault"}}));
 ok.equal(BZ.preDone({pre:Object.fromEntries(BZ.PRE.map((_,i)=>[i,true])),preBy:"X"}),"X");}
function r2(n){return Math.round(n*100)/100}
