'use strict';
const LSUN=3.828e33, CAA=2.99792458e18, W=GRID.wave, N=W.length, COLS=N+4;
const sets=GRID.sets, cache=new Map(), log=Math.log10, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fitWindows=[[1268,1284],[1309,1316],[1342,1371],[1407,1515],[1562,1583],[1677,1740],[1760,1833],[1866,1890],[1930,1950],[2400,2580]];
const betaWindows=fitWindows.map(([a,b])=>W.map((x,i)=>x>=a&&x<=b?i:-1).filter(i=>i>=0));
const Model={b:{label:'BC03',qual:'单星',imf:'Kroupa IMF',ids:['b0','b1','b2','b3','b4','b5','b6']},p:{label:'BPASS',qual:'双星',imf:'imf135_300',ids:['p0','p1']}};
async function getGrid(id){
 if(cache.has(id))return cache.get(id);
 const q=fetch('data/'+id+'.bin').then(async r=>{
   if(!r.ok)throw Error('数据读取失败');
   const data=new Float32Array(await r.arrayBuffer());
   if(data.length!==sets[id].ages.length*COLS)throw Error('网格长度有误');
   sets[id].data=data;return data
 }).catch(err=>{cache.delete(id);throw err});
 cache.set(id,q);return q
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
function synth(s,age=s.age){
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
 return {flux,m:[-2.5*log(uv/(4*Math.PI*3.08567758149e19**2))-48.6,log(q),log(q/uv),beta,log(he),log(he2),log(uv)],uv,q,he,he2}
}
const curves=new Map();
function track(s){
 const key=s.id+s.sf;
 if(!curves.has(key)){
  const ages=[...new Set([1,...sets[s.id].ages.filter(a=>a>=1&&a<=13800),13800])].sort((a,b)=>a-b);
  const a=ages.map(age=>({t:age,m:synth({...s,mass:6},age).m}));
  curves.set(key,a)
 }
 const d=s.mass-6;
 return curves.get(key).map(({t,m})=>({t,m:[m[0]-2.5*d,m[1]+d,m[2],m[3],m[4]+d,m[5]+d,m[6]+d]}))
}
function ageLimit(z){
 // Flat LCDM, H0=70, Omega_m=0.3, radiation neglected.
 return (977792.22/70)*2/(3*Math.sqrt(0.7))*Math.asinh(Math.sqrt(0.7/0.3)/(1+z)**1.5)
}
function spectralValue(x,f,mode){
 return mode==='l'?f:mode==='n'?f*x*x/CAA:f*x
}
