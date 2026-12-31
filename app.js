'use strict';
const $=id=>document.getElementById(id), $$=sel=>[...document.querySelectorAll(sel)];
const paths={
 wave:'M2 12h4l3-9 5 18 3-12 2 3h3',
 trend:'M3 3v17h18 M6 14l4-5 4 2 6-7',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 down:'m6 9 6 6 6-6',sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9 M11 6a2 2 0 1 0-4 0 2 2 0 1 0 4 0M17 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0M12 18a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 reset:'M3 5v6h6 M3.5 10a9 9 0 1 1 1 7',
 plus:'M5 12h14M12 5v14',x:'M6 6l12 12M18 6 6 18',
 expand:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 shrink:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 pointer:'M4 3l6 18 2-8 8-2Z M13 14l7 7',
 layers:'M12 3 2 8l10 5 10-5-10-5M2 12l10 5 10-5M2 16l10 5 10-5',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 atom:'M12 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2 M19.5 4.5a10.5 4 135 1 0-15 15 10.5 4 135 1 0 15-15M4.5 4.5a10.5 4 45 1 0 15 15 10.5 4 45 1 0-15-15',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',beta:'M3 5h18M4 6l16 13M4 19h16',info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6m0-10v.2'
};
function icon(i){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'}
$$('i[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
const PALETTE=['#55dff5','#c59aff','#ffbc70','#60e1b3'];
const MET=[
 ['紫外绝对星等','M<sub>UV</sub>','mag','sun','Mᵤᵥ (AB mag)','MUV_AB'],
 ['氢电离光子率','log₁₀ [Q(H) / s⁻¹]','','atom','log₁₀ Q(H) [s⁻¹]','log10_QH_s-1'],
 ['电离光子效率','log₁₀ [ξ<sub>ion</sub> / (Hz erg⁻¹)]','','bolt','log₁₀ ξᵢₒₙ [Hz erg⁻¹]','log10_xi_ion_Hz_erg-1'],
 ['紫外光谱斜率','β<sub>UV</sub>','','wave','UV slope β','beta_UV'],
 ['He I 电离光子率','log₁₀ Q(He I)','s⁻¹','atom','log₁₀ Q(He I) [s⁻¹]','log10_QHeI_s-1'],
 ['He II 电离光子率','log₁₀ Q(He II)','s⁻¹','atom','log₁₀ Q(He II) [s⁻¹]','log10_QHeII_s-1'],
 ['1500 Å 比光度','log₁₀ Lν','erg s⁻¹ Hz⁻¹','sun','log₁₀ Lν [erg s⁻¹ Hz⁻¹]','log10_Lnu_1500_erg_s-1_Hz-1']
];
const initial={id:'b2',age:10,mass:6,sf:'s'},s={...initial};
const params=new URLSearchParams(location.search);
const openPair=params.get('compare')==='bpass';
if(openPair)s.id='p1';
let z=0,view='sed',pinned=[],active=null,zoom=null,band='all',metric=0,mode='e',geom,hover=null,drag=null,token=0,timer,busy=true;
let linked=false,ratioData=null,ratioLimits=null;
const spectrumLimits=new Map();
function spectrumKey(){return mode+($('logy').checked?'-log':'-linear')}
const ratioColor='#ffbe75';
function bandLimits(list,key){
 const min=Math.min(...list.map(o=>o.wave[0])),max=Math.max(...list.map(o=>o.wave.at(-1)));
 const ranges={all:[min,max],main:[200,25000],short:[min,228],ion:[200,912],uv:[912,3800],
  opt:[3800,7600],nir:[7600,25000],long:[25000,max]};
 return ranges[key]
}
// Keep grids, zoom and stored Lλ limits in Å. Convert only for display, input and export.
const waveUnits={
 A:{symbol:'Å',csv:'A',angstroms:1,name:'埃'},
 nm:{symbol:'nm',csv:'nm',angstroms:10,name:'纳米'},
 um:{symbol:'μm',csv:'um',angstroms:10000,name:'微米'}
};
function currentWaveUnit(){return waveUnits[$('waveUnit').value]||waveUnits.A}
function fromAngstrom(x,unit,digits=10){return Number((x/unit.angstroms).toPrecision(digits))}
function toAngstrom(x,unit){return Number((x*unit.angstroms).toPrecision(15))}
function displayWave(x,unit){return fromAngstrom(x,unit,7)+' '+unit.symbol}
function waveInterval(a,b,unit){return fromAngstrom(a,unit,7)+' – '+displayWave(b,unit)}
function waveTick(x,unit){
 const value=fromAngstrom(x,unit);
 return value>=1e5?value.toExponential().replace('e+','e'):String(value)
}
function convertSpectrumLimits(limits,quantity,logy,from,to){
 if(!limits||quantity!=='l'||from===to)return limits;
 const scale=to.angstroms/from.angstroms;
 return limits.map(v=>Number((logy?v+log(scale):v*scale).toPrecision(15)))
}
function displayedLimits(){
 return convertSpectrumLimits(spectrumLimits.get(spectrumKey()),mode,$('logy').checked,waveUnits.A,currentWaveUnit())
}
function updateWaveLabels(){
 const unit=currentWaveUnit(),wave=sets[s.id].wide.wavelengths;
 $('waveMin').setAttribute('aria-label','起始静止波长（'+unit.name+'）');
 $('waveMax').setAttribute('aria-label','终止静止波长（'+unit.name+'）');
 $('waveCoverage').textContent=waveInterval(wave[0],wave.at(-1),unit);
 $$('.csvUnit').forEach(el=>{el.textContent=unit.symbol})
}
function updateBandTitles(list){
 const unit=currentWaveUnit();
 $$('.bands [data-band]').forEach(button=>{
  const [a,b]=bandLimits(list,button.dataset.band);
  button.title=waveInterval(a,b,unit)+'（静止系）'
 })
}
const bandsInfo=[[228,'He II'],[504,'He I'],[912],[1215.67,'Lyα'],[1549,'C IV'],[1640,'He II'],[1909,'C III]'],[2798,'Mg II'],[3646,'Balmer'],[3934,'Ca K'],[4000],[4340,'Hγ'],[4861,'Hβ'],[5175,'Mg b'],[5893,'Na D'],[6562.8,'Hα'],[8204,'Paschen'],[12818,'Paβ'],[18751,'Paα'],[21661,'Brγ']];
function labelNumber(x,n=2){return Number(x.toFixed(n)).toString()}
function atAge(x){return x>=1000?labelNumber(x/1000,5)+' Gyr':labelNumber(x,2)+' Myr'}
function sup(x){return String(x).split('').map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]||c).join('')}
function fmt(x){return !Number.isFinite(x)?'—':x.toFixed(2).replace('-','−')}
const massLabel=x=>Number.isInteger(x)?'10'+sup(x)+' M☉':(10**(x%1)).toFixed(2)+'×10'+sup(Math.floor(x))+' M☉';
const nameOf=o=>modelOf(o).label,metalOf=o=>sets[o.id].z;
const curveName=o=>nameOf(o)+(o.id[0]==='b'?' '+modelOf(o).library:' '+modelOf(o).qual+' v2.2.1');
function info(o,short=false){return curveName(o)+' · '+modelOf(o).short+' · '+(o.sf==='s'?'瞬时':'持续')+(view==='sed'?' · '+atAge(o.age):'')+' · Z = '+metalOf(o)+(short?'':' · '+massLabel(o.mass))}
function notify(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2900)}
function selectButtons(key,v){$$('[data-'+key+']').forEach(b=>{let on=b.dataset[key]===v;b.classList.toggle(key==='tab'?'active':'on',on);b.setAttribute('aria-pressed',String(on))})}
function updateForm(){
 const m=modelOf(s);
 $('model').value=s.id[0];
 $('pairButton').textContent=linked?'退出同步对比':'同步对比单星与双星';
 $('pin').hidden=linked;
 updateWaveLabels();
 $('modeltext').innerHTML='<b>'+m.label+' <em>'+m.qual+'</em></b><span>'+(s.id[0]==='b'?'2016 更新版':'v2.2.1')+'</span>';
 const lib=$('library'),select=$('imf'),fixed=m.libs.length===1;
 if(lib.dataset.family!==s.id[0]){
  lib.replaceChildren(...m.libs.map(k=>new Option(libraries[k].title,k)));
  lib.dataset.family=s.id[0];
  lib.disabled=fixed;
  $('compareLib').hidden=fixed;
  $('pairButton').hidden=!fixed;
 }
 lib.value=m.library;
 if(select.dataset.series!==m.imfs[0]){
  select.replaceChildren(...m.imfs.map(key=>new Option(Model[key].title,key)));
  select.dataset.series=m.imfs[0]
 }
 select.value=m.key;
 $('imfCount').textContent=m.imfs.length+' 种可选';
 $('imfInfo').textContent=(s.id[0]!=='b'?m.imf+'  ·  ':'')+'0.1–'+m.limit+' M☉ · '+m.ids.length+' 档 Z';
 $('imfInfo').title=m.note;
 $('metal').innerHTML=m.ids.map(k=>'<option value="'+k+'">'+sets[k].z+'</option>').join('');
 $('metal').value=s.id;$('zi').max=m.ids.length-1;
 $('zmin').textContent=sets[m.ids[0]].z;$('zmax').textContent=sets[m.ids.at(-1)].z;
 $('massN').value=s.mass.toFixed(2);$('redN').value=z.toFixed(2);$('ageN').value=labelNumber(s.age);
 for(const [id,v] of [['zi',m.ids.indexOf(s.id)],['age',log(s.age)/log(13800)*1000],['mass',s.mass],['red',z]]){
  const el=$(id);el.value=v;el.style.setProperty('--p',(v-el.min)/(el.max-el.min)*100+'%')
 }
 $('age').setAttribute('aria-valuetext',atAge(s.age));$('zi').setAttribute('aria-valuetext',String(metalOf(s)));
 selectButtons('sf',s.sf);selectButtons('band',zoom?'custom':band);selectButtons('tab',view);
 $('yaxis').value=mode;$('metric').value=metric;$('plotTitle').textContent=view==='sed'?'光谱能量分布':'星族演化';
 $('mwrap').hidden=$('actls').hidden=view==='sed';$('ywrap').hidden=$('ctls').hidden=$('spectrumRange').hidden=view!=='sed';
 if(view==='sed')syncSpectrumRange()
}
$('metric').innerHTML=MET.map((it,i)=>'<option value="'+i+'">'+it[0]+'</option>').join('');
$('stats').innerHTML=MET.slice(0,4).map(([label,notation,unit,ic],i)=>'<button class="stat" title="查看'+label+'随年龄的演化" data-stat="'+i+'" style="--accent:'+PALETTE[i]+'"><span class="stathead"><i>'+icon(ic)+'</i>'+label+'</span><span class="statnum"><span id="num'+i+'">—</span><span class="statunit">'+unit+'</span></span><span class="notation">'+notation+'</span><canvas id="mini'+i+'" aria-hidden="true"></canvas></button>').join('');
const all=()=>active?[active,...pinned]:[];
function make(o,c){
 const a=synth(o),t=track(o);
 return {...o,...a,track:t,color:c};
}
function render(){
 if(!active)return;
 const list=all();
 if(view==='sed')updateBandTitles(list);
 ratioData=view==='sed'?ratioSpectrum(list):null;
 $('plot').classList.toggle('with-ratio',!!ratioData);
 $('exportRatio').hidden=$('ratioScale').hidden=$('ratioRange').hidden=!ratioData;
 $('graph').setAttribute('aria-label',ratioData?
  '上图为 BPASS 光谱，下图为双星与单星光度比，共用波长轴。拖动放大，左右方向键读取数值':
  '星族光谱与演化交互图，可拖动选择区间');
 $('legend').innerHTML=list.map((o,i)=>'<span class="key"><i class="swatch" style="--k:'+o.color+'"></i>'+info(o)+(i?'<button data-del="'+(i-1)+'" title="移除这条对比曲线" aria-label="移除对比">'+icon('x')+'</button>':'')+'</span>').join('');
 for(let i=0;i<4;i++){
  $('num'+i).textContent=fmt(active.m[i]);$('num'+i).closest('button').classList.toggle('chosen',view==='age'&&metric===i);
  spark(i)
 }
 $('tablewrap').hidden=!pinned.length;
 if(pinned.length)$('detail').innerHTML='<thead><tr><th>模型</th><th>IMF</th><th>星族年龄</th><th>Z</th><th>初始质量</th><th>Mᵤᵥ</th><th>log Q(H)</th><th>log ξᵢₒₙ</th><th>βᵤᵥ</th><th></th></tr></thead><tbody>'+list.map((o,i)=>'<tr><td><i class="swatch" style="--k:'+o.color+'"></i>　'+curveName(o)+' · '+(o.sf==='s'?'瞬时':'持续')+'</td><td>'+modelOf(o).imf+'</td><td>'+atAge(o.age)+'</td><td>'+metalOf(o)+'</td><td>'+massLabel(o.mass)+'</td>'+o.m.slice(0,4).map(x=>'<td>'+fmt(x)+'</td>').join('')+'<td>'+(i?'<button data-del="'+(i-1)+'" aria-label="移除对比">'+icon('x')+'</button>':'当前')+'</td></tr>').join('')+'</tbody>';
 $('foot').innerHTML='<i>'+icon('info')+'</i>'+modelOf(active).source+' · '+modelOf(active).qual+' · '+modelOf(active).imf+'　/　恒星本征光谱'+(z?'　/　仅平移波长，z = '+z:'　/　静止系')+(active.sf==='c'?'　/　SFR = '+(10**(active.mass-6)/active.age).toPrecision(3)+' M☉ yr⁻¹':'');
 let notes=[];
 if(z>0&&list.some(o=>o.age>ageLimit(z)))notes.push('部分星族的年龄超过 z = '+z+' 时的估计宇宙年龄（'+atAge(ageLimit(z))+'），请调整年龄或红移。');
 if(list.some(o=>nameOf(o)!==nameOf(active)))notes.push('跨模型比较时，演化轨迹、光谱库和 IMF 可能同时变化，光谱差异不能仅归因于双星作用。');
 if(list.some(o=>o.wave[0]!==active.wave[0]||o.wave.at(-1)!==active.wave.at(-1)))notes.push('各模型的波长覆盖不同，曲线仅绘制到各自的原始边界。');
 if(list.some(o=>metalOf(o)!==metalOf(active)))notes.push('曲线的金属丰度不同，请结合各自的 Z 解读差异。');
 if(view==='age'&&pinned.some(o=>o.id===active.id&&o.mass===active.mass&&o.sf===active.sf))notes.push('参数只相差年龄时，演化曲线重合，圆点对应各自选定的年龄。');
 $('warn').hidden=!notes.length;$('warn').textContent=notes.join(' ');
 hover=null;drag=null;draw(); window.updateReading?.()
}
async function refresh(){
 const n=++token;updateForm();
 const other=linked?pairedBPASS(s):null;
 if(!sets[s.id].data||(other&&!sets[other.id].data)){
  busy=true;$('stats').setAttribute('aria-busy','true');$('pin').disabled=$('export').disabled=true;$('retry').hidden=true;
  $('pending').firstElementChild.textContent='正在读取星族网格…';$('pending').hidden=false;
  try{await Promise.all([getGrid(s.id),other&&getGrid(other.id)])}
  catch(e){if(n===token){$('pending').firstElementChild.textContent='模型网格读取失败';$('retry').hidden=false}return}
 }
 if(n!==token)return;
 if(other)pinned=[make(other,PALETTE[1])];
 active=make(s,PALETTE[0]);busy=false;$('stats').removeAttribute('aria-busy');$('pending').hidden=true;$('pin').disabled=$('export').disabled=false;render();
}
function num(id,min,max,fn){
 const el=$(id);
 el.onblur=()=>{if(el.value==='')updateForm()};
 el.onkeydown=e=>{if(e.key==='Enter')el.blur()};
 el.onchange=()=>{const x=el.valueAsNumber;if(!Number.isFinite(x)){updateForm();return}
 if(x<min||x>max)notify('可选范围为 '+min+' 至 '+max);
 fn(clamp(+x.toFixed(2),min,max));refresh()};
}
num('ageN',1,13800,v=>s.age=v);num('massN',3,12,v=>s.mass=v);num('redN',0,20,v=>z=v);
$('age').oninput=e=>{s.age=+(13800**(e.target.value/1000)).toPrecision(3);refresh()};
$('mass').oninput=e=>{s.mass=+e.target.value;refresh()};$('red').oninput=e=>{z=+e.target.value;refresh()};
$('zi').oninput=e=>{s.id=modelOf(s).ids[e.target.value];refresh()};$('metal').onchange=e=>{s.id=e.target.value;refresh()};
const lastIMF={b:'b',p:'p',s:'s'};
function rememberModel(key){
 if(key[0]==='b')lastIMF.b=key;
 else for(const f of ['s','p'])lastIMF[f]=f+key.slice(1)
}
function changeIMF(key){
 const old=metalOf(s);
 if(linked&&key[0]==='b')exitExample(false);
 rememberModel(modelOf(s).key);
 s.id=nearestZ(key,old);
 rememberModel(key);
 if(old!==metalOf(s))notify('当前 IMF 没有 Z = '+old+'，已切换至 Z = '+metalOf(s));
 refresh()
}
$('model').onchange=e=>{
 const f=e.target.value;
 changeIMF(f!=='b'&&s.id[0]!=='b'?f+modelOf(s).key.slice(1):lastIMF[f])
};
$('pairButton').onclick=()=>linked?exitExample(true):runExample('models');
$('library').onchange=e=>changeIMF(keyForLibrary(modelOf(s),e.target.value));
$('imf').onchange=e=>changeIMF(e.target.value);
$('reset').onclick=()=>{Object.assign(s,initial);Object.assign(lastIMF,{b:'b',p:'p',s:'s'});z=0;mode='e';band='all';metric=0;zoom=null;view='sed';$('lines').checked=$('logy').checked=true;refresh();if(pinned.length)notify('已重置当前星族，保留对比曲线')};
$('pin').onclick=()=>{
 if(busy||!active)return;
 if(pinned.length>=3){notify('最多保留三条对比曲线，请先移除一条');return}
 if(pinned.some(o=>Object.keys(initial).every(k=>o[k]===s[k]))){notify('已保存这组参数，试试改变星族年龄');return}
 const color=PALETTE.slice(1).find(c=>!pinned.some(o=>o.color===c));
 pinned.push({...active,color});render();notify('已固定当前曲线，调整参数即可对比')
};
function unlink(){
 if(linked){exitExample(false);refresh();return true}
 return false
}
$('clear').onclick=()=>{if(!unlink()){pinned=[];render()}};
$('retry').onclick=refresh;
function switchView(v,i=metric){view=v;metric=i;zoom=null;updateForm();render()}
$('metric').onchange=e=>switchView('age',+e.target.value);
$('toSed').onclick=()=>switchView('sed');
$('yaxis').onchange=e=>{mode=e.target.value;syncSpectrumRange();draw();window.updateReading?.()};
$('lines').onchange=()=>draw();
$('logy').onchange=()=>{syncSpectrumRange();draw()};
$('waveScale').onchange=()=>{hover=drag=null;draw()};
$('waveUnit').onchange=()=>{
 hover=drag=null;
 updateWaveLabels();
 if(mode==='l')syncSpectrumRange(true);
 if(active)updateBandTitles(all());
 draw();window.updateReading?.()
};
function syncSpectrumRange(force=false){
 const key=spectrumKey(),form=$('spectrumRange');
 if(!force&&key===form.dataset.axis)return;
 form.dataset.axis=key;
 const limits=displayedLimits(),logy=$('logy').checked,unit=currentWaveUnit();
 const example=convertSpectrumLimits({e:[39,42],l:[35,39],n:[25,29]}[mode],mode,true,waveUnits.A,unit);
 const quantity=(logy?'log₁₀ ':'')+{e:'λLλ',l:'Lλ（每 '+unit.symbol+'）',n:'Lν'}[mode];
 const hint=logy?example.join(' – '):example.map(x=>'1e'+x).join(' – ');
 $('spectrumMin').value=limits?.[0]??'';
 $('spectrumMax').value=limits?.[1]??'';
 $('spectrumAuto').setAttribute('aria-pressed',String(!limits));
 $('spectrumStatus').textContent=quantity+' · '+(limits?'已固定在 '+limits.join(' – '):'例如 '+hint)
}
function setSpectrumLimits(limits){
 if(limits)spectrumLimits.set(spectrumKey(),convertSpectrumLimits(limits,mode,$('logy').checked,currentWaveUnit(),waveUnits.A));
 else spectrumLimits.delete(spectrumKey());
 syncSpectrumRange(true);
 hover=drag=null;draw()
}
$('spectrumRange').onsubmit=e=>{
 e.preventDefault();
 const limits=[$('spectrumMin').valueAsNumber,$('spectrumMax').valueAsNumber];
 const error=spectrumRangeError(limits,$('logy').checked);
 if(error){notify(error);return}
 setSpectrumLimits(limits)
};
$('spectrumAuto').onclick=()=>setSpectrumLimits(null);
function setRatioLimits(limits){
 ratioLimits=limits;
 $('ratioMin').value=limits?.[0]??'';
 $('ratioMax').value=limits?.[1]??'';
 $('ratioAuto').setAttribute('aria-pressed',String(!limits));
 $('ratioFocus').setAttribute('aria-pressed',String(limits?.[0]===.5&&limits[1]===1.5));
 $('ratioStatus').textContent=limits?'已固定在 '+limits[0]+' – '+limits[1]:'随波段自动调整';
 hover=null;drag=null;
}
$('ratioRange').onsubmit=e=>{
 e.preventDefault();
 const limits=[$('ratioMin').valueAsNumber,$('ratioMax').valueAsNumber];
 const error=ratioRangeError(limits,$('ratioScale').value);
 if(error){notify(error);return}
 setRatioLimits(limits);draw()
};
$('ratioFocus').onclick=()=>{setRatioLimits([.5,1.5]);draw()};
$('ratioAuto').onclick=()=>{setRatioLimits(null);draw()};
$('ratioScale').onchange=e=>{
 const error=ratioLimits&&ratioRangeError(ratioLimits,e.target.value);
 if(error){e.target.value=e.target.dataset.previous||'auto';notify(error);return}
 e.target.dataset.previous=e.target.value;
 hover=null;draw()
};
$('reset').addEventListener('click',()=>{
 spectrumLimits.clear();delete $('spectrumRange').dataset.axis;
 $('waveScale').value='auto';
 $('waveUnit').value='A';
 $('ratioScale').value=$('ratioScale').dataset.previous='auto';setRatioLimits(null)
},true);
function readBounds(prefix){
 return ['min','max'].map(end=>{
  const raw=params.get(prefix+end)?.trim();
  return raw?Number(raw):NaN
 })
}
const initialLimits=readBounds('r'),initialSpectrum=readBounds('y');
const initialScale=params.get('xscale');
$('waveScale').value=['linear','log'].includes(initialScale)?initialScale:'auto';
const initialUnit=params.get('unit');
$('waveUnit').value=['nm','um'].includes(initialUnit)?initialUnit:'A';
if(params.get('yaxis')==='llambda')mode='l';
setRatioLimits(openPair&&!ratioRangeError(initialLimits,'auto')?initialLimits:null);
if(!spectrumRangeError(initialSpectrum,true))
 spectrumLimits.set(mode+'-log',convertSpectrumLimits(initialSpectrum,mode,true,currentWaveUnit(),waveUnits.A));
