// Run from the repository root with node tests/spectra.cjs (Node 18+).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const ctx={assert,console,fetch:async file=>{
 const bytes=fs.readFileSync(file);
 return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};
}};
async function test(){
 const near=(a,b,eps=2e-6)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify([a,b]));
 assert.equal(families.b.imfs.length,3);
 assert.equal(families.p.imfs.length,9);
 const seen=new Set();
 for(const [key,m] of Object.entries(Model)){
  const count=key==='ps'?12:key.startsWith('p')?13:7;
  assert.equal(m.ids.length,count);
  let prev=0;
  for(const id of m.ids){
   const grid=sets[id];
   assert(!seen.has(id));seen.add(id);
   assert.equal(modelOf({id}).key,key);
   assert(grid.z>prev);prev=grid.z;
   assert.equal(nearestZ(key,grid.z),id);
   const arr=await getGrid(id);
   assert.equal(arr.length,grid.ages.length*COLS);
   assert(arr.every(x=>Number.isFinite(x)&&x>=0),id);
   for(const sf of ['s','c']){
    const s={id,sf,age:10,mass:6};
    const a=synth(s).m,b=synth({...s,mass:7}).m;
    near(b[0],a[0]-2.5);near(b[1],a[1]+1);near(b[2],a[2]);near(b[3],a[3]);
    if(id==='b2'&&sf==='s'){near(a[0],-14.67970735);near(a[1],50.92327319)}
    if(id==='p0'&&sf==='s')near(a[1],51.48515319);
    if(id==='ps_2'&&sf==='s')near(a[1],51.37852188);
    for(const v of [1,1.001,2,5.1,10,100,1000,7812.25,13800]){
     const w=weights(grid.ages,v,sf==='c');
     near(w.reduce((a,b)=>a+b,0),1);assert(Math.min(...w)>-1e-12);
     const f=synth(s,v);
     assert(f.q>=f.he&&f.he>=f.he2,id);
     assert(f.m.slice(0,4).every(Number.isFinite),[id,v,f.m]);
     assert(f.flux.every(x=>x>=0&&Number.isFinite(x)),id)
    }
   }
  }
 }
 assert.equal(seen.size,137);
 assert.equal(Object.keys(sets).length,seen.size);
 assert.equal(sets[nearestZ('ps',.00001)].z,.0001);
 for(const family of Object.values(families)){
  const obs=family.imfs.map(k=>{
   const id=nearestZ(k,.008),s={id,age:3,sf:'s',mass:6},result=synth(s);
   return [Model[k].imf,result.m[0].toFixed(5),result.m[1].toFixed(5),result.m[2].toFixed(5),result.flux[525]/result.flux[1100]];
  });
  console.table(obs);
  for(const j of [1,2,4])assert.equal(new Set(obs.map(a=>a[j])).size,family.imfs.length);
 }
 const group=['bc','p135_100','p100_300','ps'].map(key=>{
  const s={id:nearestZ(key,.008),age:5,mass:6,sf:'s'};
  return {...s,...synth(s),track:track(s)};
 });
 for(const type of ['spec','info','track']){
  const [header,...rows]=exportCSV(type,group,8).trim().split('\r\n').map(line=>line.split(','));
  assert.equal(new Set(rows.map(row=>row[2])).size,group.length);
  if(type==='spec'){
   assert.equal(rows.length,4*N);
   near(Number(rows[0][header.indexOf('lambda_obs_A')]),9*W[0]);
  }
  if(type==='info')assert.equal(rows.length,4);
  for(const row of rows){
   const m=modelOf(group[Number(row[0])]);
   assert.equal(row.length,header.length);
   assert.equal(row[2],m.imf);
   assert.equal(row[8],m.source);
   assert.equal(row[10],String(m.limit));
   assert.equal(row[11],String(m.slope??''));
  }
 }
 console.log('PASS',seen.size,'independent SSP grids × 2 SFHs × 9 ages');
}
const app=read('app.js');
const parts=[app.slice(app.indexOf('const MET='),app.indexOf('const initial=')),
 app.slice(app.indexOf('const nameOf='),app.indexOf('function info(')),
 app.slice(app.indexOf('function series('),app.indexOf('function spark(')),
 app.slice(app.indexOf('function exportCSV('),app.indexOf('const ro=new ResizeObserver'))];
vm.runInNewContext(read('data/grid.js')+'\n'+read('science.js')+'\n'+parts.join('\n')+'\n('+test+')()',ctx).catch(e=>{console.error(e);process.exitCode=1});
