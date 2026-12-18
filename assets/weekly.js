(() => {
'use strict';
const $ = id => document.getElementById(id);
const {weeks, base, checks, year, november, sinceOctober} = window.WEEKLY;
const last = weeks.length - 1, end = weeks[last];
const fmt = n => n.toFixed(2), pct = n => fmt(n)+'%', money = n => fmt(n/10000);
const signed = n => (n<0?'−':n>0?'+':'') + fmt(Math.abs(n));
const tone = n => n>0?'up':n<0?'down':'';
const md = day => +day.slice(5,7)+'月'+ +day.slice(8)+'日';
const mapLevel = w => w.cap/w.gdp*100, exLevel = w => (w.sh+w.sz)/w.ttm*100;
let mode = 'map', selected = last, series, high, low, middle, x, y, width;
const byDate = d => weeks.find(w => w.day===d);
const point = d => '<button data-day="'+d+'">'+md(d)+'</button>';
const table = (id, labels, data) => {
  $(id).innerHTML = '<thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+
    data.map(row=>'<tr>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody>';
};
$('period').textContent = '近 52 周 · '+weeks[0].day+' 至 '+end.day;
$('dates').innerHTML = weeks.map((w,i)=>'<option value="'+i+'">'+(w.day || w.friday+' 休市')+'</option>').join('');
function calculate(){
  const isMap = mode==='map', value = isMap?mapLevel:exLevel;
  let prev=base;
  series=weeks.map((w,i)=>{
    const r={i,w,prev,v:value(w.day?w:prev),change:w.day?value(w)-value(prev):null};
    if(w.day)prev=w;
    return r;
  });
  const sorted=series.filter(r=>r.w.day).sort((a,b)=>a.v-b.v);
  low=sorted[0]; high=sorted[sorted.length-1]; middle=sorted[Math.floor(sorted.length/2)].v;
  const current=series[last], rank=sorted.indexOf(current)+1;
  const stat=(label,v,caption,c='')=>'<div><span>'+label+'</span><b class="'+c+'">'+v+'</b><small>'+caption+'</small></div>';
  $('stats').innerHTML=stat('最新海平面',pct(current.v),md(end.day)+' 收盘')+
    stat('较上周 · 百分点',signed(current.change),md(current.prev.day)+' 起',tone(current.change))+
    stat('52 周 · 百分点',signed(current.v-value(base)),'起点 '+pct(value(base)),tone(current.v-value(base)))+
    stat('有交易周中位数',pct(middle),'最新为 '+sorted.length+' 周中第 '+rank+' 低');
  $('definition').textContent=isMap?'地图口径按 A 股价格计入全部股本，GDP 沿用原图的年度插值，2026 年为推算值。':'交易所口径用沪市主板 A 股、科创板和深市股票总值，GDP 每季更新一次。';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  draw();
}
function draw(){
  const svg=$('lines'), h=svg.clientHeight;
  width=svg.clientWidth;
  const left=52, right=width-13, top=32, bottom=h-112, zero=h-57;
  const floor=Math.floor((low.v-0.6)/5)*5, ceil=Math.ceil((high.v+0.6)/5)*5;
  x=i=>left+(right-left)*i/last;
  y=v=>bottom-(bottom-top)*(v-floor)/(ceil-floor);
  const barScale=28/Math.max(...series.map(r=>Math.abs(r.change)));
  const text=(a,b,v,anchor='start',cls='')=>'<text class="'+cls+'" x="'+a+'" y="'+b+'" text-anchor="'+anchor+'">'+v+'</text>';
  const line=(a,b,c,d,style='')=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="var(--grid)" '+style+'/>';
  let out='<defs><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--ocean)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--ocean)" stop-opacity=".025"/></linearGradient></defs>';
  for(let t=floor;t<=ceil;t+=5) out+=line(left,y(t),right,y(t))+text(left-10,y(t)+4,t+'%','end');
  const curve=series.map(r=>x(r.i)+','+y(r.v)).join(' ');
  out+='<polygon points="'+left+','+bottom+' '+curve+' '+right+','+bottom+'" fill="url(#water)"/>';
  out+=line(left,y(middle),right,y(middle),'style="stroke:var(--ochre)" stroke-dasharray="4 4"');
  out+=text(right,16,'虚线 · 中位数 '+pct(middle),'end');
  out+='<polyline points="'+curve+'" fill="none" stroke="var(--ocean)" stroke-width="2.1" stroke-linejoin="round"/>';
  out+=line(left,zero,right,zero)+text(left-10,zero-4,'周变动','end')+text(left-10,zero+12,'百分点','end');
  const bw=Math.min(12,(right-left)/last*.68);
  for(const {w,v,i,change} of series){
    if(!w.day) out+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="var(--sheet)" stroke="var(--ocean)" stroke-width="1.8"/>';
    else {
      const size=Math.max(.8,Math.abs(change)*barScale);
      out+='<rect x="'+(x(i)-bw/2)+'" y="'+(change>0?zero-size:zero)+'" width="'+bw+'" height="'+size+'" rx="1" fill="var(--'+tone(change)+')" opacity=".84"/>';
    }
  }
  for(const r of [high,low]){
    const a=x(r.i),b=y(r.v),anchor=a>right-70?'end':a<left+65?'start':'middle';
    out+='<circle cx="'+a+'" cy="'+b+'" r="3.7" fill="var(--ocean)"/>'+text(a,b+(r===high?-10:18),pct(r.v),anchor,'pin');
  }
  const ticks=width<500?[0,13,26,39,51]:[0,6,12,18,24,30,36,42,47,51];
  ticks.forEach(i=>{const d=weeks[i].day||weeks[i].friday;
    out+=text(x(i),h-7,d.slice(5).replace('-','/'),i===0?'start':i===last?'end':'middle');});
  svg.innerHTML=out+'<g id="marker"></g>';
  select(selected);
}
function select(i){
  selected=Math.max(0,Math.min(last,i));
  const {w,v,prev,change}=series[selected], a=x(selected), b=y(v);
  $('marker').insertAdjacentHTML('beforeend','<text class="pin" x="1" y="16">'+(w.day?md(w.day)+' · '+pct(v):'春节休市')+'</text>');
  const map=mode==='map';
  $('marker').innerHTML='<path d="M'+a+' 26V'+($('lines').clientHeight-22)+'" stroke="var(--sub)" opacity=".7" stroke-dasharray="3 3"/><circle cx="'+a+'" cy="'+b+'" r="5" fill="var(--sheet)" stroke="var(--ochre)" stroke-width="2.6"/>';
  $('dates').value=$('slider').value=selected;
  $('slider').setAttribute('aria-valuetext',w.day?w.day+' 海平面 '+pct(v):w.friday+' 休市');
  $('prev').disabled=selected===0; $('next').disabled=selected===last;
  $('weekTitle').textContent=(w.day?w.day+' 收盘 · 与 '+prev.day+' 比较':w.friday+' 当周休市')+'　'+(map?'地图口径':'交易所口径');
  const metric=(label,v,unit='',c='')=>'<div><span>'+label+'</span><b class="'+c+'">'+v+'</b><small>'+unit+'</small></div>';
  const r=w.day?w:prev;
  $('week').innerHTML=metric('海平面',pct(v))+metric('周变动',w.day?signed(change):'—','百分点',tone(change))+
    metric('沪深总市值',money(map?r.cap:r.sh+r.sz),'万亿元')+metric(map?'近一年 GDP（估）':'四季 GDP 至 '+r.through,money(map?r.gdp:r.ttm),'万亿元');
  $('explain').textContent=!w.day?'沿用 '+prev.day+' 的读数，本周没有新的收盘价。':map?
    '两周都有记录的 '+w.common.toLocaleString('zh-CN')+' 家公司中，'+(w.up/w.common*100).toFixed(1)+'% 市值上升，市值变动中位数为 '+signed(w.median)+'%。名单进出使总市值净变化 '+Math.round(w.added-w.removed).toLocaleString('zh-CN',{signDisplay:'exceptZero'})+' 亿元。':
    '沪市 '+money(w.sh)+' 万亿元，深市 '+money(w.sz)+' 万亿元。'+(w.ttm===prev.ttm?'本周 GDP 分母与上周相同。':'本周更新了 GDP 分母，沿用上周分母时水位为 '+pct((w.sh+w.sz)/prev.ttm*100)+'。');
}
function jumpTo(day){
  const i=weeks.findIndex(w=>w.day===day);
  if(i<0)return;
  selected=i; mode='map'; calculate();
  $('chart').scrollIntoView({block:'start'});
  $('slider').focus({preventScroll:true});
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;calculate();});
$('prev').onclick=()=>select(selected-1); $('next').onclick=()=>select(selected+1);
$('hi').onclick=()=>select(high.i); $('lo').onclick=()=>select(low.i); $('now').onclick=()=>select(last);
$('dates').onchange=$('slider').oninput=e=>select(+e.target.value);
const choose=e=>{
  const i=Math.round((e.clientX-$('lines').getBoundingClientRect().left-x(0))/(x(1)-x(0)));
  if(i!==selected)select(i);
};
$('graph').onpointerdown=e=>{$('graph').setPointerCapture(e.pointerId);choose(e);};
$('graph').onpointermove=e=>{if(e.buttons || e.pointerType==='mouse')choose(e);};
document.addEventListener('click',e=>{if(e.target.dataset.day)jumpTo(e.target.dataset.day);});
new ResizeObserver(draw).observe($('graph'));
calculate();

const july=byDate('2026-07-31'), prior=byDate('2026-07-24'), oct=byDate('2026-10-30'), lowNov=byDate('2026-11-20');
const article=(tag,title,body)=>'<article><h3><small>'+tag+'</small>'+title+'</h3><div>'+body+'</div></article>';
const fixed=end.cap/base.gdp*100;
$('stories').innerHTML=
  article('01　月末会漏掉什么','只看月末，11 月是上涨的',
    '<p>'+point(oct.day)+'的水位是 '+pct(mapLevel(oct))+'。用同一批数据算到 11 月 30 日，是 '+pct(mapLevel(november))+'。把两个点一连，正好跨过了这 52 周里最低的一次收盘。</p>'+
    '<p>'+point(lowNov.day)+'，水位降到 <b>'+pct(mapLevel(lowNov))+'</b>。那一周，'+lowNov.common+' 家可比公司里有 '+lowNov.down+' 家市值缩水，全部可比公司的市值降幅中位数为 '+pct(-lowNov.median)+'。月底再看，连这场下跌的方向都看不出来了。</p>')+
  article('02　新增的市值','一家公司，解释了一周九成的增量',
    '<p>从'+point(prior.day)+'到'+point(july.day)+'，沪深总市值增加 <b>'+money(july.cap-prior.cap)+' 万亿元</b>。7 月 27 日上市的<a href="https://www.sse.com.cn/disclosure/announcement/listing/ipo/c/c_20260724_10826610.shtml">长鑫科技</a>，周末市值就有 '+money(july.largestCap)+' 万亿元，占这笔增量的 '+pct(july.largestCap/(july.cap-prior.cap)*100)+'。</p>'+
    '<p>把两家新进公司都拿掉，原有 '+july.common+' 家合计只增加 '+Math.round(july.stay).toLocaleString('zh-CN')+' 亿元。假如你在前一个周五就买下整张地图，这 '+money(july.largestCap)+' 万亿元不会记在你的账户上。</p>')+
  article('03　同样的总量','总市值回到原处，哪些公司回去了？',
    '<p>10 月 30 日和'+point(end.day)+'，全图分别是 '+money(oct.cap)+' 和 '+money(end.cap)+' 万亿元。相隔七周，两个上百万亿元的数，只差约 <b>'+Math.round(Math.abs(oct.cap-end.cap))+' 亿元</b>。</p>'+
    '<p>逐家核对，'+sinceOctober.common+' 家里有 '+sinceOctober.down+' 家市值低于 10 月末，变动中位数为 '+signed(sinceOctober.median)+'%。市值增加的公司合计多了 '+money(sinceOctober.gains)+' 万亿元，市值减少的公司合计少了 '+money(sinceOctober.losses)+' 万亿元。再计入名单进出，两边几乎抵消。</p>')+
  article('04　分母也在变化','水位下降，多少来自市值缩水？',
    '<p>从 2025 年 12 月 19 日算起，水位从 '+pct(mapLevel(base))+' 降到 '+pct(mapLevel(end))+'。先把 GDP 固定在起点，只换掉市值，水位会降到 '+pct(fixed)+'，下降 '+fmt(mapLevel(base)-fixed)+' 个百分点。再换成期末估算的 GDP，水位又降了 <b>'+fmt(fixed-mapLevel(end))+' 个百分点</b>。</p>'+
    '<p>按这个顺序拆开，分母的影响还大一些。同期两端都有记录的 '+year.common+' 家公司，市值变动中位数为 '+signed(year.median)+'%。判断身处什么水位和判断手中公司的处境，需要分开看。</p>');
const diffs=checks.map(c=>{
  const w=byDate(c.day);
  return [c.day,money(w.cap),money(c.monthlyMap),signed((w.cap/c.monthlyMap-1)*100)+'%',money(w.sh+w.sz),money(c.monthlyExchange),signed(w.sh+w.sz-c.monthlyExchange)];
});
$('checkText').textContent='下列 7 天既是周末收盘，也是月末收盘。金额单位为万亿元，最后一列为亿元。逐股汇总与原月图最大相对差约 1.09%。交易所周图用日报，月图的沪市数保留两位万亿元，差额在舍入范围内。';
table('checks',['收盘日','周图市值','原月图市值','相对差','交易所周图','交易所月图','差额（亿）'],diffs);
table('records',['收盘日','地图水位','交易所水位','地图市值（万亿）','交易所市值（万亿）','市值上升占比','变动中位数'],
  weeks.slice().reverse().map(w=>w.day?['<button data-day="'+w.day+'">'+w.day+'</button>',pct(mapLevel(w)),pct(exLevel(w)),money(w.cap),money(w.sh+w.sz),pct(w.up/w.common*100),signed(w.median)+'%']:[w.friday,'休市','—','—','—','—','—']));
$('download').onclick=()=>{
  const fields=['周五','收盘日','地图水位%','周变动(百分点)','交易所水位%','周变动(百分点)','全图市值(亿元)','插值GDP(亿元)','沪市(亿元)','深市(亿元)','四季GDP(亿元)','截止季度','公司数','可比数','市值上升家数','市值下降家数','市值变动中位数%','可比公司市值变化(亿元)','新进市值(亿元)','退出市值(亿元)'];
  const rows=series.map(({w,prev})=>w.day?[w.friday,w.day,fmt(mapLevel(w)),fmt(mapLevel(w)-mapLevel(prev)),fmt(exLevel(w)),fmt(exLevel(w)-exLevel(prev)),w.cap,w.gdp,w.sh,w.sz,w.ttm,w.through,w.n,w.common,w.up,w.down,w.median,w.stay,w.added,w.removed]:[w.friday,'休市',...Array(fields.length-2).fill('')]);
  const csv=[fields,...rows].map(r=>r.join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download='每周海平面-'+end.day+'.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
})();