$('help').onclick=()=>$('guide').showModal();$('close').onclick=()=>$('guide').close();
$('guide').onclick=e=>{if(e.target===$('guide')&&(e.clientX<$('guide').getBoundingClientRect().left||e.clientX>$('guide').getBoundingClientRect().right))$('guide').close()};
function full(){const f=document.body.classList.toggle('fullscreen');$('expand').innerHTML='<i>'+icon(f?'shrink':'expand')+'</i>';$('expand').title=f?'退出放大':'放大图表';$('expand').setAttribute('aria-label',$('expand').title);hover=null}
$('expand').onclick=full;
function menu(show){$('exports').hidden=!show;$('export').setAttribute('aria-expanded',String(show))}
document.addEventListener('click',e=>{
 const b=e.target.closest('button'),d=b?.dataset;
 if(b===$('export')){menu($('exports').hidden);return}menu(false);
 if(!b)return;
 if(d.sf){s.sf=d.sf;refresh()}
 if(d.stat&&!busy)switchView('age',+d.stat);
 if(d.tab)switchView(d.tab);
 if(d.del&&!unlink()){pinned.splice(+d.del,1);render()}
 if(d.band){band=d.band;zoom=null;hover=drag=null;selectButtons('band',band);draw();window.updateReading?.()}
 if(d.save&&!busy)save(d.save)
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guide').open){menu(false);if(document.body.classList.contains('fullscreen'))full();else{zoom=null;hover=null;draw()}}});
$('waveRange').onsubmit=e=>{
 e.preventDefault();
 if(!active||busy||view!=='sed')return;
 const unit=currentWaveUnit();
 const a=toAngstrom($('waveMin').valueAsNumber,unit),b=toAngstrom($('waveMax').valueAsNumber,unit);
 const list=all(),[left,right]=bandLimits(list,'all');
 if(!(left<=a&&a<b&&b<=right)){notify('请输入 '+waveInterval(left,right,unit)+' 内的递增波长');return}
 if(!list.some(o=>o.wave.filter(x=>x>=a&&x<=b).length>=2)){notify('范围太窄，至少需要两个采样点');return}
 zoom=[a,b];hover=null;draw()
};
function ctx(el,scale=Math.min(devicePixelRatio||1,2)){
 const w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return null;
 const rw=Math.round(w*scale),rh=Math.round(h*scale);
 if(el.width!==rw||el.height!==rh){el.width=rw;el.height=rh}
 const c=el.getContext('2d');c.setTransform(rw/w,0,0,rh/h,0,0);c.clearRect(0,0,w,h);return {c,w,h};
}
function sky(){
 const temp=ctx($('stars'));if(!temp)return;
 const {c,w,h}=temp;
 let seed=4567;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),norm=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.283*r());
 function glow(x,y,s,col,opacity){
  const g=c.createRadialGradient(x,y,0,x,y,s);
  g.addColorStop(0,'rgba('+col+','+opacity+')');g.addColorStop(1,'rgba('+col+',0)');
  c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2)
 }
 c.fillStyle='#0a162d';c.fillRect(0,0,w,h);c.globalCompositeOperation='lighter';
 for(let j=0;j<95;j++){
  const x=w*(.39+r()*.61),y=h*(.57-(x/w-.68)*.9+.13*norm());glow(x,y,5+r()*24,j%3?'42,98,192':'110,76,164',r()*.13);
 }
 const x0=w*.718,y0=h*.47;glow(x0,y0,35,'55,109,176',.5);
 for(let j=0;j<1850;j++){
  const p=r(),k=p**3*38+4,x=j<800?r()*w:x0+k*norm()*1.22,y=j<800?r()*h:y0+k*norm()-(x-x0)*.47;
  const bright=r()**5;
  c.fillStyle='rgba('+(j%6?'162,203,255':'255,211,145')+','+(.12+bright*.70)+')';c.beginPath();c.arc(x,y,.14+.57*bright,0,7);c.fill()
 }
 for(let j=0;j<21;j++){
  const x=w*(.29+r()*.69),y=h*r(),s=.3+r()**3;
  glow(x,y,s*6,'78,163,255',.68);glow(x,y,s*1.85,'255,251,250',1);
  c.fillStyle='#cfebff8c';c.fillRect(x-s*4,y-.3,s*8,.6);c.fillRect(x-.32,y-s*4.5,.64,s*9)
 }
 c.globalCompositeOperation='source-over'
}
function series(o){
 return [...o.track.filter(p=>Math.abs(log(p.t/o.age))>1e-8),{t:o.age,m:o.m}].sort((a,b)=>a.t-b.t)
}
function spark(i){
 if(!active)return;
 const g=ctx($('mini'+i));if(!g)return;
 const {c,w,h}=g,pts=series(active).filter(p=>Number.isFinite(p.m[i]));
 if(!pts.length)return;
 const vals=pts.map(p=>p.m[i]),lo=Math.min(...vals),hi=Math.max(...vals),x=t=>5+(w-10)*log(t)/log(13800),y=v=>h-8-(h-16)*(v-lo)/(hi-lo||1),col=PALETTE[i];
 c.beginPath();for(const p of pts)c.lineTo(x(p.t),y(p.m[i]));
 c.lineWidth=1.45;c.strokeStyle=col+'df';c.lineJoin='round';c.stroke();
 c.lineTo(w-5,h);c.lineTo(5,h);c.closePath();
 let fill=c.createLinearGradient(0,0,0,h);fill.addColorStop(0,col+'42');fill.addColorStop(1,col+'00');c.fillStyle=fill;c.fill();
 const px=x(active.age),py=y(active.m[i]);
 dot(c,px,py,5.2,col+'35');dot(c,px,py,2.8,col)
}
function dot(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function line(c,x,y,u,v,col,width=1){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function tickStep(range,n){let d=range/n,k=10**Math.floor(log(d));return [1,2,2.5,5,10].find(v=>v*k>=d)*k}
// Bounds remain in physical units. Both panels, the cursor and drag zoom share this mapping.
function horizontalAxis(a,b,left,right,scale='auto'){
 const width=right-left,logx=scale==='log'||(scale==='auto'&&b/a>3.5);
 const span=logx?log(b/a):b-a;
 const xx=x=>left+width*((logx?log(x/a):x-a)/span);
 const inv=x=>logx?a*(b/a)**((x-left)/width):a+span*(x-left)/width;
 return {logx,xx,inv}
}
function xTicks(a,b,num,logx){
 const vals=[];
 if(logx){
  const span=log(b/a),factor=span/num;
  for(let j=Math.floor(log(a));j<=Math.ceil(log(b));j++){
   const ns=factor>.69?[1]:factor>.37?[1,3]:factor>.20?[1,2,5]:[1,1.5,2,3,4,5,7];
   ns.forEach(m=>{const z=m*10**j;if(z>=a&&z<=b)vals.push(z)})
  }
  if(vals.length>=3)return vals;
  // On narrow log intervals use finer wavelength ticks, still positioned on the log axis.
  vals.length=0
 }
 const step=tickStep(b-a,num),first=Math.ceil(a/step);
 for(let i=0;i<=num;i++){
  const x=(first+i)*step;
  if(x>b)break;
  if(x>=a)vals.push(x)
 }
 return vals
}
function showScale(selector,logarithmic){
 const scale=logarithmic?'对数':'线性';
 const auto=selector.value==='auto'?'自动 · '+scale:'自动';
 if(selector.options[0].text!==auto)selector.options[0].text=auto;
 return scale
}
function yunit(){return mode==='l'?'Lλ  (erg s⁻¹ '+currentWaveUnit().symbol+'⁻¹)':mode==='n'?'Lν  (erg s⁻¹ Hz⁻¹)':'λLλ  (erg s⁻¹)'}
function spectrumRangeError([low,high],logy){
 const span=high-low;
 if(!Number.isFinite(span)||span<=0)return '请输入有效的光谱范围，上限须大于下限。';
 if(!logy&&low<0)return '线性光谱纵轴的下限不能为负。';
 if(span<Math.max(Number.MIN_VALUE*100,Math.max(Math.abs(low),Math.abs(high))*1e-12))
  return '上下限过于接近，请增大光谱范围。';
 return ''
}
// Log inputs are the displayed log10 coordinates. Linear inputs are full cgs values.
function fixedSpectrumAxis([low,high],logy,height){
 const span=high-low,step=tickStep(span,clamp(Math.round(height/47),3,9));
 const fraction=v=>((logy?(v>0?log(v):NaN):v)-low)/span;
 const ticks=[low,high],first=Math.ceil(low/step);
 for(let i=0;i<16&&Number.isFinite(first);i++){
  const tick=(first+i)*step;
  if(tick>=high)break;
  if(Math.min(tick-low,high-tick)/span*height>=19)ticks.push(tick)
 }
 const labels=ticks.map(t=>{
  const value=Number(t.toPrecision(12));
  const text=Math.abs(value)>=1e5||value!==0&&Math.abs(value)<1e-3?
   value.toExponential().replace('e+','e'):String(value);
  return [(t-low)/span,text]
 });
 return {fraction,labels}
}
function ratioRangeError([low,high],scale){
 if(!Number.isFinite(low)||!Number.isFinite(high)||low<0||low>=high)
  return '请输入非负的光度比范围，上限须大于下限。';
 if(scale==='log'&&low===0)return '对数轴需要正的下限，请先将光度比下限设为大于 0 的数。';
 if(high-low<Math.max(Number.MIN_VALUE*100,high*1e-12))
  return '上下限过于接近，请增大光度比范围。';
 return ''
}
// Bounds are always physical ratios, even when the display is logarithmic.
function ratioAxis(data,a,b,scale,height,limits=null){
 let min=1,max=1,positive=0,zeros=0;
 const [lower,upper]=limits||[0,Infinity];
 const manualLog=scale==='log'||(scale==='auto'&&lower>0&&upper/lower>30);
 let above=false,below=false,inside=false;
 data.values.forEach((r,i)=>{
  if(data.wave[i]<a||data.wave[i]>b||r===null)return;
  if(limits&&(!manualLog||r>0)){
   if(r<lower)below=true;
   else if(r>upper)above=true;
   else inside=true
  }
  if(r===0){zeros++;return}
  min=Math.min(min,r);max=Math.max(max,r);positive++
 });
 const [low,high]=limits||[zeros?0:min,max];
 const logarithmic=limits?manualLog:scale==='log'||(scale==='auto'&&low>0&&high/low>30);
 const convert=r=>r===null?NaN:logarithmic?(r>0?log(r):NaN):r;
 let lo=convert(logarithmic&&!limits?min:low),hi=convert(high);
 if(!limits&&hi-lo<.002){lo-=.001;hi+=.001}
 const span=hi-lo,pad=limits?0:span*.095;
 lo=logarithmic?lo-pad:Math.max(0,lo-pad);hi+=pad;
 const unity=lo<=convert(1)&&hi>=convert(1);
 const step=tickStep(span,clamp(Math.round(height/25),2,6));
 const ticks=[];
 if(limits)for(const r of limits)if(r!==1)ticks.push([r,String(r)]);
 const first=Math.ceil(lo/step);
 for(let k=0;k<12;k++){
  const i=first+k;
  if(!Number.isFinite(i)||i>Math.floor(hi/step))break;
  const v=i*step,r=logarithmic?10**v:v;
  if(limits&&Math.min(v-lo,hi-v)/(hi-lo)*height<16)continue;
  if(unity&&Math.abs(v-convert(1))/(hi-lo)*height<18)continue;
  const name=logarithmic&&Number.isInteger(v)&&Math.abs(v)>=2?'10'+sup(v):
   r>=1e4||r>0&&r<.001?r.toExponential(1).replace('.0e','e').replace('e+','e'):String(+r.toPrecision(5));
  if(!ticks.some(t=>t[1]===name)&&name!=='1')ticks.push([r,name])
 }
 return {logarithmic,ticks,unity,above,below,inside,valid:positive>0||(!logarithmic&&zeros>0),zeros,max,
  fraction:r=>(convert(r)-lo)/(hi-lo)}
}
function drawRatio(c,label,layout,data,hi){
 const {a,b,left,right,top,bottom,xx,grid,markers,small}=layout;
 const width=right-left,height=bottom-top,selector=$('ratioScale');
 const axis=ratioAxis(data,a,b,selector.value,height,ratioLimits);
 const y=r=>bottom-height*axis.fraction(r),one=clamp(y(1),top,bottom),mid=top-24;
 const scale=showScale(selector,axis.logarithmic);
 selector.style.top=mid+'px';
 const size=small?11:13;
 line(c,left,mid,left+16,mid,ratioColor,2);
 label('光度比  双星 / 单星',left+23,mid,ratioColor,'left',size+1,600,width-125);
 if(width>390&&axis.unity){
  c.setLineDash([5,4]);line(c,left+168,mid,left+190,mid,'#a6bbd2');c.setLineDash([]);
  label('R = 1',left+196,mid,'#b3c4da','left',size)
 }
 const note=ratioLimits?[axis.above?'▲ 高于上限':'',axis.below?'▼ 低于下限':''].filter(Boolean).join('   '):
  axis.max>1e4?'单星光度接近零时，比值可能很大':'';
 if(width>610&&note)label(note,right-122,mid,'#9fb3ce','right',12);
 if(hi)label(scale+'纵轴',right,mid,'#b3c4da','right',size);
 if(!axis.valid){
  label(axis.zeros?'比值为零，请切换线性纵轴':'该波段无有效光度比',(left+right)/2,top+height/2,'#b3c4da','center',size);
  return y
 }
 for(const [r,name] of axis.ticks){
  line(c,left,y(r),right,y(r),'#273449',.85);
  label(name,left-9,y(r),'#9dafc7','right',size,400,left-11)
 }
 for(const x of grid)line(c,x,top,x,bottom,'#223147',.8);
 c.setLineDash([4,5]);
 for(const x of markers)line(c,x,top,x,bottom,'#7c92b791');
 if(axis.unity){
  c.setLineDash([6,4]);line(c,left,one,right,one,'#b4c8de',1.15);
  if(!axis.ticks.some(([r])=>Math.abs(y(r)-one)<14))label('1',left-9,one,'#e0e9f8','right',size,600)
 }
 c.setLineDash([]);
 line(c,left,top,left,bottom,'#394962');line(c,left,bottom,right,bottom,'#394962');
 c.save();c.beginPath();c.rect(left,top,width,height);c.clip();
 const {path,fill}=clippedPaths(c,layout,data.wave,i=>axis.fraction(data.values[i]),one,ratioColor);
 c.fillStyle='#ffbe751b';c.fill(fill);
 c.lineJoin='round';c.lineCap='round';c.strokeStyle=ratioColor;c.lineWidth=1.65;c.stroke(path);
 c.restore();
 if(ratioLimits&&!axis.inside){
  const msg=axis.above&&axis.below?'范围内无采样点':axis.above?'全部高于上限':'全部低于下限';
  label(msg+'，可恢复自动范围',(left+right)/2,top+height/2,'#d8e5f5','center',size,500,width-12);
 }
 return y
}
// Draw only the visible segments, keeping the true values available for the cursor and CSV.
function clippedPaths(c,{a,b,left,right,top,bottom,xx},wave,fractionAt,baseline,color){
 const path=new Path2D(),fill=new Path2D(),height=bottom-top;
 let start=null,end=null,firstY;
 function append(x,v){
  if(start===null){start=x;firstY=v;path.moveTo(x,v);fill.moveTo(x,baseline)}
  else path.lineTo(x,v);
  fill.lineTo(x,v);end=x
 }
 function finish(){
  if(start===null)return;
  fill.lineTo(end,baseline);fill.closePath();
  if(start===end)dot(c,start,firstY,2,color);
  start=null
 }
 // Clip in chart coordinates before drawing. EUV values can be 10^35 times
 // the chosen scale. Clamping each point would create a false horizontal line.
 let prev=null,run=null,lastMarker=-Infinity;
 function markRun(){
  if(!run)return;
  const x=clamp((run.x+prev.x)/2,left+5,right-5),dir=run.side;
  if(x-lastMarker>=10){
   const edge=dir>0?top:bottom;
   c.beginPath();c.moveTo(x,edge);c.lineTo(x-4,edge+dir*6);c.lineTo(x+4,edge+dir*6);
   c.closePath();c.fillStyle=color;c.fill();lastMarker=x
  }
  run=null
 }
 for(let i=0;i<wave.length;i++){
  const wavelength=wave[i];
  if(wavelength<a||wavelength>b)continue;
  const f=fractionAt(i);
  if(Number.isNaN(f)){finish();markRun();prev=null;continue}
  const x=xx(wavelength),side=f>1?1:f<0?-1:0;
  if(prev&&prev.side!==side){
   const cross=direction=>{
    const edge=direction>0?1:0;
    const t=Number.isFinite(prev.f)?(edge-prev.f)/(f-prev.f):1;
    append(prev.x+t*(x-prev.x),edge?top:bottom)
   };
   if(prev.side){markRun();cross(prev.side)}
   if(side){cross(side);finish()}
  }
  if(!side)append(x,bottom-height*f);
  else if(!run)run={x,side};
  prev={x,f,side}
 }
 finish();markRun();
 return {path,fill}
}
function inPlot(g,p){
 return p.x>=g.left&&p.x<=g.right&&((p.y>=g.top&&p.y<=g.bottom)||
  (g.ratioTop!=null&&p.y>=g.ratioTop&&p.y<=g.axisBottom))
}
function draw(hi=false){
 if(!active)return;
 const g=ctx($('graph'),hi?3:undefined);if(!g)return;
 const {c,w,h}=g;if(w<80||h<96)return;
 const age=view==='age',small=w<600,logy=!age&&$('logy').checked,list=all();
 const limits=age?[1,13800]:bandLimits(list,band);
 if(!age&&zoom&&!list.some(o=>o.wave.some(x=>x>=zoom[0]&&x<=zoom[1])))zoom=null;
 const [a,b]=zoom||limits;
 const unit=currentWaveUnit();
 if(!age){
  const inputs=[$('waveMin'),$('waveMax')];
  if(!inputs.includes(document.activeElement)&&!hover){
   inputs.forEach((el,i)=>{el.value=fromAngstrom([a,b][i],unit)})
  }
  $('rangeCaption').textContent=waveInterval(a,b,unit);
  selectButtons('band',zoom?'custom':band);
 }
 const left=small?46:62,right=w-(small?12:21),top=small?32:38,axisBottom=h-(small?60:64);
 const ratioTop=ratioData?axisBottom-Math.round((axisBottom-top-48)*.36):null;
 const bottom=ratioData?ratioTop-48:axisBottom,ww=right-left,hh=bottom-top;
 const {logx,xx,inv}=horizontalAxis(a,b,left,right,age?'auto':$('waveScale').value);
 if(!age)showScale($('waveScale'),logx);
 const pts=list.map(o=>age?series(o).map(p=>[p.t,p.m[metric]]):o.wave.map((v,k)=>[v,spectralValue(v,o.flux[k],mode,unit.angstroms)]));
 const trans=y=>logy?(y>0?log(y):NaN):y;
 const bounds=age?null:displayedLimits();
 const fixed=bounds?fixedSpectrumAxis(bounds,logy,hh):null;
 let lo=Infinity,hiY=-Infinity;
 for(const curve of pts)for(let j=0;j<curve.length;j++){
  let [x,v]=curve[j];if(x<a||x>b)continue;
  let y=trans(v);if(!isFinite(y))continue;
  lo=Math.min(lo,y);hiY=Math.max(hiY,y)
 }
 const noLight=!isFinite(lo)||!isFinite(hiY);
 if(noLight&&!ratioData&&!fixed){geom=null;$('tip').hidden=true;
  c.textAlign='center';c.fillStyle='#a8bcd5';c.font='14px sans-serif';c.fillText('该波段无有效数值，请切换显示范围或坐标轴',w/2,h/2);$('undo').hidden=!zoom;return
 }
 const outside=fixed&&!noLight&&(hiY<bounds[0]||lo>bounds[1]);
 let div=1,py,yTicks=[];
 if(fixed){
  py=v=>bottom-hh*fixed.fraction(v);
  yTicks=fixed.labels.map(([f,txt])=>[bottom-hh*f,txt])
 }else{
  if(noLight){lo=0;hiY=1}
  if(!logy&&!age){div=10**Math.floor(log(hiY||1));lo=0;hiY/=div}
  if(hiY===lo){lo-=.05;hiY+=.05}
  const step=tickStep(hiY-lo,clamp(Math.round(hh/47),3,9));
  const y0=(!age&&!logy)?0:lo-(hiY-lo)*.083,y1=hiY+(hiY-lo)*.145;
  const yy=y=>bottom-hh*(y-y0)/(y1-y0);
  py=v=>yy(trans(v)/div);
  for(let t=Math.ceil(y0/step)*step;!noLight&&t<y1&&yTicks.length<20;t+=step)
   yTicks.push([yy(t),labelNumber(t,5)])
 }
 geom={left,right,top,bottom,ratioTop,axisBottom,inv,xx,py,pts,a,b};
 const label=(val,x,y,col='#97aac3',align='center',size=small?11.5:13,weight=400,maxWidth=w)=>{
  c.fillStyle=col;c.font=weight+' '+size+'px "Segoe UI",Arial,"Microsoft YaHei","DejaVu Sans","Noto Sans CJK SC",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(val,x,y,Math.max(1,maxWidth))
 };
 const frame=z>0?'观测波长':'静止系波长',factor=age?1:1+z;
 const ycaption=age?MET[metric][4]:(logy?'log₁₀ '+yunit():yunit())+(div!==1?'   × 10'+sup(Math.round(log(div))):'')+(z?' · 本征':'');
 label(ycaption,left-2,15,'#b3c4da','left',small?12:14);
 for(const [y,txt] of yTicks){
  line(c,left,y,right,y,'#273449',.85);
  label(txt,left-9,y,'#9dafc7','right',small?11:13,400,left-11)
 }
 const ticks=xTicks(a*factor,b*factor,Math.max(3,Math.floor(ww/(small?60:83))),logx);
 if(!age&&!logx&&ticks[0]>a*factor)ticks.unshift(a*factor);
 const grid=[],markers=[];
 let prev=-999;
 for(const t of ticks){
  const x=xx(t/factor);
  if(x-prev<(small?45:55))continue;
  grid.push(x);line(c,x,top,x,bottom,'#223147',.8);
  const text=age?labelNumber(t,3):waveTick(t,unit);
  const width=small?42:52;
  label(text,Math.min(x,w-width/2-2),axisBottom+23,'#97aac3','center',small?11.5:13,400,width);
  prev=x
 }
 line(c,left,top,left,bottom,'#394962');
 line(c,left,bottom,right,bottom,'#394962');
 if(!age){
  const bar=c.createLinearGradient(left,0,right,0);
  const stops=[[0,'#473489'],[912,'#6857de'],[1850,'#8550de'],[3300,'#8652ee'],[3800,'#6341e8'],[4300,'#4a71ff'],[4900,'#23d4fa'],[5350,'#5cea92'],[5850,'#f3eb55'],[6200,'#ff9d39'],[7000,'#fa4e4c'],[9000,'#af395d'],[13000,'#732a57'],[25000,'#4d254d']];
  function colorAt(x){
   let i=stops.findIndex(p=>p[0]>=x);if(i<=0)return stops.at(-1)[1];
   const [l,lo]=stops[i-1],[r,hi]=stops[i],t=(x-l)/(r-l);
   return 'rgb('+[1,3,5].map(k=>Math.round((1-t)*parseInt(lo.slice(k,k+2),16)+t*parseInt(hi.slice(k,k+2),16))).join(',')+')'
  }
  bar.addColorStop(0,colorAt(a));bar.addColorStop(1,colorAt(b));
  for(const [v,col] of stops)if(v>a&&v<b)bar.addColorStop((xx(v)-left)/ww,col);
  c.fillStyle=bar;c.fillRect(left,axisBottom+3,ww,5)
 }
 const xcap=age?'星族年龄 t  (Myr)':frame+' λ  ('+unit.symbol+')';
 label(xcap+(logx?'   ·   对数':age?'':'   ·   线性'),(left+right)/2,h-9,'#b3c4da','center',small?12:14);
 c.save();c.beginPath();c.rect(left,top,ww,hh);c.clip();
 if(!age&&$('lines').checked){
  let last=-999;
  const pri=(band==='all'||band==='main')&&!zoom?[228,504,912,1215.67,3646,6562.8,12818]:bandsInfo.map(p=>p[0]);
  for(const [v,tag] of bandsInfo){
   const x=xx(v);if(!pri.includes(v)||x-left<16||x>right-15||x-last<(small?39:52))continue;
   markers.push(x);c.setLineDash([4,5]);line(c,x,top+20,x,bottom,'#7c92b791');c.setLineDash([]);
   const name=tag||(!z?displayWave(v,unit):v===912?'Ly limit':'D4000');
   label(name,x,top+8,'#abbdd7','center',small?10.5:12.5);last=x
  }
 }
 const indexes=list.map((_,i)=>i).reverse();
 for(const i of indexes){
  const curve=pts[i],col=list[i].color;
  let path,fillPath;
  if(fixed){
   const clipped=clippedPaths(c,geom,list[i].wave,j=>fixed.fraction(curve[j][1]),bottom,col);
   path=clipped.path;fillPath=clipped.fill
  }else{
   path=new Path2D();
   let first=null,end=null,gap=true;
   for(const [x,v] of curve){
    const xp=xx(x),yp=py(v);
    if(!isFinite(yp)){gap=true;continue}
    if(gap){path.moveTo(xp,yp);if(first===null)first=xp;gap=false}else path.lineTo(xp,yp);
    end=xp
   }
   if(first===null)continue;
   if(!i){
    fillPath=new Path2D(path);fillPath.lineTo(end,bottom);fillPath.lineTo(first,bottom);fillPath.closePath()
   }
  }
  if(!i){
   const bg=c.createLinearGradient(0,top,0,bottom);
   bg.addColorStop(0,'#37d6f83b');bg.addColorStop(.66,'#229ed720');bg.addColorStop(1,'#2283d305');
   c.fillStyle=bg;c.fill(fillPath)
  }
  c.strokeStyle=col;c.lineJoin='round';c.lineCap='round';c.lineWidth=i?1.5:1.7;
  if(i)c.setLineDash([6,3]);
  c.stroke(path);c.setLineDash([]);
  if(age){const x=xx(list[i].age),y=py(list[i].m[metric]);if(isFinite(y)){dot(c,x,y,7,col+'44');dot(c,x,y,4,col);dot(c,x,y,2,'#fff')}}
 }
 c.restore();
 if(noLight||outside){
  const msg=noLight?'该波段无正光度，请切换线性纵轴':'光谱超出纵轴范围，请调整上下限或选择自动范围';
  label(msg,(left+right)/2,top+hh/2,'#d8e5f5','center',small?11:13,500,ww-12)
 }
 const ratioY=ratioData&&drawRatio(c,label,{a,b,left,right,top:ratioTop,bottom:axisBottom,xx,grid,markers,small},ratioData,hi);
 if(drag&&hover&&Math.abs(drag.x-hover.x)>4){
  const dx=clamp(hover.x,left,right)-drag.x;
  c.fillStyle='#61deff25';c.fillRect(drag.x,top,dx,hh);
  if(ratioData)c.fillRect(drag.x,ratioTop,dx,axisBottom-ratioTop)
 }
 $('undo').hidden=!zoom;
 $('tip').hidden=true;
 if(hover&&!drag&&!hi&&inPlot(geom,hover)){
   const x=inv(hover.x);
   const loc=curve=>{
    let l=0,r=curve.length-1;while(l<r){let m=(l+r)>>1;if(curve[m][0]<x)l=m+1;else r=m}
    if(l&&Math.abs(curve[l-1][0]-x)<Math.abs(curve[l][0]-x))l--;
    return l
   };
   const native=pts.find(curve=>x>=curve[0][0]&&x<=curve.at(-1)[0])||pts[0];
   let index=loc(native);
   if(ratioData&&native[index][0]<a)index++;
   if(ratioData&&native[index][0]>b)index--;
   const value=age?x:native[index][0],xp=xx(value);
   c.setLineDash([4,3]);line(c,xp,top,xp,bottom,'#accce4');
   if(ratioData)line(c,xp,ratioTop,xp,axisBottom,'#accce4');
   c.setLineDash([]);
   let tip='<strong>'+(age?atAge(value):displayWave(value*factor,unit)+(z?' · 静止 '+displayWave(value,unit):''))+'</strong>';
   if(age)tip+=MET[metric][0];else tip+=yunit();
   list.forEach((o,i)=>{
    const inside=value>=o.wave[0]&&value<=o.wave.at(-1);
    const v=age?synth(o,value,false).m[metric]:inside?pts[i][ratioData?index:loc(pts[i])][1]:NaN,yp=py(v);
    if(isFinite(yp)&&yp>=top&&yp<=bottom){dot(c,xp,yp,5,o.color);dot(c,xp,yp,2.5,'#0b1729')}
    const flag=fixed&&yp<top?'▲ ':fixed&&yp>bottom?'▼ ':'';
    tip+='<div class="tiprow"><b style="color:'+o.color+'">'+(i?'对比 '+i:'当前')+' · '+(o.id[0]==='b'?modelOf(o).library+' ':modelOf(o).qual+' ')+modelOf(o).short+'</b><span>'+flag+(age?fmt(v):inside?v.toExponential(3):'无覆盖')+'</span></div>'
   });
   if(ratioData){
    const ratio=ratioData.values[index],yp=ratioY(ratio);
    if(Number.isFinite(yp)&&yp>=ratioTop&&yp<=axisBottom){
     dot(c,xp,yp,5,ratioColor);dot(c,xp,yp,2.5,'#0b1729')
    }
    const valueText=ratio===null?'无定义':ratio>=1e5||ratio>0&&ratio<.001?ratio.toExponential(4):Number(ratio.toPrecision(5));
    const flag=yp<ratioTop?'▲ ':yp>axisBottom?'▼ ':'';
    tip+='<div class="tiprow" style="color:'+ratioColor+'"><b>光度比 · 双星 / 单星</b><span>'+flag+valueText+'</span></div>'
   }
   const el=$('tip');el.innerHTML=tip;el.hidden=false;
   el.style.left=clamp(xp+16+el.offsetWidth>w?xp-el.offsetWidth-15:xp+16,0,w-el.offsetWidth)+'px';
   el.style.top=clamp(hover.y-el.offsetHeight/2,2,h-el.offsetHeight-1)+'px'
 }
}
const graph=$('graph');
function position(e){const r=graph.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
graph.onpointermove=e=>{if(busy||!geom)return;hover=position(e);draw()};
graph.onpointerleave=()=>{if(!drag){hover=null;draw()}};
graph.onpointerdown=e=>{
 if(busy||!geom||e.button!==0)return;
 const p=position(e),g=geom;
 if(!inPlot(g,p))return;
 graph.setPointerCapture(e.pointerId);drag=p;hover=p;
};
graph.onpointerup=e=>{
 if(!drag||!geom)return;
 const p=position(e),g=geom,dx=Math.abs(p.x-drag.x),l=clamp(Math.min(drag.x,p.x),g.left,g.right),r=clamp(Math.max(drag.x,p.x),g.left,g.right);
 drag=null;
 if(dx>9){
  const a=g.inv(l),b=g.inv(r);
  if(g.pts.some(curve=>curve.filter(([x])=>x>=a&&x<=b).length>=2))zoom=[a,b];else notify('请多选一些波长或年龄采样点');
  hover=null
 }else if(view==='age'){s.age=+clamp(g.inv(p.x),1,13800).toFixed(2);refresh();return}
 else hover=p;
 draw()
};
graph.onpointercancel=()=>{hover=drag=null;draw()};
graph.ondblclick=$('undo').onclick=()=>{zoom=null;hover=null;draw()};
graph.onkeydown=e=>{
 if(!geom||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();
 const g=geom;hover={x:clamp((hover?.x||g.left)+(e.key==='ArrowLeft'?-3:3),g.left,g.right),y:(g.bottom+g.top)/2};draw()
};
function give(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
function save(type){
 const evolution=ratioData&&(type==='pic'||type==='ratio')?'binary_over_single':modelOf(active).evolution;
 const list=all(),base='SPS_'+nameOf(active)+'_'+(active.id[0]==='b'?modelOf(active).library:'v2.2.1_'+evolution)+'_'+modelOf(active).imf+'_Z'+metalOf(active)+'_'+active.age+'Myr_';
 if(type==='pic'){
  hover=null;draw(true);
  const w=graph.width,h=graph.height,cvs=document.createElement('canvas');
  cvs.width=Math.max(w+120,1480);cvs.height=h+260+list.length*62;
  const c=cvs.getContext('2d');c.fillStyle='#101929';c.fillRect(0,0,cvs.width,cvs.height);
  c.fillStyle='#eff5ff';c.font='bold 52px Arial';c.fillText('SPS Lab   /   '+(view==='age'?'星族演化':ratioData?'光谱能量分布与光度比':'光谱能量分布'),60,85);
  c.font='38px Arial';list.forEach((o,i)=>{c.fillStyle=o.color;c.fillText(info(o),60,158+i*62,cvs.width-120)});
  c.drawImage(graph,(cvs.width-w)/2,160+list.length*62);
  c.fillStyle='#b0c4d8';c.font='32px Arial';c.fillText('Intrinsic stellar emission   ·   '+(view==='age'?'Age evolution':'Wavelength shift z = '+z),60,cvs.height-40);
  cvs.toBlob(b=>give(b,base+view+'.png'),'image/png');draw();return
 }
 const unit=currentWaveUnit();
 const suffix=(type==='spec'||type==='ratio')&&unit!==waveUnits.A?'_'+unit.csv:'';
 give(new Blob([exportCSV(type,list,z,unit)],{type:'text/csv;charset=utf-8'}),base+type+suffix+'.csv')
}
function exportCSV(type,list,z,unit=waveUnits.A){
 const cols=['series','model','IMF','SFH','Z','log10_Mformed_Msun','selected_age_Myr','wavelength_redshift','model_version','IMF_lower_Msun','IMF_upper_Msun','IMF_alpha2_broken','spectral_library','IMF_alpha_single','evolution'];
 const root=(o,i)=>[i,nameOf(o),modelOf(o).imf,o.sf==='s'?'SSP':'constant_SFR',metalOf(o),o.mass,o.age,z,modelOf(o).source,0.1,modelOf(o).limit,modelOf(o).slope??'',libraries[modelOf(o).library].title,modelOf(o).single??'',modelOf(o).evolution];
 const out=[];
 const waveCols=['lambda_rest_'+unit.csv,'lambda_obs_'+unit.csv];
 const densityCol='Llambda_erg_s-1_'+unit.csv+'-1';
 const wavelengths=x=>[unit===waveUnits.A?x:fromAngstrom(x,unit,15),fromAngstrom(x*(1+z),unit,15)];
 const density=(x,f)=>spectralValue(x,f,'l',unit.angstroms);
 if(type==='ratio'){
  const pair=ratioSpectrum(list);
  if(!pair)throw Error('光度比需要同参数的 BPASS 双星和单星光谱');
  const {bin,sin,wave,values}=pair;
  const meta=root(bin,0).slice(1,-1);
  out.push([...cols.slice(1,-1),...waveCols,'binary_'+densityCol,'single_'+densityCol,'Llambda_binary_over_single']);
  wave.forEach((x,i)=>out.push([...meta,...wavelengths(x),density(x,bin.flux[i]),density(x,sin.flux[i]),values[i]??'']))
 }else if(type==='spec'){
  out.push([...cols,...waveCols,densityCol,'Lnu_erg_s-1_Hz-1','lambda_Llambda_erg_s-1']);
  list.forEach((o,i)=>o.wave.forEach((x,j)=>out.push([...root(o,i),...wavelengths(x),density(x,o.flux[j]),spectralValue(x,o.flux[j],'n'),x*o.flux[j]])))
 }else{
  out.push([...cols,'age_Myr',...MET.map(x=>x[5])]);
  list.forEach((o,i)=>(type==='info'?[{t:o.age,m:o.m}]:series(o)).forEach(p=>out.push([...root(o,i),p.t,...p.m.map(v=>isFinite(v)?v:'')])))
 }
 return out.map(a=>a.join(',')).join('\r\n')+'\r\n'
}
const ro=new ResizeObserver(()=>{sky();if(active){hover=null;draw();for(let i=0;i<4;i++)spark(i)}});
ro.observe($('plot'));ro.observe($('stars'));ro.observe($('mini0'));sky();refresh();
