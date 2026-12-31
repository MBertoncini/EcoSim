import { World, DT, YEAR } from '../src/sim/world.ts';
const [,, code, anni='2', ed='1'] = process.argv; const w = new World(code, Number(ed) as never);
const s:any={}; const vivi=new Map<number,any>(); let fame=0,altri=0; const righe:string[]=[];
for(let y=0;y<Number(anni);y++){ let e=0,n=0; const pop:any={}; let c=0;
 for(let i=0;i<YEAR/DT;i++){ w.step(); if(i%20===0){ c++; const ora=new Set<number>(); for(const a of w.animals){ if(['lupo','lepre','capriolo','volpe','cinghiale'].includes(a.kind)) pop[a.kind]=(pop[a.kind]??0)+1; if(a.kind==='lupo'){ora.add(a.id); vivi.set(a.id,{e:a.energy,age:a.age/a.maxAge}); e+=a.energy;n++;} } for(const [id,v] of vivi) if(!ora.has(id)){ vivi.delete(id); if(v.e<.08&&v.age<.95)fame++; else altri++; } } }
 righe.push(`a${y+1} `+Object.entries(pop).map(([k,v]:any)=>k+' '+(v/c).toFixed(1)).join(' ')+` energia ${(e/n).toFixed(2)}`); }
console.log(process.cwd().split(/[\\/]/).pop(), code, righe.join(' | '), 'lupi morti di fame', fame, 'altro', altri);
