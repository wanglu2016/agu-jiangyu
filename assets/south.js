(() => {
'use strict';
const $ = id => document.getElementById(id);
const n = (v,d=0) => v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const sign = (v,d=0) => (v>0?'+':'')+n(v,d);
const pct = (v,d=2) => n(v,d)+'%';
const tone = v => v<0?'down':v>0?'up':'';
const iso = i => String(i).replace(/(....)(..)(..)/,'$1-$2-$3');
const day = d => Date.parse(d)/86400000;
const sum = (a,key) => a.reduce((s,r)=>s+r[key],0);
const last = a => a[a.length-1];
const option = (k,s) => '<option value="'+k+'">'+s+'</option>';
const stat = (label,val,unit,note,cls='') => '<div class="stat"><span>'+label+'</span><b class="'+cls+'">'+val+'<em>'+unit+'</em></b><small>'+note+'</small></div>';
const row = (label,val) => '<div class="row"><span>'+label+'</span><b>'+val+'</b></div>';
const csv = (name,rows) => {
  const a = document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='南向资金-'+name+'.csv';
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
const table = (id,heads,body) => {
  $(id).innerHTML='<thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody>';
};
const switcher = (id,change) => {
  const group=Array.from($(id).children);
  group.forEach((btn,i)=>btn.onclick=()=>{
    group.forEach(b=>b.setAttribute('aria-pressed',b===btn)); change(i);
  });
};
let accumulated=0;
const rows = SOUTH.rows.map(([dt,b,s,h,index,p,cash])=>{
  const d=iso(dt), net=(b-s)/10000;
  accumulated+=net;
  return {d,t:day(d),buy:b/10000,sell:s/10000,sh:h/10000,sz:(b-s-h)/10000,net,
    hsi:index/100,price:p/100,div:cash/100,acc:accumulated,trade:!!(b+s)};
});
const trades = rows.filter(r=>r.trade);
const latest=last(trades);
const reports = SOUTH.reports.map(([end,close,hold,cap,participation],i)=>{
  const prev=SOUTH.reports[i-1],start=prev?prev[0]:trades[0].d;
  const data=rows.filter(r=>(prev?r.d>start:r.d>=start)&&r.d<=end);
  const opening=prev?prev[2]:0,net=sum(data,'net'),price=last(data).price;
  const timeCapital=(opening*(day(end)-day(start))+data.reduce((s,r)=>s+r.net*(day(end)-r.t),0))/365;
  const priorCap=prev?prev[3]:SOUTH.priorCap;
  return {end,close,hold,opening,cap,priorCap,participation,net,data,price,timeCapital,
    year:end.slice(0,4),label:end.endsWith('12-31')?end.slice(0,4):end.slice(0,7).replace('-','.'),
    share:hold/cap*100,inflow:net/priorCap*100,change:hold-opening-net};
});
const L=reports.length-1;
$('asof').textContent='静态快照。港股通成交从 '+trades[0].d+' 至 '+latest.d+'，共 '+n(trades.length)+' 个成交日。组合账本截至 '+reports[L].end+'。此后净买卖仍可查看，暂无同期持仓数据，不外推盈亏。';
$('ticker').innerHTML='<span>'+latest.d+'　净'+(latest.net<0?'卖出':'买入')+'<strong class="'+tone(latest.net)+'">'+n(Math.abs(latest.net),2)+'</strong>亿港元</span><br><span>开通以来净买入 '+n(latest.acc/10000,2)+' 万亿港元　↓</span>';

// The same external cash flows fund both portfolios. Dividends stay in cash.
function replay(begin,end,yieldRate){
  const opening=reports[begin].opening;
  const start=begin?reports[begin-1].end:trades[0].d;
  let units=begin?opening/reports[begin-1].price:0, dividends=0, cost=opening, model=0, exposure=0;
  const ledger=[], flows=[{t:day(start),net:opening}];
  for(const r of reports.slice(begin,end+1)){
    for(const x of r.data){
      dividends+=units*x.div;
      if(!x.trade) continue;
      units+=x.net/x.price;
      cost+=x.net;
      flows.push(x);
    }
    exposure+=r.timeCapital;
    model+=r.timeCapital*yieldRate/100;
    const fund=units*r.price;
    ledger.push({...r,cost,dividends,fund,model,exposure,
      raw:r.hold-cost,adjusted:r.hold+model-cost,reference:fund+dividends-cost});
  }
  return {ledger,flows,opening,start};
}
function annualized(flows,end,future){
  const t=day(end);
  if(t-flows[0].t<365) return '不足一年';
  const balance = rate => flows.reduce((s,x)=>s+x.net*Math.pow(1+rate,(t-x.t)/365),0)-future;
  let lo=-.95,hi=5;
  if(balance(lo)>0||balance(hi)<0) return '—';
  for(let i=0;i<45;i++){
    const mid=(lo+hi)/2;
    if(balance(mid)>0) hi=mid; else lo=mid;
  }
  return pct(100*(lo+hi)/2);
}

const colors=['var(--ocean)','var(--ochre)','var(--dim)','var(--red)'];
const line=(x,y,x2,y2,c='var(--grid)',w=1,extra='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
const label=(x,y,s,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const dot=(x,y,c,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="var(--sheet)" stroke-width="1.6"/>`;
const path=(points,c,w=2.4,dashed=false)=>`<polyline fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dashed?'stroke-dasharray="5 5"':''} points="${points.join(' ')}"/>`;
function scale(values,top,bottom,zero=true,steps=4){
  const low=Math.min(...values,zero?0:Infinity),high=Math.max(...values,zero?0:-Infinity);
  const raw=(high-low||1)/steps, power=10**Math.floor(Math.log10(raw));
  const inc=[1,1.5,2,2.5,3,4,5,6,8,10].find(i=>i*power>=raw)*power;
  const floor=Math.floor(low/inc),ceil=Math.max(floor+1,Math.ceil(high/inc));
  return {y:v=>bottom-(v/inc-floor)/(ceil-floor)*(bottom-top),
    ticks:Array.from({length:ceil-floor+1},(_,i)=>(floor+i)*inc)};
}
function grid(scale,l,r){
  return scale.ticks.map(v=>line(l,scale.y(v),r,scale.y(v),v?'var(--grid)':'var(--dim)')+label(l-7,scale.y(v)+4,n(v,Number.isInteger(v)?0:1),'end')).join('');
}
function listenToPlot(id,choose){
  const box=$(id);
  function point(e){
    const b=box.getBoundingClientRect();
    const f=(e.clientX-b.left-Number(box.dataset.left))/(b.width-Number(box.dataset.left)-Number(box.dataset.right));
    choose(Math.max(0,Math.min(1,f)));
  }
  box.onpointerdown=point;
  box.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)point(e)};
}
const setBounds=(id,left,right)=>{ $(id).dataset.left=left; $(id).dataset.right=right; };
let begin=0,end=L,mode=0,yearIndex=L,book;
$('from').innerHTML=reports.map((r,i)=>option(i,i?r.year+' 年初':'开通日')).join('');
$('to').innerHTML=reports.map((r,i)=>option(i,r.label+(i===L?' 末':' 年末'))).join('');
function period(a,b){
  begin=a;end=b;yearIndex=b-a;
  $('from').value=a;$('to').value=b;
  document.querySelectorAll('.presets [data-span]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.span===[a,b].join(',')));
  renderBook();
}
$('from').onchange=e=>period(+e.target.value,Math.max(end,+e.target.value));
$('to').onchange=e=>period(Math.min(begin,+e.target.value),+e.target.value);
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-span]');
  if(!el) return;
  period(...el.dataset.span.split(',').map(Number));
  if(!el.closest('.presets')){
    $('rate').value=0;renderBook();$('book').scrollIntoView();
  }
});
switcher('which',i=>{mode=i;drawBook()});
$('rate').oninput=()=>renderBook();
$('zero').onclick=()=>{$('rate').value=0;renderBook()};
$('scrubYear').oninput=e=>{yearIndex=+e.target.value;drawBook()};
listenToPlot('plotMain',f=>{
  const i=Math.max(0,Math.round(f*book.ledger.length)-1);
  if(i!==yearIndex){yearIndex=i;drawBook()}
});
function renderBook(){
  const rate=+$('rate').value;
  book=replay(begin,end,rate);
  const {ledger,opening,flows}=book, r=last(ledger),gap=r.fund+r.dividends-r.hold;
  $('rateText').textContent=pct(rate,1);
  $('stats').innerHTML=stat('期初持仓',n(opening),'亿',begin?reports[begin-1].end:'2014-11-17 开通')+
    stat('期间净买入',n(r.cost-opening),'亿',n(flows.length-1)+' 个成交日')+
    stat('期末持仓',n(r.hold),'亿',r.end,'teal')+
    stat('南向账面差额',sign(r.raw,Math.abs(r.raw)<10?1:0),'亿','港元 · 未加现金股息',tone(r.raw));
  $('compare').innerHTML=row('基金期末市值',n(r.fund)+' 亿')+
    row('均不计股息，南向'+(r.hold>=r.fund?'多':'少'),n(Math.abs(r.hold-r.fund),Math.abs(r.hold-r.fund)<10?1:0)+' 亿')+
    row('基金累计现金派息',n(r.dividends)+' 亿')+
    row('基金扣除本金后',sign(r.reference,Math.abs(r.reference)<10?1:0)+' 亿')+row('基金含息年化',annualized(flows,r.end,r.fund+r.dividends));
  $('threshold').innerHTML=gap>0?'南向累计收息多少，能打平基金？<b>约 '+n(gap,Math.abs(gap)<10?1:0)+' 亿港元</b><span>按资金占用时间折算，约需每年收息 '+pct(gap/r.exposure*100)+'。</span>':
    '南向未计股息，已高于基金含息总额<b>约 '+n(-gap)+' 亿港元</b><span>按期末市值与成交额估算。</span>';
  const lead=r.adjusted-r.reference;
  $('estimate').innerHTML=(rate?'按假设加回约 '+n(r.model)+' 亿股息':'暂按南向未收股息计算')+'，南向扣除本金后为 <b>'+sign(r.adjusted,Math.abs(r.adjusted)<10?1:0)+' 亿</b>，比含息基金'+(lead>=0?'多':'少')+' <b>'+n(Math.abs(lead))+' 亿</b>。<br>南向情景年化 <b>'+annualized(flows,r.end,r.hold+r.model)+'</b>。这是试算，实际股息未知。';
  table('compareTable',['截至','本金¹','南向市值','账面差额','假设收息','基金市值','基金派息','情景差距²'],ledger.map(q=>[q.label,n(q.cost),n(q.hold),sign(q.raw,Math.abs(q.raw)<10?1:0),n(q.model),n(q.fund),n(q.dividends),sign(q.adjusted-q.reference)]));
  $('compareTable').createCaption().textContent='单位为亿港元。¹ 期初持仓加累计净买入。² 南向含假设股息减基金含息。';
  drawBook();
}
function drawBook(){
  const {ledger,opening}=book, count=ledger.length;
  const svg=$('chart'),w=svg.clientWidth,h=svg.clientHeight,l=w<450?48:58,r=w-27;
  const x=i=>l+(r-l)*i/count;
  setBounds('plotMain',l,w-r);
  const scenario=+$('rate').value>0;
  const names=mode?['南向持仓','基金含息','本金']:['南向未计股息','基金含息','盈亏平衡'];
  if(scenario)names.push('南向假设含息');
  $('plotTitle').textContent=mode?'期末总额':'扣掉本金后';
  $('legend').innerHTML=names.map((s,i)=>'<span style="--c:'+colors[i]+'">'+s+'</span>').join('')+'　亿港元';
  const sets=ledger.map(q=>[mode?q.hold:q.raw,mode?q.fund+q.dividends:q.reference,mode?q.cost:0,...(scenario?[mode?q.hold+q.model:q.adjusted]:[])]);
  sets.unshift(names.map(()=>mode?opening:0));
  const sc=scale(sets.flat(),14,h-30), y=sc.y;
  let s=grid(sc,l,r);
  const ix=yearIndex+1;
  s+=line(x(ix),12,x(ix),h-30,'var(--dim)',1,'stroke-dasharray="3 4"');
  const skip=Math.ceil(count/Math.max(1,Math.floor((r-l)/53)));
  sets.forEach((q,i)=>{
    if((count-i)%skip===0&&i>0) s+=label(x(i),h-7,ledger[i-1].label);
  });
  for(const k of [2,1,0,3]){
    if(k>=names.length)continue;
    s+=path(sets.map((q,i)=>x(i)+','+y(q[k])),colors[k],k===0?3:k===2?1.4:2.1,k>=2);
    if(k!==2)sets.forEach((q,i)=>{if(i)s+=dot(x(i),y(q[k]),colors[k],ix===i?5.5:3.3)});
  }
  svg.innerHTML=s;
  const a=sets[ix];
  $('point').innerHTML='<b>'+ledger[yearIndex].end+'</b>'+names.map((name,k)=>k===2&&!mode?'':'<span>'+name+' '+(mode?n(a[k]):sign(a[k],Math.abs(a[k])<10?1:0))+'</span>').join('');
  $('scrubYear').max=count-1;$('scrubYear').value=yearIndex;$('scrubYear').disabled=count===1;
}

// Calendar buckets, including the incomplete latest period.
function bucket(x,f){
  if(f===1){
    const date=new Date(x.d);
    date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    return date.toISOString().slice(0,10);
  }
  return x.d.slice(0,[10,10,7,4][f]);
}
function aggregate(f){
  const groups=[];
  for(const x of trades){
    const key=bucket(x,f);
    if(!groups.length||last(groups).key!==key)groups.push({key,first:x.d,buy:0,sell:0,net:0,sh:0,sz:0,count:0});
    const g=last(groups);
    for(const k of ['buy','sell','net','sh','sz'])g[k]+=x[k];
    g.count++;g.end=x.d;g.hsi=x.hsi;g.acc=x.acc;
  }
  return groups;
}
let topKey="hsi",freq=0,series=[],cur=0,offset=0,visible=[];
function windowAt(i){
  const maxBars=[60,52,series.length,30][freq];
  const count=freq===2?series.length:Math.min(series.length,maxBars,$('bars').clientWidth<480?30:80);
  offset=Math.min(series.length-count,Math.max(0,i-Math.floor(count/2)));
  visible=series.slice(offset,offset+count);
}
function jump(i,recenter=true){
  cur=Math.min(series.length-1,Math.max(i,0));
  if(recenter||cur<offset||cur>=offset+visible.length)windowAt(cur);
  drawFlow();
}
function changeFreq(f){
  const anchor=series[cur]?.end??latest.d;
  freq=f;series=aggregate(f);
  $('min').textContent=series.some(q=>q.net<0)?'最大净卖':'最小净买';
  $('when').innerHTML=series.map((q,i)=>option(i,f===1?q.key+' 当周':q.key)).reverse().join('');
  $('scrubFlow').max=series.length-1;
  const i=series.findIndex(q=>q.end>=anchor);
  jump(i<0?series.length-1:i);
}
switcher('freq',changeFreq);
switcher('lineMode',i=>{topKey=i?'acc':'hsi';drawFlow()});
$('when').onchange=e=>jump(+e.target.value);
$('scrubFlow').oninput=e=>jump(+e.target.value);
$('back').onclick=()=>jump(cur-1,false);
$('forward').onclick=()=>jump(cur+1,false);
$('last').onclick=()=>jump(series.length-1);
for(const [id,fn] of [['max',Math.max],['min',Math.min]]){
  $(id).onclick=()=>{
    const peak=fn(...series.map(q=>q.net));jump(series.findIndex(q=>q.net===peak));
  };
}
listenToPlot('plotFlow',f=>{
  const i=offset+Math.min(visible.length-1,Math.floor(f*visible.length));
  if(i!==cur)jump(i,false);
});
function drawFlow(){
  const a=series[cur],svg=$('bars'),w=svg.clientWidth,h=svg.clientHeight;
  const l=w<450?48:58,r=w-15,step=(r-l)/visible.length,x=i=>l+step*(i+.5);
  const split=Math.floor(h*.42);
  setBounds('plotFlow',l,w-r);
  svg.setAttribute('aria-label',(topKey==='hsi'?'恒指点位':'累计净买入，亿港元')+'与同期南向净买卖');
  const hi=scale(visible.map(q=>q[topKey]),12,split-15,false,2);
  const lo=scale(visible.map(q=>q.net),split+17,h-28,true,3);
  let s=grid(hi,l,r)+grid(lo,l,r)+path(visible.map((q,i)=>x(i)+','+hi.y(q[topKey])),colors[0],2);
  const pick=cur-offset;
  s+=line(x(pick),7,x(pick),h-27,'var(--dim)',1,'stroke-dasharray="3 4"')+dot(x(pick),hi.y(a[topKey]),colors[0],5);
  const skip=Math.max(1,Math.ceil(76/step)),bw=Math.min(step*.7,46);
  visible.forEach((q,i)=>{
    const y=lo.y(q.net),base=lo.y(0);
    const col=q.net>=0?'var(--up)':'var(--down)';
    s+='<rect x="'+(x(i)-bw/2)+'" y="'+Math.min(y,base)+'" width="'+bw+'" height="'+Math.abs(y-base)+'" fill="'+col+'" opacity="'+(i===pick?1:.72)+'" rx="1"/>';
    if((visible.length-1-i)%skip===0)s+=label(x(i),h-7,freq<2?q.key.slice(5):q.key,i===visible.length-1?'end':'middle');
  });
  svg.innerHTML=s;
  $('when').value=cur;$('scrubFlow').value=cur;
  $('back').disabled=cur===0;$('forward').disabled=cur===series.length-1;
  $('extent').textContent=visible[0].first+' — '+last(visible).end;
  const metric=(k,v,note)=>stat(k,sign(v,2),'',note,tone(v));
  $('flowStats').innerHTML=metric('合计净买入',a.net,a.count+' 个成交日')+
    metric('港股通（沪）',a.sh,'上海通道')+(a.end<'2016-12-05'?stat('港股通（深）','—','','尚未开通'):metric('港股通（深）',a.sz,'深圳通道'))+
    stat('累计净买入',n(a.acc/10000,4),'万亿','开通至 '+a.end,'teal');
  $('receipt').innerHTML='<span>'+a.first+(a.count>1?' 至 '+a.end:'')+'</span><span>买入 '+n(a.buy,2)+' − 卖出 '+n(a.sell,2)+' ≈ <b class="'+tone(a.net)+'">'+sign(a.net,2)+'</b> 亿港元</span><span>恒指 '+n(a.hsi,2)+' 点</span>';
}
const annualHeads=['报告期','净买入','期末持仓','账面差额','持仓 / 总市值','成交占比','净买 / 年初市值'];
const ratios=['share','participation','inflow'];
table('annual',annualHeads,reports.map((r,i)=>[
  '<button data-span="'+i+','+i+'">'+r.label+'</button>',n(r.net),n(r.hold),
  '<span class="'+tone(r.change)+'">'+sign(r.change,i?0:1)+'</span>',
  ...ratios.map((k,j)=>pct(r[k],j===1?1:2))
]));
ratios.forEach((k,j)=>{
  const max=Math.max(...reports.map(r=>r[k]));
  reports.forEach((r,i)=>{
    const cell=$('annual').tBodies[0].rows[i].cells[j+4];
    cell.className='bar';cell.style.setProperty('--w',r[k]/max*100+'%');
    cell.style.setProperty('--col',[colors[0],colors[1],'var(--leaf)'][j]);
  });
});
$('yearCSV').onclick=()=>{
  const all=replay(0,L,0).ledger;
  csv('分期',[
    ['报告期末','期初持仓_亿港元','期末持仓_亿港元','期间净买入_亿港元','期间未计息差额_亿港元','期初市场市值_亿港元','期末市场市值_亿港元','持仓占比_pct','成交占比_pct','增量占比_pct','自开通基金市值_亿港元','自开通基金派息_亿港元','自开通南向打平所需股息差额_亿港元'],
    ...all.map(r=>[r.end,r.opening,r.hold,r.net.toFixed(4),r.change.toFixed(4),r.priorCap,r.cap,r.share.toFixed(4),r.participation,r.inflow.toFixed(4),r.fund.toFixed(4),r.dividends.toFixed(4),(r.fund+r.dividends-r.hold).toFixed(4)])]);
};
$('dayCSV').onclick=()=>csv('交易日及补充估值日',[
  ['日期','南向成交日','买入_亿港元','卖出_亿港元','净额_亿港元','沪净额_亿港元','深净额_亿港元','累计净买_亿港元','恒指收盘','02800收盘_港元','02800每份除息_港元'],
  ...rows.map(q=>[q.d,q.trade?'是':'否',...['buy','sell','net','sh','sz'].map(k=>!q.trade||(k==='sz'&&q.d<'2016-12-05')?'':q[k].toFixed(4)),q.acc.toFixed(4),q.hsi,q.price,q.div])]);
period(0,L);changeFreq(0);
let currentWidth=0;
new ResizeObserver(([entry])=>{
  if(entry.contentRect.width===currentWidth)return;
  currentWidth=entry.contentRect.width;drawBook();jump(cur);
}).observe($('book').parentNode);
})();
