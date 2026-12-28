import assert from"node:assert/strict";import*as F from"../src/field.js";import{TOWNS}from"../src/field-data.js";
const S={field:[]},st=F.cfg(S);
assert.equal(F.rate(st,1),570);assert.equal(F.rate(st,0),245);
const reh=F.town(S,"Rehoboth"),t=F.trip(st,reh);assert.equal(t.km,87);assert.equal(t.day,true);
let q=F.quote(st,reh,{techs:1,days:1,grade:1,normH:8});
const by=Object.fromEntries(q.L.map(l=>[l.d.split(",")[0],l.a]));
assert.equal(by["Field service technician"],4560);assert.equal(by["Fuel"],r(174*12/100*29.46));assert.equal(by["Service vehicle"],783);assert.equal(by["Call-out fee"],750);assert.equal(q.nights,0);assert.equal(by["Day-trip meals"],150);
function r(n){return Math.round(n*100)/100}
assert.equal(q.vat,r(q.ex*0.15));
const kat=F.town(S,"Katima Mulilo");q=F.quote(st,kat,{techs:2,days:3,grade:1,normH:24,otH:4});assert.equal(q.stay,true);assert.equal(q.trips,1);assert.equal(q.nights,4);
assert.equal(q.L.find(l=>l.d.startsWith("Accommodation")).a,2*4*1400);assert.equal(q.L.find(l=>l.d==="Overtime").a,2*4*570*1.5);
q=F.quote(st,reh,{techs:1,days:3,grade:1,normH:24,stay:"Stay over"});assert.equal(q.nights,3);assert.equal(q.trips,1);
q=F.quote(st,reh,{techs:1,days:3,grade:1,normH:24});assert.equal(q.trips,3);assert.equal(q.km,522);
q=F.quote(st,F.town(S,"Windhoek"),{techs:1,days:1,grade:1,normH:2,parts:[{d:"Filter",q:2,c:100}],disc:10,vat:"No VAT"});assert.equal(q.L.find(l=>l.d==="Filter").a,240);assert.equal(q.vat,0);assert.equal(q.disc,r(q.sub*0.1));
S.field.push({id:"town-rehoboth",kind:"town",name:"Rehoboth",km:100,acc:900});assert.equal(F.town(S,"Rehoboth").km,100);assert.equal(F.towns(S).length,TOWNS.length);
assert.equal(F.check({kind:"call",customer:"X",town:"Rehoboth"},S),"Enter the hours on site.");assert.equal(F.check({kind:"call",customer:"X",town:"Rehoboth",normH:8,status:"Done"},S),"Write what was done before marking it done.");
assert(F.csv(S).includes("Katima Mulilo"));assert(F.text(S,{no:1,customer:"Acme",town:"Rehoboth",date:"2026-12-20",techs:1,days:1,grade:1,normH:8}).includes("TOTAL"));
console.log("field tests pass, "+TOWNS.length+" towns");
