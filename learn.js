'use strict';
/* A decorative star field, generated locally and drawn only on resize. */
function constellation(){
 const box=ctx($('cosmos'));if(!box)return;
 const {c,w,h}=box;
 let state=9131;
 function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 const gauss=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(6.283*rand());
 const glow=(x,y,r,col,alpha)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+col+','+alpha+')');g.addColorStop(1,'rgba('+col+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 };
 const xc=w*(w<700?.79:.575);
 c.fillStyle='#081429';c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 glow(xc,h*.55,w*.25,'32,55,113',.6);
 for(let j=0;j<470;j++){
  const dx=gauss()*w*.1,y=h*.49-dx*.3+gauss()*(.18*h+Math.abs(dx)*.06)+Math.sin(dx/22)*11;
  glow(xc+dx,y,8+rand()*39,dx<-30?'34,137,196':j%3?'66,106,201':'139,75,199',rand()*.06)
 }
 for(let j=0;j<2300;j++){
  const x=j<1300?rand()*w:xc+gauss()*w*.095,y=j<1300?rand()*h:h*.51+gauss()*h*.26-(x-xc)*.29;
  const br=rand()**6;
  dot(c,x,y,.13+br*.65,'rgba('+(j%7?'185,222,255':'255,220,184')+','+(.24+br*.56)+')')
 }
 for(let j=0;j<34;j++){
  const x=xc+w*(rand()-.5)*.49,y=h*rand(),k=rand()**4*1.26+.28;
  glow(x,y,8*k,'94,189,255',.6);glow(x,y,1.9*k,'237,249,255',1);
  line(c,x-k*3,y,x+k*3,y,'#ecf9ffc4',.7);line(c,x,y-5*k,x,y+5*k,'#ecf9ffb0',.65)
 }
 c.globalCompositeOperation='source-over';
}
const skySizer=new ResizeObserver(constellation);skySizer.observe($('cosmos'));
const hints=[
 ['合成模型','BC03 采用单星演化。BPASS v2.2.1 可切换单星或包含双星相互作用的星族。点击「单星与双星」可同步两套 BPASS 参数。'],
 ['恒星光谱库','光谱库给恒星演化轨迹上的恒星分配光谱。BC03 可切换 MILES、STELIB 或 BaSeL。BPASS v2.2.1 已按恒星类型组合大气模型，不能在此替换单个库。'],
 ['初始质量函数','IMF 描述恒星出生时的质量分布。固定星族总质量时，较小的高质量端斜率 α₂ 通常意味着更多大质量恒星。'],
 ['成星历史','瞬时星暴令所有恒星同时诞生。持续成星在指定时段内均匀形成相同的总质量，其中包含刚诞生的恒星。'],
 ['星族年龄','这里的 t 表示从开始成星到现在的时间。1 Myr 是一百万年。拖动滑条或输入精确数值，按回车生效。'],
 ['金属丰度','Z 是出生时氢和氦以外的元素所占的质量分数。Z = 0.004 表示 0.4% 的初始质量来自这些元素。不同档位对应原始模型网格。'],
 ['初始质量','输入 log₁₀(M / M☉)。例如 6 表示总共形成过 100 万个太阳质量的恒星。数值增加 1，光度提高 10 倍。'],
 ['波长红移','红移只移动光谱横坐标，不改变本征光度。z = 8 时，1500 Å 会移至 13,500 Å，即 1.35 μm。所有曲线共用同一红移。']
];
let tipAnchor;
function hideParam(){
 if(tipAnchor)tipAnchor.setAttribute('aria-expanded','false');
 tipAnchor=null;$('paramTip').hidden=true
}
$$('.form .fieldset label').forEach((label,i)=>{
 const [key,help]=hints[i],box=document.createElement('div'),b=document.createElement('button');
 box.className='qLabel';label.before(box);box.append(label,b);
 b.className='ask';b.textContent='?';b.setAttribute('aria-label',key+'说明');b.setAttribute('aria-expanded','false');
 function show(){
  hideParam();const el=$('paramTip');tipAnchor=b;b.setAttribute('aria-expanded','true');
  el.textContent=help+(label.htmlFor==='imf'?' '+modelOf(s).note:'');el.hidden=false;
  const r=b.getBoundingClientRect(),left=clamp(r.left-18,10,innerWidth-el.offsetWidth-10);
  el.style.left=left+'px';el.style.top=(r.bottom+el.offsetHeight+14<innerHeight?r.bottom+8:r.top-el.offsetHeight-8)+'px';
 }
 b.onpointerenter=e=>{if(e.pointerType==='mouse')show()};
 b.onpointerleave=e=>{if(e.pointerType==='mouse')hideParam()};
 b.onfocus=()=>{if(b.matches(':focus-visible'))show()};
 b.onclick=e=>{if(e.detail!==0&&tipAnchor===b&&e.pointerType==='touch')hideParam();else show()};
 b.onblur=hideParam
});
window.addEventListener('scroll',hideParam,{passive:true});
window.addEventListener('resize',hideParam);
document.addEventListener('pointerdown',e=>{if(e.target!==tipAnchor)hideParam()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideParam()});

