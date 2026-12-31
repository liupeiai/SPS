'use strict';
const LSUN=3.828e33, CAA=2.99792458e18, W=GRID.wave, N=W.length, COLS=N+4;
const sets=GRID.sets, cache=new Map(), log=Math.log10, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fitWindows=[[1268,1284],[1309,1316],[1342,1371],[1407,1515],[1562,1583],[1677,1740],[1760,1833],[1866,1890],[1930,1950],[2400,2580]];
const betaWindows=fitWindows.map(([a,b])=>W.map((x,i)=>x>=a&&x<=b?i:-1).filter(i=>i>=0));
// Each key resolves one library + IMF. Only published combinations are listed.
const families = {
 b:{label:'BC03',qual:'单星',libs:['MILES','STELIB','BaSeL']},
 s:{label:'BPASS',qual:'单星',libs:['BPASS']},
 p:{label:'BPASS',qual:'双星',libs:['BPASS']}
};
const libraries={
 MILES:{title:'MILES',imfs:['b','bc','bs','bt']},
 STELIB:{title:'STELIB',imfs:['bsk','bsc','bss','bst']},
 BaSeL:{title:'BaSeL',imfs:['blk','blc','bls','blt']},
 BPASS:{title:'BPASS 内置复合库',imfs:['p','p135_100','p100_300','p100_100','p170_300','p170_100','pchab_300','pchab_100','ps']}
};
const Model={};
function addIMF(key, imf, title, short, limit, note, slope=null, single=null){
 const family=families[key[0]],ids=GRID.tables[key];
 const bc=key[0]==='b',library=bc?family.libs.find(lib=>libraries[lib].imfs.includes(key)):'BPASS';
 const source=bc?'BC03 (2016) · '+library:'BPASS v2.2.1';
 const imfs=key[0]==='s'?libraries.BPASS.imfs.map(k=>'s'+k.slice(1)):libraries[library].imfs;
 const evolution=key[0]==='p'?'binary':'single';
 Model[key]={...family,key,library,imfs,imf,title,short,limit,note,slope,single,source,ids,evolution};
 const ext=bc?GRID.bcExtension:GRID.extension;
 const axis=bc?ext.axes[ext.byIMF[key]]:ext;
 const wavelengths=[...axis.blue,...W,...axis.red];
 const block=ext.block||ids.length;
 ids.forEach((id,i)=>{
  const file='grids/'+key+'-wide'+(bc?'-'+Math.floor(i/block):'');
  sets[id].ages=GRID.ages[bc?'b':'p'];
  sets[id].wide={file,offset:i%block,count:Math.min(block,ids.length-block*Math.floor(i/block)),
   wavelengths,blue:axis.blue.length,cols:axis.blue.length+axis.red.length,scale:ext.scale}
 });
 if(key[0]==='p')addIMF('s'+key.slice(1),imf,title,short,limit,note,slope,single);
}
for(const lib of families.b.libs){
 const [k,c,s,t]=libraries[lib].imfs;
 addIMF(k,'Kroupa','Kroupa','Kroupa',100,'分段幂律，低质量端较平缓。');
 addIMF(c,'Chabrier','Chabrier','Chabrier',100,'低质量端近似对数正态，高质量端为幂律。');
 addIMF(s,'Salpeter','Salpeter · α = 2.35','Salpeter',100,'全质量段为单一幂律，α = 2.35。',null,2.35);
 addIMF(t,'Top-heavy','Top-heavy · α = 1.00','Top-heavy',100,'全质量段 α = 1.00，每个等宽的对数质量区间内恒星数相同。',null,1);
}
for(const upper of [100,300]){
 for(const [id,alpha] of [['100',2],['135',2.35],['170',2.7]]){
  const key=id==='135'&&upper===300?'p':'p'+id+'_'+upper;
  const power=alpha.toFixed(2);
  addIMF(key,'imf'+id+'_'+upper,'分段幂律 α₂ = '+power+' · '+upper+' M☉','α₂='+power+' ('+upper+' M☉)',upper,
    '0.5 M☉ 以下 α₁ = 1.30，以上 α₂ = '+power+'。',alpha);
 }
 addIMF('pchab_'+upper,'imf_chab'+upper,'Chabrier · '+upper+' M☉','Chabrier ('+upper+' M☉)',upper,
   '低质量端逐渐转平，高质量端为幂律。');
}
addIMF('ps','imf135all_100','Salpeter · 100 M☉','Salpeter (100 M☉)',100,'全质量段 α = 2.35，低质量端也沿用同一斜率。',null,2.35);
const modelOf=o=>Model[sets[o.id].imf];
function keyForLibrary(m,library){
 return libraries[library].imfs.find(k=>Model[k].imf===m.imf)
}
function pairedBPASS(state){
 const m=modelOf(state);
 if(m.library!=='BPASS')throw Error('请选择 BPASS');
 const target=Model[(m.evolution==='single'?'p':'s')+m.key.slice(1)];
 const id=target.ids.find(id=>sets[id].z===sets[state.id].z);
 if(!id||m.imf!==target.imf||m.limit!==target.limit||m.source!==target.source)throw Error('未找到对应的 BPASS 网格');
 return {...state,id}
}
// Resolve the two spectra by evolution, independently of plotting order.
function matchedBPASS(list){
 if(list.length!==2||list.some(o=>modelOf(o).library!=='BPASS'))return null;
 const sin=list.find(o=>modelOf(o).evolution==='single');
 const bin=list.find(o=>modelOf(o).evolution==='binary');
 if(!sin||!bin||sin.age!==bin.age||sin.sf!==bin.sf||sin.mass!==bin.mass||
    pairedBPASS(bin).id!==sin.id||bin.wave.length!==sin.wave.length||
    bin.wave.length!==bin.flux.length||sin.wave.length!==sin.flux.length||
    !bin.wave.every((v,i)=>v===sin.wave[i]))return null;
 return {bin,sin}
}
function ratioSpectrum(list){
 const pair=matchedBPASS(list);
 if(!pair)return null;
 const {bin,sin}=pair;
 // Both spectra use the same bins. Unit conversions cancel at fixed wavelength.
 const values=bin.wave.map((_,i)=>{
  const d=sin.flux[i],n=bin.flux[i];
  if(!(d>0)||!Number.isFinite(d)||!(n>=0))return null;
  const r=n/d;
  return Number.isFinite(r)?r:null
 });
 return {bin,sin,wave:bin.wave,values}
}
function nearestZ(key,z){
 return Model[key].ids.reduce((a,b)=>Math.abs(log(sets[a].z/z))<=Math.abs(log(sets[b].z/z))?a:b)
}
function unpackGrid(id,data){
 const desc=sets[id],size=desc.ages.length*COLS,offset=(desc.offset||0)*size;
 if(data.length!==size*(desc.count||1))throw Error('网格长度有误');
 return data.subarray(offset,offset+size)
}
async function loadBlock(file,length){
 if(!cache.has(file)){
  const task=fetch('data/'+file+'.bin?v=bp221wide2').then(async r=>{
   if(!r.ok)throw Error('数据读取失败');
   const data=new Float32Array(await r.arrayBuffer());
   if(data.length!==length)throw Error('网格长度有误');
   return data
  }).catch(err=>{cache.delete(file);throw err});
  cache.set(file,task)
 }
 return cache.get(file)
}
async function getGrid(id){
 const d=sets[id],x=d.wide,n=d.ages.length*x.cols;
 if(!d.data){
  const [main,extra]=await Promise.all([
   loadBlock(d.file||id,d.ages.length*COLS*(d.count||1)),
   loadBlock(x.file,n*x.count)
  ]);
  x.data=extra.subarray(n*x.offset,n*(x.offset+1));
  d.data=unpackGrid(id,main)
 }
 return d.data
}
function fullSpectrum(wide,core,weight,mult){
 const flux=new Float64Array(wide.wavelengths.length);
 flux.set(core,wide.blue);
 for(let j=0;j<weight.length;j++){
  if(!weight[j])continue;
  const f=weight[j]*mult/wide.scale;
  for(let i=0;i<wide.cols;i++)flux[i<wide.blue?i:i+N]+=f*wide.data[j*wide.cols+i]
 }
 return {flux,wave:wide.wavelengths}
}
// Flux density is linear in log age. Integrate its two interpolation weights exactly in linear time.
function weights(ages,t,csf){
 const w=new Float64Array(ages.length);
 if(t<=ages[0]){w[0]=1;return w}
 if(csf)w[0]=ages[0]/t;
 for(let j=1;j<ages.length;j++){
  const a=ages[j-1],b=ages[j],x=Math.min(t,b);
  if(csf){
   const r=(a===0?x*x/(2*b):(x*Math.log(x/a)-x+a)/Math.log(b/a));
   w[j-1]+=(x-a-r)/t;w[j]+=r/t;
  }else if(t<=b){
   const v=a===0?t/b:Math.log(t/a)/Math.log(b/a);
   w[j-1]=1-v;w[j]=v;
  }
  if(t<=b)break
 }
 return w
}
function synth(s,age=s.age,full=true){
 const {ages,data}=sets[s.id],weightsAt=weights(ages,age,s.sf==='c');
 const spec=new Float64Array(COLS);
 for(let j=0;j<ages.length;j++){
  const v=weightsAt[j];if(!v)continue;
  for(let i=0,k=j*COLS;i<COLS;i++)spec[i]+=v*data[k+i]
 }
 const mult=LSUN*10**s.mass;
 const flux=spec.subarray(4);for(let i=0;i<N;i++)flux[i]*=mult;
 const uv=spec[0]*1e-13*mult,q=spec[1]*1e13*mult,he=spec[2]*1e13*mult,he2=spec[3]*1e13*mult;
 let xm=0,ym=0,xy=0,xx=0,n=0;
 for(const win of betaWindows){
  const f=win.reduce((v,i)=>v+flux[i],0)/win.length;
  if(f<=0)continue;
  const x=log(win.reduce((v,i)=>v+W[i],0)/win.length),y=log(f);
  xm+=x;ym+=y;xx+=x*x;xy+=x*y;n++;
 }
 const beta=n>=3?(n*xy-xm*ym)/(n*xx-xm*xm):NaN;
 const spectrum=full?fullSpectrum(sets[s.id].wide,flux,weightsAt,mult):{flux,wave:W};
 return {...spectrum,m:[-2.5*log(uv/(4*Math.PI*3.08567758149e19**2))-48.6,log(q),log(q/uv),beta,log(he),log(he2),log(uv)],uv,q,he,he2}
}
const curves=new Map();
function track(s){
 const key=s.id+s.sf;
 if(!curves.has(key)){
  const ages=[...new Set([1,...sets[s.id].ages.filter(a=>a>=1&&a<=13800),13800])].sort((a,b)=>a-b);
  const a=ages.map(age=>({t:age,m:synth({...s,mass:6},age,false).m}));
  curves.set(key,a)
 }
 const d=s.mass-6;
 return curves.get(key).map(({t,m})=>({t,m:[m[0]-2.5*d,m[1]+d,m[2],m[3],m[4]+d,m[5]+d,m[6]+d]}))
}
function ageLimit(z){
 // Flat LCDM, H0=70, Omega_m=0.3, radiation neglected.
 return (977792.22/70)*2/(3*Math.sqrt(0.7))*Math.asinh(Math.sqrt(0.7/0.3)/(1+z)**1.5)
}
// x and f are always native Å and erg s⁻¹ Å⁻¹. Only Lλ changes per wavelength unit.
function spectralValue(x,f,mode,angstromsPerUnit=1){
 return mode==='l'?f*angstromsPerUnit:mode==='n'?f*x*x/CAA:f*x
}
