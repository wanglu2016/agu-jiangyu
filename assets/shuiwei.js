(() => {
'use strict';
const $ = id => document.getElementById(id);
const data = window.SHUIWEI;
if (!data) {
  $('loading').textContent = '数据未能载入，请刷新页面重试。';
  return;
}
const indicators = {
  level:  {name:'标准海平面', label:'沪深市值 / GDP', unit:'%', color:'ocean', cuts:[40,55,70,85]},
  margin: {name:'盈利海平面', label:'净利润 / GDP', unit:'%', color:'leaf', cuts:[2,3,3.5,4]},
  pe:     {name:'估值水位', label:'沪深市值 / 净利润', unit:' 倍', color:'ochre', cuts:[14,18,22,30]},
  tr:     {name:'股东回报指数', label:'', unit:'', color:'red'}
};
const keys = Object.keys(indicators);
const terms = [1,3,5];
const fmt = (v,n=1) => Number.isFinite(v) ? v.toFixed(n) : '—';
const pct = v => Number.isFinite(v) ? (v>0?'+':v<0?'−':'') + fmt(Math.abs(v)*100)+'%' : '—';
const cls = v => v>0 ? 'up' : v<0 ? 'down' : '';
const number = v => Math.round(v).toLocaleString('zh-CN');
const money = v => v==null ? '缺数' : v<10000 ? number(v)+' 亿元' : fmt(v/10000,2)+' 万亿元';
const label = (k,v) => v==null ? '—' : fmt(v,k==='margin'?2:1)+indicators[k].unit;
const capText = r => r.cap===null ? '缺数' : (r.approx?'约 ':'')+money(r.cap);
const labelDate = s => +s.slice(0,4)+' 年'+(annual()?'末':' '+Number(s.slice(5))+' 月末');
const short = s => annual() ? s.slice(0,4) : s.replace('-','.');
const choice = (id,v) => $(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.v===String(v)));
const link = (url, name) => '<a href="'+url+'" rel="noopener noreferrer" target="_blank">'+name+' ↗</a>';
const range = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
const state = {frequency:'annual', mode:'total', metric:'level', horizon:5, compare:5, group:-1, disjoint:false};
const annual = () => state.frequency==='annual';
const type = () => state.mode==='total'?'累计':'年化';
let rows, selected, stats, points=[], geometry;
for (const series of [data.annual,data.monthly]) {
  series.forEach((r,i)=>{
    const net = data.profits[r.fy].net;
    Object.assign(r, {i,net,level:r.cap==null?null:r.cap/r.gdp*100,margin:net/r.gdp*100,pe:r.cap==null?null:r.cap/net});
  });
}
function result(gross,h) {
  return state.mode==='total' ? gross-1 : gross**(1/h)-1;
}
function future(r,h) {
  const t=rows[r.i+(annual()?1:12)*h];
  if (!t) return null;
  const gross=t.tr/r.tr;
  return {t, gross, rate:result(gross,h)};
}
function share() {
  const hash=new URLSearchParams({view:state.frequency,at:rows[selected].date,years:state.horizon,
    by:state.metric,mode:state.mode,spaced:+state.disjoint,compare:state.compare,group:state.group});
  try { history.replaceState(null,'','#'+hash); } catch (_) { /* 本地文件可继续操作 */ }
}
function restore() {
  const p=new URLSearchParams(location.hash.slice(1));
  if(p.get('view')==='monthly') state.frequency='monthly';
  if(p.get('mode')==='cagr') state.mode='cagr';
  if(keys.slice(0,3).includes(p.get('by'))) state.metric=p.get('by');
  if(terms.includes(+p.get('years'))) state.horizon=+p.get('years');
  if(terms.includes(+p.get('compare'))) state.compare=+p.get('compare');
  if(/^[0-4]$/.test(p.get('group'))) state.group=+p.get('group');
  state.disjoint=p.get('spaced')==='1';
  $('disjoint').checked=state.disjoint;
  return p.get('at');
}
function changeSeries(at) {
  rows=data[state.frequency];
  choice('frequency',state.frequency);
  selected=rows.findIndex(r=>r.date===at);
  if(selected<0) selected=annual()?7:rows.length-1;
  $('date').innerHTML=rows.map(r=>'<option value="'+r.i+'">'+labelDate(r.date)+'</option>').join('');
  $('scrub').max=rows.length-1;
  const quick=annual()?['2007-12','2008-12','2014-12','2020-12']:['2015-05','2018-12','2021-02','2024-09'];
  quick.push(rows.at(-1).date);
  $('quick').innerHTML=quick.map((s,i)=>'<button data-v="'+s+'">'+(i===quick.length-1?'最新':short(s))+'</button>').join('');
  $('values').innerHTML=keys.map(k=>{
    const d=indicators[k];
    return '<div class="measure" style="--c:var(--'+d.color+')"><b>'+d.name+'</b><strong id="v-'+k+'"></strong><small>'+
      (k==='tr'?short(rows[0].date)+(annual()?' 年末':'')+' = 100':d.label)+'</small></div>';
  }).join('');
  $('compare').value=state.compare;
  $('compare').previousElementSibling.textContent=annual()?'同一段时间，三种算法':'市值增长与股东回报';
  drawCurves();
  refreshStudy();
  pick(selected);
}

function svg(w,h,contents) {
  return '<svg width="100%" height="100%" viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+contents+'</svg>';
}
function line(x1,y1,x2,y2,stroke='var(--grid)',attrs=''){
  return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" '+attrs+'/>';
}
function txt(x,y,t,anchor='middle',fill='var(--dim)'){
  return '<text x="'+x+'" y="'+y+'" fill="'+fill+'" text-anchor="'+anchor+'">'+t+'</text>';
}
function dot(x,y,r,fill,stroke='var(--sheet)',width=1.3){
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
}
function drawCurves(){
  const w=$('plot').clientWidth, h=$('plot').clientHeight;
  if(!w || !h) return;
  const tiny=w<360, rowH=(h-24)/4, left=6, right=w-(tiny?31:47);
  const x=i=>left+(right-left)*i/(rows.length-1);
  const axis=annual() ? (tiny?[0,10,20,25]:[0,5,10,15,20,25])
                      : rows.filter((r,i)=>i===0 || i===rows.length-1 || (r.date.endsWith('-01') &&
                         (tiny?[2018,2022]:[2016,2019,2022,2025]).includes(+r.date.slice(0,4)))).map(r=>r.i);
  let body='';
  const coords={};
  for(const i of axis){
    body+=line(x(i),0,x(i),rowH*4,'var(--grid)','stroke-dasharray="2 4"');
    body+=txt(x(i),rowH*4+17,rows[i].date.slice(0,4),i===0?'start':'middle');
  }
  keys.forEach((k,j)=>{
    const d=indicators[k],color='var(--'+d.color+')',top=j*rowH,bottom=top+rowH;
    const values=rows.map(r=>r[k]).filter(Number.isFinite);
    const step=k==='margin'?0.5:k==='level'?10:k==='pe'?5:25;
    const low=Math.floor(Math.min(...values)/step)*step;
    const high=Math.ceil(Math.max(...values)/step)*step;
    const y=v=>bottom-9-(v-low)/(high-low)*(rowH-20);
    coords[k]=y;
    const mark=v=>v+(d.unit==='%'?'%':'');
    body+=line(-4,top,w,top)+line(left,y((low+high)/2),right,y((low+high)/2),'var(--grid)','stroke-dasharray="3 4"');
    body+=txt(w,y(high)+4,mark(high),'end')+txt(w,y(low)+3,mark(low),'end');
    body+='<defs><linearGradient id="fill-'+k+'" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".21"/><stop offset="100%" stop-color="'+color+'" stop-opacity=".025"/></linearGradient></defs>';
    let path=[],first=0,last=0;
    const flush=()=>{
      if(!path.length) return;
      const curve='M'+path.join(' L');
      body+='<path d="'+curve+' L'+last+' '+(bottom-3)+' L'+first+' '+(bottom-3)+' Z" fill="url(#fill-'+k+')"/>';
      body+='<path d="'+curve+'" fill="none" stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(tiny?1.6:2.1)+'"/>';
      path=[];
    };
    rows.forEach(r=>{
      if(r[k]===null){flush();return;}
      if(!path.length) first=x(r.i);
      last=x(r.i);path.push(last.toFixed(2)+' '+y(r[k]).toFixed(2));
    });
    flush();
    if(annual()) for(const r of rows) body+=dot(x(r.i),y(r[k]),tiny?1.6:2.55,color,'var(--sheet)',.8);
  });
  body+=line(-4,rowH*4,w,rowH*4);
  geometry={w,h,x,left,right,rowH,coords};
  $('paths').innerHTML=svg(w,h,body);
  $('scrub').style.width='calc(100% - '+(w-right-9)+'px)';
  crosshair();
}
function crosshair(){
  if(!geometry)return;
  const {w,h,x,rowH,coords}=geometry, r=rows[selected];
  const left=x(selected);
  let content=line(left,0,left,rowH*4,'var(--ink)','stroke-opacity=".76" stroke-width="1.2"');
  for (const k of keys) if(r[k]!=null){
    const y=coords[k](r[k]), c='var(--'+indicators[k].color+')';
    content+=dot(left,y,6.2,'var(--sheet)',c,1.8)+dot(left,y,3.1,c,'none',0);
  }
  $('cross').innerHTML=svg(w,h,content);
}
function pick(i,save=true){
  selected=range(i,0,rows.length-1);
  const r=rows[selected];
  $('date').value=selected; $('scrub').value=selected;
  $('scrub').setAttribute('aria-valuetext',labelDate(r.date));
  $('prev').disabled=!selected; $('next').disabled=selected===rows.length-1;
  choice('quick',r.date);
  for(const k of keys) $('v-'+k).textContent=(r.approx && r.cap!=null && (k==='level'||k==='pe')?'≈':'')+label(k,r[k]);
  crosshair();
  $('when').textContent=labelDate(r.date);
  $('buy').textContent='投入 1 万元，按指数每'+(annual()?'年':'月')+'调仓，分红再投';
  $('retLabel').textContent=type()+'回报';
  $('returns').innerHTML=terms.map(h=>{
    const f=future(r,h);
    return '<tr><td>'+h+' 年</td>'+(f?'<td class="'+cls(f.rate)+'">'+pct(f.rate)+'</td><td>'+number(10000*f.gross)+' <span>元</span></td>':
      '<td>—</td><td><span>未满 '+h+' 年</span></td>')+'</tr>';
  }).join('');
  compare();
  const eq='<span style="color:var(--ocean)">标准海平面</span><i>≈</i><span style="color:var(--leaf)">盈利海平面</span><i>×</i><span style="color:var(--ochre)">估值水位</span>';
  $('identity').innerHTML=eq+'<b>'+(r.cap==null?'市值缺数':fmt(r.level,2)+'% <i>≈</i> '+fmt(r.margin,2)+'% <i>×</i> '+fmt(r.pe,2)+' 倍')+'</b>';
  const scope=annual()?'年末复盘用 '+r.fy+' 年全年利润和 GDP，两项在次年才公布。':
    '月末用 '+r.fy+' 年报和截至 '+r.through+' 的四季 GDP，历史数据含修订。';
  const precision=r.cap==null?'上海月报数值异常，市值和估值留空。':r.approx?'市值由沪深两所数据近似合计。':'';
  $('basis').textContent=scope+precision+'四图各用独立刻度。股东回报为税费前模拟值，退市按最后可得复权价结算。';
  audit(r);
  if(points.length) highlightPoint();
  if(save) share();
}
function compare(){
  const r=rows[selected], h=state.compare, f=future(r,h);
  if (!f){
    $('compareRows').innerHTML='';
    $('compareNote').textContent='数据截至 '+labelDate(rows.at(-1).date)+'。这个起点还没有满 '+h+' 年的结果，可把时间轴向前移。';
    if(r.level!=null){
      const b=document.createElement('button');
      b.className='peer';b.textContent='看相同水位区间的历史回报 ↓';
      b.onclick=()=>{
        state.horizon=state.compare;state.metric='level';
        state.group=indicators.level.cuts.filter(v=>r.level>=v).length;
        const requested=state.group;
        refreshStudy();
        if(state.group!==requested){
          $('tip').textContent='这个区间没有符合条件的起点，图中显示全部样本。';
        }
        $('study').scrollIntoView({block:'start'});
      };
      $('compareRows').append(b);
    }
    return;
  }
  const lines=[['老公司市值',result(f.t.land/r.land,h),'dim'],['股东回报指数',f.rate,'red']];
  if(annual()) lines.push(['原组合持有',result(r.fixed[h].gross,h),'ocean']);
  const extent=Math.max(...lines.map(l=>Math.abs(l[1])),1e-6);
  $('compareRows').innerHTML=lines.map(([name,v,c])=>'<div class="compareLine"><span>'+name+'</span><div class="mark"><i style="--color:var(--'+c+');width:'+50*Math.abs(v)/extent+'%;left:'+(v<0?50+50*v/extent:50)+'%"></i></div><b>'+pct(v)+'</b></div>').join('');
  const gone=annual()?r.fixed[h].exited:rows.slice(selected,f.t.i).reduce((s,x)=>s+x.exited,0);
  $('compareNote').textContent='截至 '+labelDate(f.t.date)+'，显示'+type()+'变化。'+(annual()?'原组合只买起点的 '+number(r.fixed[h].count)+' 家，其中 '+gone+' 家中途退出，退出款留作现金。':'逐月调仓期间有 '+gone+' 家退出。原组合不调仓的对照见年末视图。');
}
function audit(r){
  const p=data.profits[r.fy],u=data.gdpUrls;
  const source=Array.isArray(r.source)?link(r.source[0],'上海')+link(r.source[1],'深圳'):link(r.source,'市值来源');
  const detail=p.n?'收录 '+number(p.n)+' / '+number(p.total)+' 家，其中亏损 '+number(p.losses)+' 家，覆盖图中市值 '+fmt(p.coverage,2)+'%。':
             r.fy===2005?'截至 4 月 28 日披露的 1,343 家。':r.fy<2007?'早期上市公司净利润汇总。':'按年报披露统计，可能含次年新股。';
  const sourceGDP=annual()?u[r.fy===2025?2:r.fy===2024?1:0]:u[3];
  $('audit').innerHTML='<div><strong>沪深市值　'+capText(r)+'</strong>同日地图市值 '+money(r.mapCap)+'，含境外股份按 A 股价折算的部分。<br>'+source+'</div>'+
  '<div><strong>'+r.fy+' 年'+(r.fy>=2007?'归母':'')+'净利润　'+money(r.net)+'</strong>'+detail+'<br>'+link(p.source || 'https://github.com/wanglu2016/agu-jiangyu/blob/main/tools/make_quality.py',p.source?'年报汇总':'年报提取方法')+'</div>'+
  '<div><strong>名义 GDP　'+money(r.gdp)+'</strong>'+(annual()?r.fy+' 年全年，按现价计算。':'截至 '+r.through+' 的连续四季。市值取 '+r.day+' 收盘。')+'<br>'+link(sourceGDP,'GDP 来源')+(r.through==='2026Q3'?link(u[4],'统计局核对'):'')+'</div>';
}

// 先在整个时间轴上抽取不重叠窗口，再分组，以免同一窗口被不同区间重复使用。
function makeStats(){
  const k=state.metric, h=state.horizon, d=indicators[k];
  const all=[];
  for(const r of rows){
    const f=future(r,h);
    if(!f || r[k]==null) continue;
    const bin=d.cuts.filter(v=>r[k]>=v).length;
    all.push({...f,r,bin,x:r[k]});
  }
  const spaced=[];
  for(const a of all) if(!spaced.length || a.r.i>=spaced.at(-1).t.i) spaced.push(a);
  const pool=state.disjoint?spaced:all;
  const groups=d.cuts.concat(Infinity).map((high,i)=>{
    const low=d.cuts[i-1],unit=d.unit.trim();
    let name=i===0?'＜'+high+unit:i===d.cuts.length?'≥'+low+unit:low+'–'+high+unit;
    return {name,i,items:pool.filter(a=>a.bin===i)};
  });
  groups.push({name:'全部起点',i:-1,items:pool});
  if(!groups.find(g=>g.i===state.group)?.items.length) state.group=-1;
  const current=groups.find(g=>g.i===state.group);
  return {k,h,d,all,spaced,pool,groups,current};
}
function refreshStudy(){
  choice('metric',state.metric);
  choice('horizon',state.horizon);
  choice('mode',state.mode);
  stats=makeStats();
  const {h,d,pool,all,spaced,groups,current}=stats;
  $('bandName').textContent=d.name;
  $('groups').innerHTML=groups.map(({name,i,items})=>{
    const n=items.length;
    const values=items.map(a=>a.rate).sort((a,b)=>a-b);
    const median=n?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null;
    const positive=n?Math.round(100*values.filter(v=>v>0).length/n)+'%':'—';
    const on=i===state.group;
    return '<tr class="'+(on?'chosen':!n?'empty':'')+'" data-bin="'+i+'"><td><button '+(n?'':'disabled')+' aria-pressed="'+on+'">'+name+'</button></td><td>'+n+'</td><td>'+positive+'</td><td class="'+cls(median)+'">'+pct(median)+'</td></tr>';
  }).join('');
  $('ytitle').textContent='↑ '+h+' 年'+type()+'回报';
  $('xtitle').textContent=d.name+' →';
  $('independence').textContent='有 '+all.length+' 个起点走满 '+h+' 年，去掉持有期重叠后只剩 '+spaced.length+' 段。'+
    (state.disjoint?'当前仅显示这 '+pool.length+' 段，从 '+short(pool[0].r.date)+' 起依次选取。':'相邻起点常共享同一段行情。')+
    '即使持有期错开，也可能属于同一轮牛熊。'+(annual()?'年末盈利与 GDP 为事后数据。':'月末 GDP 有历史修订。');
  $('sampleSummary').textContent='查看'+(current.i<0?'全部':current.name+' 的')+' '+current.items.length+' 个起点';
  $('detailHead').innerHTML='<tr><th>起点</th><th>标准海平面</th><th>盈利海平面</th><th>估值水位</th><th>终点</th><th>'+h+' 年'+type()+'回报</th><th>1 万元变成</th></tr>';
  $('detailBody').innerHTML=current.items.map(a=>'<tr><td><button data-at="'+a.r.i+'">'+short(a.r.date)+' ↗</button></td>'+
    keys.slice(0,3).map(k=>'<td>'+(a.r.approx&&a.r.cap!=null&&k!=='margin'?'≈':'')+label(k,a.r[k])+'</td>').join('')+
    '<td>'+short(a.t.date)+'</td><td class="'+cls(a.rate)+'">'+pct(a.rate)+'</td><td>'+number(a.gross*10000)+' 元</td></tr>').join('');
  drawScatter();
  share();
}

function ticks(max,steps){
  const interval=max/steps, factor=10**Math.floor(Math.log10(interval));
  return [1,1.5,2,2.5,3,4,5,6,8,10].find(q=>q*factor>=interval)*factor;
}
function drawScatter(){
  if(!stats)return;
  const {d,pool}=stats;
  const w=$('scatter').clientWidth,h=$('scatter').clientHeight;
  if(w<1 || !pool.length)return;
  const l=w<400?40:52,r=w-19,t=13,b=h-29;
  const X=pool.map(a=>a.x),Y=pool.map(a=>a.rate*100);
  const dx=ticks(Math.max(1,Math.max(...X)-Math.min(...X)),w<400?4:6);
  const dy=ticks(Math.max(1,Math.max(0,...Y)-Math.min(0,...Y)),5);
  const x0=Math.floor(Math.min(...X)/dx)*dx, x1=Math.max(x0+dx,Math.ceil(Math.max(...X)/dx)*dx);
  const y0=Math.floor(Math.min(0,...Y)/dy)*dy, y1=Math.max(y0+dy,Math.ceil(Math.max(0,...Y)/dy)*dy);
  const x=v=>l+(v-x0)/(x1-x0)*(r-l),y=v=>b-(v-y0)/(y1-y0)*(b-t);
  let base='';
  for(let i=0;i<=(x1-x0)/dx+.01;i++){
    const a=x0+dx*i;
    base+=line(x(a),t,x(a),b)+txt(x(a),b+18,+a.toFixed(2)+d.unit.trim());
  }
  for(let i=0;i<=(y1-y0)/dy+.01;i++){
    const a=y0+dy*i;
    base+=line(l,y(a),r,y(a),Math.abs(a)<1e-5?'var(--dim)':'var(--grid)')+txt(l-6,y(a)+4,+a.toFixed(2)+'%','end');
  }
  const k=state.group;
  if(k>=0){
    const a=Math.max(l,x(d.cuts[k-1]??x0)),c=Math.min(r,x(d.cuts[k]??x1));
    base+='<rect x="'+a+'" y="'+t+'" width="'+(c-a)+'" height="'+(b-t)+'" fill="var(--'+d.color+')" opacity=".09"/>';
  }
  points=pool.map(a=>({...a,cx:x(a.x),cy:y(a.rate*100),active:k<0||k===a.bin}));
  for (const a of points) base+=dot(a.cx,a.cy,annual()?4.8:3.7,
    a.active?'var(--'+d.color+')':'var(--line)','var(--sheet)',.65);
  $('scatter').innerHTML=svg(w,h,base+'<g id="ring"></g>');
  highlightPoint();
}
function highlightPoint(a){
  if(!$('ring'))return;
  const {k,h,current}=stats;
  if(!a)a=points.find(p=>p.r.i===selected && p.active);
  $('ring').innerHTML=a?dot(a.cx,a.cy,6.5,'var(--sheet)','var(--red)',2)+dot(a.cx,a.cy,3.2,'var(--red)','none',0):'';
  $('tip').textContent=a?short(a.r.date)+' → '+short(a.t.date)+'　'+label(k,a.x)+' 出发，'+h+' 年'+type()+' '+pct(a.rate):
     current.name+' · '+current.items.length+' 个起点，点选可回看';
}
function nearest(e){
  const rect=$('scatter').getBoundingClientRect();
  let distance=e.pointerType==='mouse'?14:23,chosen;
  for(const a of points){
    if(!a.active) continue;
    const dist=Math.hypot(a.cx+rect.left-e.clientX,a.cy+rect.top-e.clientY);
    if(dist<=distance){chosen=a;distance=dist;}
  }
  return chosen;
}
function go(i){
  pick(i);
  $('start').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function download(){
  const {h,current}=stats;
  const fields=['起点','终点','持有年数','调仓频率','分组指标','选定区间','不重叠','沪深市值_亿元','市值口径','GDP_亿元','GDP截至','利润财年','净利润_亿元','标准海平面_%','盈利海平面_%','估值_倍','起点指数','终点指数','累计回报_%','年化回报_%','期末金额_元','老公司市值累计变化_%','原组合累计回报_%','市值出处'];
  const asNum=v=>v==null?'':+v.toFixed(6);
  const lines=current.items.map(({r,t,gross})=>[r.date,t.date,h,annual()?'年':'月',stats.d.name,current.name,state.disjoint?'是':'否',
    r.cap,r.cap==null?'缺数':r.approx?'分所合计约值':'沪深统计',r.gdp,r.through,r.fy,r.net,asNum(r.level),asNum(r.margin),asNum(r.pe),
    r.tr,t.tr,asNum((gross-1)*100),asNum((gross**(1/h)-1)*100),Math.round(gross*10000),asNum((t.land/r.land-1)*100),
    annual()?asNum((r.fixed[h].gross-1)*100):'', [r.source].flat().join(' ')]);
  const csv=[fields,...lines].map(arr=>arr.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  a.download='水位与回报-'+(annual()?'年末':'月末')+'-'+stats.d.name+'-'+h+'年.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function action(id,fn){
  $(id).addEventListener('click',e=>{
    const b=e.target.closest('button[data-v]');
    if(b) fn(b.dataset.v);
  });
}
const remembered={annual:'2007-12',monthly:'2026-10'};
action('frequency',v=>{
  if(v===state.frequency)return;
  remembered[state.frequency]=rows[selected].date;
  state.frequency=v;state.group=-1;
  changeSeries(remembered[v]);
});
action('quick',v=>pick(rows.findIndex(r=>r.date===v)));
action('mode',v=>{state.mode=v;refreshStudy();pick(selected);});
action('metric',v=>{state.metric=v;state.group=-1;refreshStudy();});
action('horizon',v=>{state.horizon=+v;state.compare=+v;$('compare').value=v;refreshStudy();compare();});
$('disjoint').onchange=e=>{state.disjoint=e.target.checked;refreshStudy();};
$('compare').onchange=e=>{state.compare=+e.target.value;compare();share();};
$('groups').onclick=e=>{
  const tr=e.target.closest('tr[data-bin]');
  if(!tr || tr.classList.contains('empty'))return;
  const bin=+tr.dataset.bin;
  state.group=state.group===bin?-1:bin;
  refreshStudy();
};
$('detailBody').onclick=e=>{const button=e.target.closest('[data-at]');if(button)go(+button.dataset.at);};
$('scatter').onpointermove=e=>highlightPoint(nearest(e));
$('scatter').onpointerleave=()=>highlightPoint();
$('scatter').onclick=e=>{const a=nearest(e);if(a)go(a.r.i);};
$('export').onclick=download;
$('date').onchange=e=>pick(+e.target.value);
$('prev').onclick=()=>pick(selected-1);
$('next').onclick=()=>pick(selected+1);
$('scrub').oninput=e=>pick(+e.target.value,false);
$('scrub').onchange=share;
function fromPointer(e){
  const {left,right}=geometry;
  const x=e.clientX-$('plot').getBoundingClientRect().left;
  const i=Math.round(range((x-left)/(right-left),0,1)*(rows.length-1));
  if(i!==selected)pick(i,false);
}
$('plot').onpointerdown=e=>{
  if(e.button!==0)return;
  $('plot').setPointerCapture(e.pointerId);
  fromPointer(e);
};
$('plot').onpointermove=e=>{if($('plot').hasPointerCapture(e.pointerId))fromPointer(e);};
$('plot').onlostpointercapture=share;
$('toTop').onclick=e=>{e.preventDefault();$('start').scrollIntoView({block:'start'});};
const at=restore();
$('loading').hidden=true;
$('app').hidden=false;
changeSeries(at);
const watch=new ResizeObserver(()=>{drawCurves();drawScatter();});
watch.observe($('plot'));watch.observe($('scatter'));
})();