const tasks={
 age:{front:{...initial,age:10},other:{...initial,age:100},title:'年龄对比',message:'固定初始质量和金属丰度，比较 10 与 100 Myr 的瞬时星暴。观察 912 Å 两侧，哪一侧随年龄变暗得更快？'},
 sf:{front:{...initial,age:100,sf:'c'},other:{...initial,age:100},title:'成星历史',message:'同样在 100 Myr 内形成 10⁶ M☉ 的恒星。持续成星的星族仍有年轻大质量恒星，比较它们与瞬时星暴的电离光子产生率。'}
};
function compareKeys(state,keys,title,message){
 const z=metalOf(state),current=modelOf(state).key;
 const others=keys.filter(k=>k!==current).map(k=>({...state,id:Model[k].ids.find(id=>sets[id].z===z)}));
 if(others.some(o=>!o.id))throw Error('没有共同的金属丰度');
 return {front:{...state},others,title,message}
}
function libraryExperiment(state){
 const m=modelOf(state);
 return compareKeys(state,m.libs.map(lib=>keyForLibrary(m,lib)),'光谱库对比',
  '保持 '+m.imf+'、Z = '+metalOf(state)+'、年龄、成星历史与总质量不变。比较三套光谱库，建议放大光学波段查看吸收特征。')
}
function imfExperiment(state){
 const m=modelOf(state),bc=state.id[0]==='b',limit=m.limit;
 const keys=bc?m.imfs.filter(k=>Model[k].ids.some(id=>sets[id].z===metalOf(state))):
  ['p100_'+limit,limit===300?'p':'p135_100','p170_'+limit].map(k=>state.id[0]+k.slice(1));
 if(!keys.includes(m.key))keys.push(m.key);
 const desc=bc?'在 '+m.library+' 中比较 '+keys.map(k=>Model[k].imf).join('、')+'。'+
  (keys.length<m.imfs.length?'Top-heavy 没有该 Z，已略过。':''):
  '质量上限固定为 '+limit+' M☉，比较三种分段幂律'+(keys.length===4?'及当前的 '+m.short:'')+'。';
 return compareKeys(state,keys,'IMF 对比',desc+'各曲线的年龄、金属丰度、成星历史和总质量均相同。')
}
function pairExperiment(state,previous){
 const m=modelOf(state);
 let front={...state};
 if(m.label!=='BPASS'){
  // No BC03 curve is placed in a BPASS evolutionary comparison.
  const key=m.imf==='Salpeter'?'ps':m.imf==='Chabrier'?'pchab_100':previous;
  front.id=nearestZ(key,metalOf(state))
 }
 return {front,other:pairedBPASS(front),title:'BPASS 同步对比',message:''}
}
function pairMessage(list){
 const sin=list.find(o=>modelOf(o).evolution==='single'),bin=list.find(o=>modelOf(o).evolution==='binary');
 if(!sin||!bin)return '正在读取同参数光谱…';
 const ratio=bin.q/sin.q,delta=bin.m[0]-sin.m[0];
 const gain=Number.isFinite(ratio)&&sin.q>0?'Q(H) 双星 / 单星 = '+(+ratio.toPrecision(4))+'。':'';
 return modelOf(bin).imf+'，Z = '+metalOf(bin)+'，'+atAge(bin.age)+'。'+gain+
  'ΔMᵤᵥ（双星 − 单星）= '+fmt(delta)+' mag。'+(view==='sed'?'下图显示各波长的双星与单星光度比。':'调整参数时两条曲线同步更新。')
}
let original=null,example=null,requestId=0;
function capture(){
 return {s:{...s},imfs:{...lastIMF},pinned:[...pinned],z,view,band,zoom,mode,metric,lines:$('lines').checked,logy:$('logy').checked}
}
function exitExample(restore){
 if(linked){linked=false;pinned=[]}
 requestId++;
 if(restore&&original){
  Object.assign(s,original.s);Object.assign(lastIMF,original.imfs);pinned=original.pinned;
  ({z,view,band,zoom,mode,metric}=original);
  $('lines').checked=original.lines;$('logy').checked=original.logy
 }
 original=null;example=null;$('context').hidden=true;$('restore').hidden=true;$('demoStatus').textContent='';
 $$('[data-example]').forEach(b=>b.classList.remove('running'));
 if(restore)refresh()
}
async function runExample(key){
 const ex=key==='models'?pairExperiment(s,lastIMF.p):key==='imf'?imfExperiment(s):key==='library'?libraryExperiment(s):tasks[key],id=++requestId,stamp=token;
 const others=ex.others||[ex.other];
 $('demoStatus').textContent='载入中…';
 try{
  await Promise.all([ex.front,...others].map(v=>getGrid(v.id)));
  if(id!==requestId||stamp!==token)return;
  if(!original)original=capture();
  const startZ=metalOf(s),fromBC=s.id[0]==='b';
  linked=key==='models';
  example={...ex,key,others};Object.assign(s,ex.front);rememberModel(modelOf(s).key);
  pinned=linked?[]:others.map((v,i)=>make(v,PALETTE[i+1]));
  if(linked&&fromBC)notify('已切换至 BPASS '+modelOf(s).imf+(startZ===metalOf(s)?'':'，Z 从 '+startZ+' 调整为 '+metalOf(s)));
  if(!linked&&key!=='imf'&&key!=='library'){z=0;band='all';view='sed';zoom=null;metric=0;mode='e';$('lines').checked=$('logy').checked=true}
  $('restore').hidden=false;
  $$('[data-example]').forEach(b=>b.classList.toggle('running',b.dataset.example===key));
  await refresh()
 }catch(err){if(id===requestId)notify('本次示例未能载入，请检查网络后重试')}
 finally{if(id===requestId)$('demoStatus').textContent=''}
}
$$('[data-example]').forEach(b=>b.onclick=()=>runExample(b.dataset.example));
$('restore').onclick=()=>exitExample(true);
$('reset').addEventListener('click',()=>exitExample(false),true);
const nums=['紫外绝对星等越小，星族在紫外波段越亮。','氢电离光子产生率统计每秒发出的氢电离光子。','电离效率表示每单位紫外比光度对应的电离光子产生率。','β 越负，紫外连续谱越蓝。','He I 的电离阈值约为 504 Å。','He II 的电离阈值约为 228 Å，对极高温恒星尤其敏感。','取静止系 1450–1550 Å 窗口内的平均比光度。'];
function updateReading(){
 if(!active)return;
 const o=active,d=metalOf(o),L=atAge(o.age),unit=currentWaveUnit();
 const uv=displayWave(1500,unit),edge=displayWave(912,unit);
 const axis={e:'λLλ 表示每单位自然对数波长的光度',l:'Lλ 表示每 '+unit.symbol+' 的本征光度（erg s⁻¹ '+unit.symbol+'⁻¹）。切换波长单位时，Lλ 和光谱纵轴范围会同步换算，波段积分光度保持不变',n:'Lν 表示每 Hz 的光度'};
 $('frameTag').textContent=view==='age'?'年龄序列':z?'z = '+z:'静止系';
 if(example){
  const same=(x,y)=>y&&Object.keys(initial).every(k=>x[k]===y[k]);
  const p=example,exact=same(s,p.front)&&pinned.length===p.others.length&&pinned.every((v,i)=>same(v,p.others[i]));
  let message=linked?pairMessage(all()):p.message;
  if(exact&&p.key==='imf'){
   const sorted=all().slice().sort((a,b)=>b.q-a.q),high=sorted[0],low=sorted.at(-1);
   const which=o=>modelOf(o).slope?'α₂ = '+modelOf(o).slope.toFixed(2):modelOf(o).short;
   if(low.q>0)message+=' 在 '+atAge(high.age)+' 时，'+which(high)+' 的 Q(H) 是 '+which(low)+' 的 '+(high.q/low.q).toPrecision(3)+' 倍。'
  }
  $('context').hidden=false;
  $('context').innerHTML='<strong>'+p.title+'</strong><span>'+(linked||exact?message:'你已调整示例。当前读数和曲线反映最新参数。点击原示例可重新载入，退出示例可恢复先前的设置。')+'</span>';
 }
 $('how').innerHTML=view==='age'?
  '横轴为星族年龄，圆点标出当前选定的 <strong>'+L+'</strong>。'+nums[metric]+' 点击图中任意年龄，再切换到光谱分析可查看对应的光谱。':
  '横轴为'+(z?'观测':'静止系')+'波长（'+unit.symbol+'），'+axis[mode]+'。氢的电离边位于静止系 <strong>'+edge+'</strong>'+(z?'，对应观测波长 '+displayWave(912*(1+z),unit):'')+'，短波侧的光子可电离中性氢。全波段显示各模型的原始波长边界。极短波的微弱通量可能受数值下限影响，对数轴留空处可能是零值。';
 if(view==='sed')$('how').innerHTML+='<br>用「光谱范围」调整光谱图的纵轴。对数轴输入图上的 log₁₀ 刻度，线性轴输入完整光度值。▲ 和 ▼ 表示超出显示范围，悬停可读实际值。';
 if(ratioData)$('how').innerHTML+='<br><strong>下图的金色曲线</strong>给出各波长处双星与单星星族的光度比。大于 1 时双星星族更亮。单星光度接近零时，比值可能很大。单星光度为零时比值留空。点击「0.5–1.5」或输入光度比上下限，只会调整下图纵轴。';
 const expo=Math.floor(o.m[1]);
 $('photons').innerHTML='当前 M<sub>UV</sub> 为 <strong>'+fmt(o.m[0])+' mag</strong>，描述静止系 '+uv+' 附近的亮度。Q(H) 约为 <strong>'+(o.q/10**expo).toFixed(2)+' × 10<sup>'+expo+'</sup> s⁻¹</strong>，统计静止系 '+edge+' 短波侧的光子。两者相对强弱可以用 ξ<sub>ion</sub> 比较。';
 $('physics').innerHTML='当前星族共形成 <strong>'+massLabel(o.mass)+'</strong> 的恒星，金属占初始质量的 <strong>'+labelNumber(d*100,3)+'%</strong>。当前选用 '+libraries[modelOf(o).library].title+'，IMF 为 <strong>'+modelOf(o).imf+'</strong>，单颗恒星的初始质量范围为 0.1–'+modelOf(o).limit+' M☉。'+modelOf(o).note+'若只把质量提高 10 倍，Q(H) 也会上升 10 倍，ξ<sub>ion</sub> 保持不变。';
 $('observing').innerHTML='在 z = '+z+' 时，静止系 '+uv+' 对应观测波长 <strong>'+displayWave(1500*(1+z),unit)+'</strong>。波长按 (1 + z) 放大，纵轴保留本征光度。和实测数据比较时，还需要考虑光度距离、尘埃、星云发射和星系际介质的吸收。'
}
window.updateReading=updateReading;updateReading();
if(openPair)runExample('models');
