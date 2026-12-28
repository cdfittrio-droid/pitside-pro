import assert from"node:assert/strict";import{MODELS,MAKERS,MAKER,find,size}from"../src/models.js";import{TYPES}from"../src/data.js";
const seen=new Set(),dup=[];for(const x of MODELS){assert(TYPES.includes(x.t),x.t);assert(x.m&&!/[:_]/.test(x.m),x.m);const k=x.b+x.t+x.m;if(seen.has(k))dup.push(k);seen.add(k);assert(x.s===null||x.s>0,x.m)}
assert.deepEqual(dup,[]);for(const b of Object.keys(MAKER))assert(MAKERS.includes(b),b);
assert.equal(find("cat 320").list[0].m,"320");assert.equal(find("ec210").list[0].b,"Volvo Construction Equipment");assert.equal(find("pc2008").list[0].m,"PC200-8");assert.equal(find("pc200-8").list[0].m,"PC200-8");assert(find("volvo haul truck").list.every(x=>x.b.startsWith("Volvo")));assert(find("pit viper").total>5);
console.log(MODELS.length+" models, "+MAKERS.length+" makers, model tests pass");
