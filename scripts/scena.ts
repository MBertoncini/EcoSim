import { World, DT, dist } from '../src/sim/world.ts';
import { VERT } from '../src/sim/species.ts';
const base = new World('vista', 1);
const strip = (w:any,l:number,folto:boolean) => { let m=[0,0],best=Infinity; for(let y=80;y<720;y+=12)for(let x=80;x<1120-l;x+=12){let c=0;for(let s=-10;s<=l+60;s+=5){const k=w.cell(x+s,y); if(w.isWater(x+s,y))c+=9; const cop=w.paura.cover(w,x+s,y); c+= (folto? 1-cop:cop)+w.steep(x+s,y)+Math.abs(w.rilievo.z(x+s,y)-w.rilievo.z(x,y))*.15;} if(c<best){best=c;m=[x,y]}} return m; };
export function scena(o:{preda:string,d:number,fame:number,fiato?:number,lupi?:number,folto?:boolean,seme?:number,verbo?:boolean,secondi?:number}){
  const w:any = new World('vista',1); for(let i=0;i<(o.seme??0)*7;i++) w.rng.next();
  Object.assign(w,{light:1,nebbia:0,rain:0}); if(!o.folto) w.paura.grass.fill(.1);
  const [x,y]=strip(w,o.d,!!o.folto);
  const L=[...Array(o.lupi??1)].map(()=>w.fauna.arrive('lupo',true)); const p=w.fauna.arrive(o.preda,false);
  w.animals=[...L,p]; w.plants=w.plants;
  Object.assign(p,{x:x+o.d,y,z:0,energy:.6,thirst:0,breath:1,age:VERT[o.preda as 'lepre'].adult+40,errand:null,home:0,state:'bruca l’erba',dir:Math.PI/2,ill:null});
  L.forEach((l:any,i:number)=>Object.assign(l,{x:x-i*3,y:y+i*9-(L.length-1)*4.5,z:0,energy:1-o.fame,thirst:0,breath:o.fiato??1,age:400,errand:null,home:L[0].home,dir:0,state:'esplora',ill:null,timer:0,target:0}));
  w.fauna.census(); w.corpses=[]; let last=''; const nomi=new Set<string>(); let t=0; let partita=0;
  for(t=0;t<(o.secondi??90)/DT;t++){ w.light=1; w.step(); if(p.dead)break; const l=L[0]; if(!partita&&p.state==='fugge') partita=dist(l.x-p.x,l.y-p.y);
    const c=l.cervello; if(c?.scelta) nomi.add(c.scelta.nome);
    if(o.verbo){ const s=`${l.state} | ${c?.scelta?.nome??'-'} || ${p.state} | ${p.cervello?.scelta?.nome??'-'}`; if(s!==last||t%10===0){last=s;console.log((t*DT).toFixed(1).padStart(5),'d',dist(l.x-p.x,l.y-p.y).toFixed(0).padStart(3),'fiati',l.breath.toFixed(2),p.breath.toFixed(2),'v',l.vel.toFixed(0),p.vel.toFixed(0),s,((process.env.CHI?p.cervello:c)?.idee??[]).slice(0,4).map((i:any)=>i.nome+' '+i.vale.toFixed(3)+'/'+i.riesce.toFixed(2)).join('; '))}} }
  return {morta:p.dead,t:+(t*DT).toFixed(1),partita:Math.round(partita),nomi:[...nomi],fine:L[0].state};
}
if(process.argv[2]==='una') console.log(scena(JSON.parse(process.argv[3])));
if(process.argv[2]==='tutte'){ const N=6;
 for(const c of [{preda:'lepre',d:30,fame:.6},{preda:'lepre',d:60,fame:.6},{preda:'lepre',d:60,fame:.6,folto:true},{preda:'lepre',d:60,fame:.6,fiato:.25},{preda:'lepre',d:60,fame:.15},{preda:'capriolo',d:60,fame:.6},{preda:'capriolo',d:60,fame:.6,lupi:3},{preda:'capriolo',d:60,fame:.6,folto:true,lupi:3},{preda:'cinghiale',d:40,fame:.6},{preda:'cinghiale',d:40,fame:.6,lupi:4}] as any[]){
  if(process.argv[3]&&!process.argv[3].split(',').includes(c.preda))continue; const R=[...Array(N)].map((_,i)=>scena({...c,seme:i})); console.log(JSON.stringify(c),'prese',R.filter(r=>r.morta).length+'/'+N,'tempi',R.map(r=>r.t).join(' '),'| parte a',R.map(r=>r.partita).join(' '),'|',[...new Set(R.flatMap(r=>r.nomi))].join(', '),'|',R.map(r=>r.fine).slice(0,3).join(' / ')); } }
