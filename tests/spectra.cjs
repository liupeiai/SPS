// Run from the repository root with node tests/spectra.cjs (Node 18+).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const ctx={assert,console,fetch:async file=>{
 const bytes=fs.readFileSync(file.split('?')[0]);
 return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};
}};
async function test(){
 const near=(a,b,eps=2e-6)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify([a,b]));
 assert.equal(families.b.libs.length,3);
 assert.equal(libraries.BPASS.imfs.length,9);
 const seen=new Set();
 for(const [key,m] of Object.entries(Model)){
  const count=key[0]!=='b'?13:m.imf==='Top-heavy'?6:7;
  assert.equal(m.ids.length,count);
  assert.equal(m.imfs.length,key[0]!=='b'?9:4);
  if(key[0]!=='b'){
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
    // BPASS rates use 1 A samples through 912 A inclusive. In particular,
    // compare both evolution prescriptions at Z=0.008, 10 Myr and 10^6 Msun.
    if(id==='p0'&&sf==='s')near(a[1],51.48849978);
    const refs={p1:51.15110986,ss_7:50.28821676,s_7:50.41182076,ps_0:51.77559442,ps_3:51.37698623,ps_12:50.72679528,bt_2:51.12950007,bst_2:50.99603602,blt_2:50.98413329};
    if(sf==='s'&&id in refs)near(a[1],refs[id]);
    const first=m.library==='BPASS'?1:m.library==='MILES'?5.6:91;
    const last=m.library==='BPASS'?100000:360000000;
    const wide=synth(s);
    assert.equal(wide.wave[0],first);
    assert.equal(wide.wave.at(-1),last);
    assert.equal(wide.wave.length,wide.flux.length);
    assert(wide.wave.every((x,i)=>!i||x>wide.wave[i-1]));
    const core=synth(s,s.age,false);
    assert.equal(wide.flux[wide.wave.indexOf(W[500])],core.flux[500]);
    const imfs=imfExperiment(s);
    const variants=[imfs.front,...imfs.others];
    assert.equal(imfs.front.id,s.id);
    assert(variants.length<=4&&variants.length>=3);
    assert(variants.every(v=>modelOf(v).evolution===m.evolution&&metalOf(v)===grid.z&&modelOf(v).library===m.library&&modelOf(v).limit===m.limit));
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
 assert.equal(seen.size,315);
 let pairs=0;
 for(const key of libraries.BPASS.imfs){
  for(const id of Model[key].ids){
   const binary={id,sf:'c',mass:7.2,age:23.4},sin=pairedBPASS(binary);
   assert.deepEqual(pairedBPASS(sin),binary);
   assert.equal(modelOf(sin).imf,modelOf(binary).imf);
   assert.equal(modelOf(sin).evolution,'single');
   assert.equal(metalOf(sin),metalOf(binary));
   const singleSpec=synth(sin),binSpec=synth(binary);
   const a={...binary,...binSpec},b={...sin,...singleSpec};
   const {wave,values}=ratioSpectrum([a,b]);
   assert.deepEqual(values,ratioSpectrum([b,a]).values);
   assert.equal(values.length,binSpec.flux.length);
   values.forEach((r,i)=>assert.equal(r,b.flux[i]>0?a.flux[i]/b.flux[i]:null));
   for(const change of [{age:27},{sf:'s'},{mass:6},{id:'b2'},{id:a.id},
      {id:Model[modelOf(b).key].ids[(modelOf(b).ids.indexOf(b.id)+1)%13]},
      {id:nearestZ(key==='ps'?'s':'ss',metalOf(b))},{wave:wave.map((v,i)=>i?v:v+.1)}]){
    assert.equal(ratioSpectrum([a,{...b,...change}]),null);
   }
   for(const [min,max] of [[1,100000],[912,3800],[3800,7600]]){
    const axis=ratioAxis({wave,values},min,max,'auto',122);
    assert(axis.valid&&axis.fraction(1)>=0&&axis.fraction(1)<=1);
    values.forEach((r,i)=>{
     if(wave[i]>=min&&wave[i]<=max&&r!==null)assert(axis.fraction(r)>=0&&axis.fraction(r)<=1)
    });
   }
   assert.notEqual(binSpec.q,singleSpec.q);
   assert.notEqual(binSpec.flux[1330],singleSpec.flux[1330]);
   assert.deepEqual(binSpec.wave,singleSpec.wave);
   const ex=pairExperiment(sin,'p');
   assert.deepEqual(ex.front,sin);
   assert.deepEqual(ex.other,binary);
   assert.deepEqual(bandLimits([singleSpec,binSpec],'all'),[1,100000]);
   pairs++;
  }
 }
 const example={id:'p1',sf:'s',mass:6,age:10};
 near(synth(example).q/synth(pairedBPASS(example)).q,5.48642055);
 const duo=[example,pairedBPASS(example)].map(o=>({...o,...synth(o)}));
 const ratio=ratioSpectrum(duo);
 // The selected unit changes only the displayed numbers. Preserve the shortest UV ticks.
 for(const [key,expected] of [['A','1500 Å'],['nm','150 nm'],['um','0.15 μm']]){
  const unit=waveUnits[key];
  assert.equal(displayWave(1500,unit),expected);
  for(const wavelength of [1,5.6,91,228,912,1215.67,1500,3800,6562.8,7600,1e5,3.6e8]){
   assert.equal(toAngstrom(fromAngstrom(wavelength,unit),unit),wavelength);
  }
  for(const factor of [1,7.5,21]){
   const ticks=xTicks(factor,1e5*factor,10,true);
   const labels=ticks.map(x=>waveTick(x,unit));
   assert(labels.every(t=>Number(t)>0));
   assert.equal(new Set(labels).size,ticks.length);
   labels.forEach((t,i)=>near(toAngstrom(Number(t),unit),ticks[i]));
  }
 }
 assert.equal(waveInterval(1,1e5,waveUnits.um),'0.0001 – 10 μm');
 assert.equal(waveInterval(3800,7600,waveUnits.nm),'380 – 760 nm');
 assert.equal(displayWave(1500*(1+8),waveUnits.um),'1.35 μm');
 console.log('PASS Å, nm and μm input conversion, redshifted labels and short-wave precision');
 // The wavelength transform used for the curves must be invertible for hover and drag.
 for(const [a,b] of [[1,1e5],[5.6,3.6e8],[3800,7600],[4000,4100],[912,3800]]){
  for(const mode of ['linear','log','auto']){
   const {xx,inv,logx}=horizontalAxis(a,b,46,824,mode);
   assert.equal(logx,mode==='log'||(mode==='auto'&&b/a>3.5));
   near(xx(a),46);near(xx(b),824);
   near(inv(435),logx?Math.sqrt(a*b):(a+b)/2);
   for(const px of [46,47,321,435,720,824])near(xx(inv(px)),px);
   for(const factor of [1,7.5,21]){
    const ticks=xTicks(a*factor,b*factor,8,logx);
    assert(ticks.length>=2);
    assert(ticks.every((t,i)=>t>=a*factor&&t<=b*factor&&(!i||t>ticks[i-1])));
   }
  }
 }
 assert(!horizontalAxis(100,350,0,100).logx);
 assert(horizontalAxis(100,351,0,100).logx);
 console.log('PASS automatic, linear and log wavelength axes, zoom coordinates and redshifted ticks');
 // The upper plot accepts tick labels in log mode and full CGS values in linear mode.
 for(const limits of [[42,39],[39,39],[NaN,1],[0,Infinity],[1,1+Number.EPSILON]]){
  assert(spectrumRangeError(limits,true));
 }
 assert.equal(spectrumRangeError([-3,2],true),'');
 assert(spectrumRangeError([-3,2],false));
 assert.equal(spectrumRangeError([0,1e42],false),'');
 const logAxis=fixedSpectrumAxis([39,42],true,201);
 assert.equal(logAxis.fraction(1e39),0);
 assert.equal(logAxis.fraction(1e42),1);
 near(logAxis.fraction(1e40),1/3);
 assert(Number.isNaN(logAxis.fraction(0)));
 assert(logAxis.fraction(1e37)<0&&logAxis.fraction(1e43)>1);
 assert.deepEqual(logAxis.labels.slice(0,2),[[0,'39'],[1,'42']]);
 const linearAxis=fixedSpectrumAxis([1e39,5e39],false,201);
 near(linearAxis.fraction(3e39),.5);
 assert.deepEqual(linearAxis.labels.slice(0,2),[[0,'1e39'],[1,'5e39']]);
 for(const [lo,hi,logged] of [[-4,0,true],[40.9,41.1,true],[0,1e40,false],[1e-22,5e-22,false]]){
  const fixed=fixedSpectrumAxis([lo,hi],logged,140);
  assert(fixed.labels.every(([y,t])=>y>=0&&y<=1&&Number.isFinite(+t)));
  assert.equal(new Set(fixed.labels.map(t=>t[1])).size,fixed.labels.length);
 }
 console.log('PASS spectrum y limits, tick labels, physical units and logarithmic validation');
 assert.equal(ratioAxis(ratio,1,1e5,'auto',120).logarithmic,true);
 assert.equal(ratioAxis(ratio,3800,7600,'auto',120).logarithmic,false);
 assert.equal(ratioAxis(ratio,1,1e5,'linear',120).logarithmic,false);
 assert.equal(ratioAxis(ratio,3800,7600,'log',120).logarithmic,true);
 for(const limits of [[1,1],[3,2],[-1,2],[NaN,1],[0,Infinity],[1,1+Number.EPSILON]]){
  assert(ratioRangeError(limits,'auto'));
 }
 assert(ratioRangeError([0,2],'log'));
 assert.equal(ratioRangeError([0,2],'linear'),'');
 assert.equal(ratioRangeError([1e-6,1e38],'log'),'');
 const focus=ratioAxis(ratio,1,1e5,'auto',120,[.5,1.5]);
 assert(!focus.logarithmic&&focus.unity&&focus.above&&focus.below&&focus.inside);
 const outside=ratioAxis(ratio,3800,7600,'auto',120,[3,4]);
 assert(outside.below&&!outside.above&&!outside.inside&&!outside.unity);
 assert.equal(focus.fraction(.5),0);
 assert.equal(focus.fraction(1),.5);
 assert.equal(focus.fraction(1.5),1);
 assert(focus.fraction(1e35)>1&&focus.fraction(.1)<0);
 for(const [low,high] of [[.5,1.5],[1.1,1.2],[.01,1e4],[.999999,1.000001]]){
  for(const scale of ['log','linear','auto']){
   for(const [a,b] of [[1,100000],[1,228],[3800,7600]]){
    const ax=ratioAxis(ratio,a,b,scale,117,[low,high]);
    assert.equal(ax.logarithmic,scale==='log'||(scale==='auto'&&high/low>30));
    assert.equal(ax.fraction(low),0);assert.equal(ax.fraction(high),1);
    assert.equal(ax.unity,low<=1&&high>=1);
    assert(ax.ticks.every(([v])=>v>=low&&v<=high));
   }
  }
 }
 near(ratioAxis(ratio,1,1e5,'log',120,[1,100]).fraction(10),.5);
 assert.equal(ratioAxis(ratio,1,1e5,'auto',120,[0,100]).logarithmic,false);
 console.log('PASS fixed ratio limits, log/linear scales, out-of-range flags and validation');
 assert.equal(ratioSpectrum([duo[0]]),null);
 assert.equal(ratioSpectrum([...duo,duo[0]]),null);
 for(const mode of ['l','e','n']){
  const j=1330,x=ratio.wave[j];
  near(ratio.values[j],spectralValue(x,duo[0].flux[j],mode)/spectralValue(x,duo[1].flux[j],mode))
 }
 const csv=exportCSV('ratio',duo,8);
 assert.equal(csv,exportCSV('ratio',duo.slice().reverse(),8));
 const [head,...body]=csv.trimEnd().split('\r\n').map(line=>line.split(','));
 assert.equal(head.at(-1),'Llambda_binary_over_single');
 assert.equal(body.length,ratio.wave.length);
 body.forEach((row,i)=>{
  assert.equal(row.length,head.length);
  assert.equal(+row.at(-5),ratio.wave[i]);
  near(+row.at(-4),9*ratio.wave[i]);
  assert.equal(+row.at(-3),duo[0].flux[i]);assert.equal(+row.at(-2),duo[1].flux[i]);
  assert.equal(+row.at(-1),ratio.values[i]);
 });
 const synthetic=duo.map((o,i)=>({...o,wave:[1,2,3,4,5],flux:i?[1,0,2,1,Infinity]:[2,1,0,NaN,2]}));
 const gaps=ratioSpectrum(synthetic);
 assert.deepEqual(gaps.values,[2,null,0,null,null]);
 assert(Number.isNaN(ratioAxis(gaps,1,5,'auto',100).fraction(null)));
 assert(Number.isNaN(ratioAxis(gaps,1,5,'log',100).fraction(0)));
 assert.equal(ratioAxis(gaps,2,2,'auto',100).valid,false);
 assert.deepEqual(exportCSV('ratio',synthetic,0).trimEnd().split('\r\n').slice(1).map(r=>r.split(',').at(-1)),['2','','0','','']);
 console.log('PASS full-spectrum ratios, axis scaling, missing data and CSV');
 // Check both CSV formats against the native grid, independently of display mode.
 const relative=(x,y)=>assert.ok(Math.abs(x-y)<=Math.abs(y)*1e-12,x+' vs '+y);
 const readCSV=(type,unit)=>exportCSV(type,duo,8,unit).trimEnd().split('\r\n').map(r=>r.split(','));
 const integral=(x,y)=>x.slice(1).reduce((sum,v,i)=>sum+(v-x[i])*(y[i+1]+y[i])/2,0);
 const nativeTotal=integral(duo[0].wave,duo[0].flux);
 assert(nativeTotal>0);
 for(const [key,k,shift] of [['A',1,0],['nm',10,1],['um',10000,4]]){
  const unit=waveUnits[key],density='Llambda_erg_s-1_'+key+'-1';
  const [sh,...specRows]=readCSV('spec',unit),[rh,...ratioRows]=readCSV('ratio',unit);
  const waves=['lambda_rest_'+key,'lambda_obs_'+key];
  assert.deepEqual(sh.slice(-5),[...waves,density,'Lnu_erg_s-1_Hz-1','lambda_Llambda_erg_s-1']);
  assert.deepEqual(rh.slice(-5),[...waves,'binary_'+density,'single_'+density,'Llambda_binary_over_single']);
  assert.equal(specRows.length,2*ratio.wave.length);
  assert.equal(ratioRows.length,ratio.wave.length);
  const rest=[],lum=[];
  ratioRows.forEach((row,i)=>{
   const x=ratio.wave[i];
   relative(+row.at(-5),x/k);relative(+row.at(-4),9*x/k);
   assert.equal(row.at(-1),body[i].at(-1));
   for(const [j,o] of duo.entries()){
    const f=o.flux[i],spec=specRows[i+j*ratio.wave.length];
    assert.equal(spec.at(-5),row.at(-5));assert.equal(spec.at(-4),row.at(-4));
    assert.equal(spec.at(-3),row.at(j-3));relative(+spec.at(-3),f*k);
    relative(+spec.at(-2),f*x*x/CAA);relative(+spec.at(-1),f*x);
    relative(+spec.at(-5)*+spec.at(-3),+spec.at(-1));
   }
   rest.push(+row.at(-5));lum.push(+row.at(-3));
  });
  relative(integral(rest,lum),nativeTotal);
  for(const kind of ['e','n']){
   assert.equal(spectralValue(1500,2,kind,k),spectralValue(1500,2,kind));
   assert.deepEqual(convertSpectrumLimits([35,39],kind,true,waveUnits.A,unit),[35,39]);
  }
  for(const [logged,native,shown] of [[true,[35,39],[35+shift,39+shift]],[false,[0,2e37],[0,2*10**(37+shift)]]]){
   assert.deepEqual(convertSpectrumLimits(native,'l',logged,waveUnits.A,unit),shown);
   assert.deepEqual(convertSpectrumLimits(shown,'l',logged,unit,waveUnits.A),native);
  }
 }
 console.log('PASS Lλ labels, scaled bounds, spectrum and ratio CSV, invariant band luminosity and Lν');
 assert.equal(pairs,117);
 console.log('PASS',pairs,'matched BPASS single/binary pairs');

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
 // Mixed coverage must keep both outer edges, even if the active spectrum is shorter.
 const selected=['bs','bss','ss'].map(key=>synth({id:nearestZ(key,.008),age:10,sf:'s',mass:6}));
 assert.deepEqual(bandLimits(selected,'all'),[1,360000000]);
 assert.deepEqual(bandLimits(selected,'main'),[200,25000]);
 assert.deepEqual(bandLimits(selected,'short'),[1,228]);
 assert.deepEqual(bandLimits(selected,'long'),[25000,360000000]);
 const group=['bt','bsc','ss','ps'].map(key=>{
  const s={id:nearestZ(key,.008),age:5,mass:6,sf:'s'};
  return {...s,...synth(s),track:track(s)};
 });
 for(const type of ['info','age']){
  assert.equal(exportCSV(type,group,8,waveUnits.um),exportCSV(type,group,8,waveUnits.A));
 }
 for(const type of ['spec','info','track']){
  const [header,...rows]=exportCSV(type,group,8).trim().split('\r\n').map(line=>line.split(','));
  assert.equal(new Set(rows.map(row=>row[2]+row[header.indexOf('evolution')])).size,group.length);
  if(type==='spec'){
   assert.equal(rows.length,group.reduce((acc,o)=>acc+o.wave.length,0));
   near(Number(rows[0][header.indexOf('lambda_obs_A')]),9*group[0].wave[0]);
  }
  if(type==='info')assert.equal(rows.length,4);
  for(const row of rows){
   const m=modelOf(group[Number(row[0])]);
   assert.equal(row.length,header.length);
   assert.equal(row[2],m.imf);
   assert.equal(row[8],m.source);
   assert.equal(row[header.indexOf('evolution')],m.evolution);
   assert.equal(row[10],String(m.limit));
   assert.equal(row[11],String(m.slope??''));
   assert.equal(row[header.indexOf('spectral_library')],libraries[m.library].title);
   assert.equal(row[header.indexOf('IMF_alpha_single')],String(m.single??''));
  }
 }
 console.log('PASS',seen.size,'independent SSP grids × 2 SFHs × 9 ages');
}
const app=read('app.js'),learn=read('learn.js');
const parts=[app.slice(app.indexOf('function bandLimits('),app.indexOf('function updateWaveLabels(')),learn.slice(learn.indexOf('function compareKeys('),learn.indexOf('let original=')),app.slice(app.indexOf('const MET='),app.indexOf('const initial=')),
 app.slice(app.indexOf('const nameOf='),app.indexOf('function info(')),
 app.slice(app.indexOf('function series('),app.indexOf('function spark(')),
 app.slice(app.indexOf('function tickStep('),app.indexOf('function showScale(')),
 app.slice(app.indexOf('function sup('),app.indexOf('function fmt(')),
 app.slice(app.indexOf('function spectrumRangeError('),app.indexOf('function drawRatio(')),
 app.slice(app.indexOf('function exportCSV('),app.indexOf('const ro=new ResizeObserver'))];
vm.runInNewContext(read('data/grid.js')+'\n'+read('science.js')+'\n'+parts.join('\n')+'\n('+test+')()',ctx).catch(e=>{console.error(e);process.exitCode=1});
