import assert from"node:assert/strict";import*as P from"../src/planner.js";
const t="2026-12-20";assert.equal(P.mon(t),"2026-12-14");assert.equal(P.mon("2026-12-14"),"2026-12-14");assert.equal(P.addD("2026-12-30",3),"2027-01-02");
const m={id:"m1",fleet:"EX01",hours:5240,lastService:5000,interval:250,hpd:10,levels:"250, 500, 1000, 2000"};
const S={machines:[m],plan:[{id:"settings",kind:"set",crew:[{trade:"Diesel mechanic",n:2,h:7}],days:5,tPM:90,tSched:85,tPlan:80},{id:"c1",kind:"comp",machineId:"m1",name:"Engine",fitH:0,life:5500,cost:900000},{id:"o1",kind:"oil",machineId:"m1",comp:"Hydraulic oil",date:"2026-12-10",result:"Caution"},{id:"o2",kind:"oil",machineId:"m1",comp:"Hydraulic oil",date:"2026-11-10",result:"Normal"}],
 jobs:[{id:"a",no:1,machineId:"m1",machineName:"EX01",status:"Closed",priority:"Machine down",opened:"2026-12-01",closed:"2026-12-02",downH:12},{id:"b",no:2,machineId:"m1",status:"Closed",wtype:"Preventive service",need:"2026-12-05",opened:"2026-12-01",closed:"2026-12-04",downH:8},{id:"c",no:3,machineId:"m1",status:"Open",estH:6,opened:"2026-12-01",need:"2026-12-15"},{id:"d",no:4,machineId:"m1",status:"Open",estH:20,pstat:"Ordered",opened:"2026-12-01"},{id:"e",no:5,status:"Open",opened:"2026-12-19"}],wk:0};
const k=P.kpis(S,t);assert.equal(k.planned,50);assert.equal(k.pm,100);assert.equal(k.cp.week,70);assert.equal(k.ah,26);assert.equal(k.rh,6);assert.equal(Math.round(k.weeks*100),37);assert.equal(k.noEst,1);
const f=P.fleet(S,t)[0];assert.equal(f.av,93.3);assert.equal(f.bd,1);assert.equal(f.mttr,12);assert.equal(f.mtbf,280);
const s=P.services(S,t)[0];assert.equal(s.next,5250);assert.equal(s.lvl,"250 h service");assert.equal(s.date,"2026-12-21");
m.hours=5490;m.lastService=5250;assert.equal(P.services(S,t)[0].lvl,"500 h service");
const c=P.comps(S,t)[0];assert.equal(c.p,99);assert.equal(c.date,"2026-12-21");
assert.equal(P.oil(S)[0].o.id,"o1");
const a=P.attention(S,t,x=>x.fleet).map(x=>x[1]);assert(a.some(x=>x.includes("was required by 15 Dec 2026")));assert(a.some(x=>x.includes("Engine at 99%")));assert(a.some(x=>x.includes("sample caution")));assert(a.some(x=>x.includes("no labour estimate")));
S.jobs[2].sched="2026-12-22";S.wk=1;const z=P.freezeDoc(S,t);assert.equal(z.id,"wk-2026-12-21");assert.deepEqual(z.doc.jobs,["c"]);
assert.equal(P.state(S.jobs[3]),"Waiting for parts");assert.equal(P.state(S.jobs[4]),"Needs estimate");assert.equal(P.wt({priority:"Machine down"}),"Breakdown");
assert.equal(P.check({kind:"comp",machineId:"m1",name:"Engine",life:0},S),"Enter the expected life in hours.");assert.match(P.check({kind:"set",crew:[{n:1,h:20}]},S),/too high/);
assert(P.report(S,t,x=>x.fleet,String).includes("MAINTENANCE REPORT"));assert(P.csv(S,t).includes("Waiting for parts"));
console.log("planner tests pass");
