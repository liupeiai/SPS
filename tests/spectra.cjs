// Run from the repository root with node tests/spectra.cjs (Node 18+).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const ctx={assert,console,fetch:async file=>{
 const bytes=fs.readFileSync(file);
 return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};
}};
async function test(){
 const near=(a,b,eps=2e-6)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify([a,b]));
 assert.equal(families.b.libs.length,3);
 assert.equal(libraries.BPASS.imfs.length,9);
 const seen=new Set();
 for(const [key,m] of Object.entries(Model)){
  const count=key.startsWith('p')?13:m.imf==='Top-heavy'?6:7;
  assert.equal(m.ids.length,count);
  assert.equal(m.imfs.length,key[0]==='p'?9:4);
  if(key[0]==='p'){
   assert.equal(m.source,'BPASS v2.2.1');
   assert.deepEqual(m.ids.map(id=>sets[id].z),Model.p.ids.map(id=>sets[id].z));
  }
  if(m.imf==='Top-heavy')assert.equal(m.single,1);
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
    const refs={ps_0:51.77396381,ps_3:51.37364637,ps_12:50.72583535,bt_2:51.12950007,bst_2:50.99603602,blt_2:50.98413329};
    if(sf==='s'&&id in refs)near(a[1],refs[id]);
    const imfs=imfExperiment(s);
    const variants=[imfs.front,...imfs.others];
    assert.equal(imfs.front.id,s.id);
    assert(variants.length<=4&&variants.length>=3);
    assert(variants.every(v=>metalOf(v)===grid.z&&modelOf(v).library===m.library&&modelOf(v).limit===m.limit));
    if(key[0]==='b'){
     assert.equal(variants.length,grid.z===.1?3:4);
     const lib=libraryExperiment(s);
     const triplet=[lib.front,...lib.others];
     assert.equal(new Set(triplet.map(v=>modelOf(v).library)).size,3);
     assert(triplet.every(v=>metalOf(v)===grid.z&&modelOf(v).imf===m.imf));
    }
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
 assert.equal(seen.size,198);
 assert.equal(Object.keys(sets).length,seen.size);
 assert.equal(sets[nearestZ('ps',.00001)].z,.00001);
 assert.equal(sets[nearestZ('bt',.1)].z,.05);
 for(const family of Object.values(libraries)){
  const obs=family.imfs.map(k=>{
   const id=nearestZ(k,.008),s={id,age:3,sf:'s',mass:6},result=synth(s);
   return [Model[k].imf,result.m[0].toFixed(5),result.m[1].toFixed(5),result.m[2].toFixed(5),result.flux[525]/result.flux[1100]];
  });
  console.table(obs);
  for(const j of [1,2,4])assert.equal(new Set(obs.map(a=>a[j])).size,family.imfs.length);
 }
 for(const key of libraries.MILES.imfs){
  const results=families.b.libs.map(lib=>{
   const id=nearestZ(keyForLibrary(Model[key],lib),.004);
   return synth({id,sf:'s',age:10,mass:6}).flux[1700]
  });
  assert.equal(new Set(results).size,3)
 }
 const group=['bt','bsc','bls','ps'].map(key=>{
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
   assert.equal(row[header.indexOf('spectral_library')],libraries[m.library].title);
   assert.equal(row[header.indexOf('IMF_alpha_single')],String(m.single??''));
  }
 }
 console.log('PASS',seen.size,'independent SSP grids × 2 SFHs × 9 ages');
}
const app=read('app.js'),learn=read('learn.js');
const parts=[learn.slice(learn.indexOf('function compareKeys('),learn.indexOf('let original=')),app.slice(app.indexOf('const MET='),app.indexOf('const initial=')),
 app.slice(app.indexOf('const nameOf='),app.indexOf('function info(')),
 app.slice(app.indexOf('function series('),app.indexOf('function spark(')),
 app.slice(app.indexOf('function exportCSV('),app.indexOf('const ro=new ResizeObserver'))];
vm.runInNewContext(read('data/grid.js')+'\n'+read('science.js')+'\n'+parts.join('\n')+'\n('+test+')()',ctx).catch(e=>{console.error(e);process.exitCode=1});
