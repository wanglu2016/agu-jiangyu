(() => {
'use strict';
const $=id=>document.getElementById(id);
const money=(v,d=0)=>v==null?'—':v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(v,d=2)=>v==null?'—':money(v,d)+'%';
const sign=(v,d=2)=>v==null?'—':(v>0?'+':'')+money(v,d);
const color=v=>v>0?'up':v<0?'down':'';
const signed=(v,d=2,unit='')=>v==null?'—':'<span class="'+color(v)+'">'+sign(v,d)+unit+'</span>';
const pp=v=>sign(v,2)+' 个百分点';
const last=a=>a[a.length-1];
const sum=a=>a.reduce((s,x)=>s+x,0);
const opt=(value,label)=>'<option value="'+value+'">'+label+'</option>';
const date=v=>String(v).replace(/(....)(..)(..)/,'$1-$2-$3');
const change=(a,b)=>b/a*100-100;
const growth=(a,b)=> (b>=a?'增加':'减少')+pct(Math.abs(change(a,b)),1);
const setGroup=(id,idx)=>Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',idx===i));
function bind(id,fn){Array.from($(id).children).forEach((b,i)=>b.onclick=()=>{setGroup(id,i);fn(i)})}
function table(head,rows){return '<thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody>'}
function csv(name,rows){
  const enc=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(enc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='南向资金2-'+name+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
let cash=0;
const days=SOUTH.rows.map(([day,b,s,,,p,div])=>{
  cash+=div;
  return {day,net:(b-s)/1e4,gross:(b+s)/1e4,p,cash,trade:b+s>0};
}).filter(x=>x.trade);
// HKEX Annual Market Statistics, HKD million. The last two periods are
// the matched nine months from HKEX Q3 2026, p. 9 (cap from September).
const adt=[69456,105630,66924,88249,107410,87155,129476,166730,124907,105012,131825,249820,256400,272900];
const samples=[...SOUTH.reports.slice(0,12),['2025-09-30','2025-09-30',63880,498535],SOUTH.reports[12]];
const periods=samples.map(([end,,hold,cap],i)=>{
  const year=Number(end.slice(0,4)),time=Number(end.replaceAll('-',''));
  const prior=year===2014?SOUTH.priorCap:SOUTH.reports[year-2015][3];
  const rows=days.filter(r=>r.day>year*10000&&r.day<=time);
  const net=sum(rows.map(r=>r.net)),sb=sum(rows.map(r=>r.gross))/rows.length,hk=adt[i]/100;
  return {end,year,label:i<12?year+' 年':year+' 前三季',hold,cap,prior,net,sb,hk,
    share:hold/cap*100,trade:sb/(2*hk)*100,intensity:net/prior*100};
});
const metrics=[
  ['share','南向持仓占比','南向持仓','hold','港股总市值','cap',2],
  ['trade','成交参与占比','南向日均买卖','sb','全港日均成交 × 2','double',1],
  ['intensity','净买入强度','期间净买入','net','年初港股市值','prior',2]
];
const defs={hold:'南向持仓',cap:'港股总市值',prior:'年初港股市值',hk:'港股日均成交',sb:'南向日均买卖合计',net:'净买入',share:'持仓占比',trade:'成交参与占比',intensity:'净买入强度'};
const value=(r,k)=>k==='double'?r.hk*2:r[k];
const display=(r,k)=>money(value(r,k),k==='double'||k==='sb'?2:0);
let base=12,end=13;
function setPeriod(a,b){
  base=a;end=b;
  // A partial year must always be read against the matching prior period.
  if(b>=12){base=12;end=13}
  else if(a>=b)base=Math.max(0,b-1);
  $('base').innerHTML=periods.map((r,i)=>(i<11||i===12)?opt(i,r.label):'').join('');
  $('end').innerHTML=periods.map((r,i)=>i!==0&&i!==12?opt(i,r.label):'').join('');
  $('base').value=base;$('end').value=end;

  Array.from($('stories').children).forEach(el=>el.setAttribute('aria-pressed',el.dataset.pair===base+','+end));
  const A=periods[base],B=periods[end];
  let title='南向持仓占比从 '+pct(A.share)+' 变到 '+pct(B.share);
  let line='两期相比，港股总市值'+growth(A.cap,B.cap)+'，南向持仓市值'+growth(A.hold,B.hold)+'。净买入强度从 '+pct(A.intensity)+' 变为 '+pct(B.intensity)+'。';
  if(end===13){
    title='南向持仓占比上升了，实际持仓市值却少了 3,400 亿';
    line='2026 年 9 月末，南向持仓同比缩水 5.3%，港股总市值缩水 8.8%。分母降得更快。再看前三季净买入，比去年同期少了 62.7%。';
  }else if(base===6&&end===11){
    title='同样是 47 万亿的港股，南向多持有了 4.1 万亿';
    line='2020 到 2025 年，港股总市值仅下降 0.3%，南向持仓市值变为原来的 2.96 倍。相近的市场规模下，持有人结构大不一样。';
  }else if(base===6&&end===9){
    title='三年净买入 11,595 亿，持仓只增加了 1,580 亿';
    line='2021 至 2023 年每年都在净买，但持仓市值只增加 7.5%。同期港股总市值下降 34.7%。下图列的是各年金额，差额未计股息和公司行动。';
  }else if(!base)line+=' 2014 年从 11 月开通起计算，净买入只覆盖年末一小段。';
  $('headline').textContent=title;$('dek').textContent=line;
  $('lanes').innerHTML=metrics.map(([key,name,label1,k1,label2,k2,dec],i)=>
    '<div class="lane"><div class="metric"><h3>'+name+'</h3><strong>'+pct(B[key],dec)+'</strong><small>'+pp(B[key]-A[key])+'</small></div>'+
    '<div id="fig'+i+'" class="figure" role="group" aria-label="'+name+'，选择报告年份"></div>'+
    '<table>'+table(['亿港元','<span class="before">'+A.label+'</span>','<span class="after">'+B.label+'</span>'],[[label1,display(A,k1),display(B,k1)],[label2,display(A,k2),display(B,k2)],['相除得',pct(A[key],dec),pct(B[key],dec)]])+'</table></div>'
  ).join('');
  drawLanes();
}
function drawLanes(){
  metrics.forEach(([key,,,k1,,k2,dec],j)=>{
    const box=$('fig'+j),w=box.clientWidth,h=w<370?94:110,top=16,bottom=h-23;
    const vs=periods.map(r=>r[key]),max=Math.max(...vs)*1.04;
    const dx=(w-12)/14.4;
    const x=i=>6+dx*(i+.38+(i>11?.4:0)),y=i=>bottom-(bottom-top)*vs[i]/max;
    const line=(a,b,c,d,color,width=1)=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+color+'" stroke-width="'+width+'"/>';
    const txt=(u,v,t,c='currentColor')=>'<text text-anchor="middle" fill="'+c+'" x="'+u+'" y="'+v+'">'+t+'</text>';
    let s='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true" preserveAspectRatio="none">';
    s+='<rect x="'+(x(12)-.57*dx)+'" width="'+2.2*dx+'" y="1" height="'+(h-2)+'" rx="4" fill="var(--wash)"/>';
    s+=line(0,bottom,w,bottom,'var(--line)')+line(0,(bottom+top)/2,w,(bottom+top)/2,'var(--line)');
    const ink=i=>i===base?'var(--gold)':i===end?'var(--teal)':'var(--muted)';
    if(j!==2){
      for(const [first,stop] of [[0,11],[12,13]]){
        const pts=vs.slice(first,stop+1).map((v,k)=>x(k+first)+','+y(k+first)).join(' ');
        s+='<polygon points="'+x(first)+','+bottom+' '+pts+' '+x(stop)+','+bottom+'" fill="var(--pale)" opacity=".75"/>';
        s+='<polyline fill="none" stroke="var(--teal)" stroke-width="2" points="'+pts+'"/>';
      }
    }
    vs.forEach((v,i)=>{
      const sel=i===base||i===end;
      if(j===2)s+='<rect x="'+(x(i)-dx*.31)+'" y="'+y(i)+'" width="'+(dx*.62)+'" height="'+(bottom-y(i))+'" rx="1.5" fill="'+(sel?ink(i):'var(--blue)')+'" opacity="'+(sel?1:.6)+'"/>';
      else {
        if(sel)s+=line(x(i),y(i),x(i),bottom,ink(i));
        s+='<circle cx="'+x(i)+'" cy="'+y(i)+'" r="'+(sel?5:2.7)+'" fill="'+(sel?ink(i):'var(--teal)')+'" stroke="var(--paper)" stroke-width="1.3"/>';
      }
      if(i===end || (i===base && x(end)-x(base)>52))s+=txt(Math.max(22,Math.min(w-21,x(i))),y(i)-9,pct(v,dec),'var(--ink)');
      if(i>=11||i===0||sel||w>420||(i%2===0&&i<10)){
        s+=txt(x(i),bottom+16,String(periods[i].year).slice(dx>32?0:-2),ink(i));
      }
    });
    
    box.innerHTML=s+'</svg>'+periods.map((r,i)=>{
      const title=r.label+'　'+display(r,k1)+' ÷ '+display(r,k2)+' ≈ '+pct(vs[i],dec);
      return '<button style="left:'+Math.max(0,x(i)-dx/2)+'px;width:'+dx+'px" title="'+title+'" aria-label="'+title+'" data-i="'+i+'"></button>';
    }).join('');
    box.onclick=e=>{
      const el=e.target.closest('button');if(!el)return;
      const i=Number(el.dataset.i);
      if(i===0)setPeriod(0,end>11?11:end);
      else setPeriod(i>base?base:i-1,i);
    };
  });
}
$('base').onchange=e=>{const a=+e.target.value;setPeriod(a,a===12?13:end===13||a>=end?11:end)};
$('end').onchange=e=>setPeriod(base,+e.target.value);
$('stories').onclick=e=>{if(e.target.dataset.pair)setPeriod(...e.target.dataset.pair.split(',').map(Number))};
const fields=['hold','cap','share','sb','hk','trade','net','prior','intensity'];
const ratio=k=>['share','intensity','trade'].includes(k);
const yearHeads=['报告期',...fields.map(k=>defs[k]+(ratio(k)?' (%)':' (亿)'))];
$('years').innerHTML=table(yearHeads,periods.map(r=>[r.label,...fields.map(k=>money(r[k],2))]));
$('exportYears').onclick=()=>csv('市场', [yearHeads,...periods.map(r=>[r.label,...fields.map(k=>r[k].toFixed(5))])]);
setPeriod(12,13);
new ResizeObserver(drawLanes).observe($('lanes'));
// All equity comparisons use the same pair of snapshots, in HKD 100 million.
const stocks=SB_STOCKS.stocks.map(([code,name,sector,now,...past])=>({code,name,sector,now,past}));
const find=code=>stocks.find(s=>s.code===code);
const dates=SB_STOCKS.dates;
const storage='south2-watch-v1';
let watched=new Set();
try{watched=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}
let horizon=0,selected=find(new URLSearchParams(location.search).get('stock'))||find('00700');
let rank=0,favOnly=false,page=0,results=[],matches=[],cursor=-1;
const pageSize=10;
const price=v=>money(v,v%1&&Math.abs(v*100-Math.round(v*100))>.0001?3:2);
function amount(v){
  if(v==null)return '—';
  return Math.abs(v)<.01&&v!==0?money(v*1e4,1)+'万':money(v,2)+'亿';
}
function shares(v){
  if(v==null)return '—';
  return v>=1e8?money(v/1e8,3)+'亿':v>=1e4?money(v/1e4,2)+'万':money(v);
}
function enrich(s){
  const [q,p,r]=s.now,then=s.past[horizon];
  const val=q*p/1e8,old=then?then[0]*then[1]/1e8:null,ok=then&&!then[3];
  const vdiff=then?val-old:null,delta=ok?q-then[0]:null;
  const qty=ok?delta*p/1e8:null,move=ok?then[0]*(p-then[1])/1e8:null;
  const diff=then&&then[2]!=null&&r!=null?+(r-then[2]).toFixed(2):null;
  return {...s,q,p,r,then,val,old,ok,vdiff,delta,qty,move,diff,pctQ:ok?change(then[0],q):null};
}
function showStock(scroll=false){
  const s=enrich(selected),o=s.then,star=watched.has(s.code);
  const qprint=v=>v==null?'—':(v>0?'+':v<0?'−':'')+shares(Math.abs(v));
  const rows=[
    ['南向股数',o?shares(o[0]):'—',shares(s.q),qprint(s.delta)],
    ['收盘价',o?price(o[1]):'—',price(s.p),s.ok?signed(change(o[1],s.p),2,'%'):'—'],
    ['持仓市值',amount(s.old),amount(s.val),s.vdiff==null?'—':(s.vdiff>0?'+':'')+amount(s.vdiff)],
    ['占股比例',pct(o?.[2]),pct(s.r),signed(s.diff,2,' 点')]
  ];
  const way=v=>v>0?'增加':v<0?'减少':'持平';
  const title=s.ok?'股数'+way(s.delta)+(s.delta*s.vdiff<0?'，但':'，')+'市值'+way(s.vdiff):o?'股数口径有调整':'缺少对照日记录';
  const expl=s.ok?
    '<div class="bridge">'+[['原有股份涨跌',s.move],['股数变化影响',s.qty],['合计变化',s.vdiff]].map(([l,v])=>'<div><span>'+l+'</span><b class="'+color(v)+'">'+(v>0?'+':'')+amount(v)+'</b></div>').join('')+'</div>'+
    '<p>如果股数一直没变，期末这笔持仓值 <b>'+amount(o[0]*s.p/1e8)+'</b>。实际'+(s.qty===0?'刚好相同':(s.qty>0?'多':'少')+'了 '+amount(Math.abs(s.qty)))+'。</p>'+
    '<p class="fine">新增或减少的股数统一按期末价折算，未计现金分红。不能据此推算实际买入成本。</p>':
    '<p>'+(o?'期间发生股本调整，直接相减容易误判。':'对照日样本中找不到这只股票，不能假定彼时持仓为零。')+'可切换时间段查看其他记录。</p>';
  $('stock').innerHTML='<div class="row"><div class="stockname"><h3>'+s.name+'</h3><small>'+s.code+'</small><span>'+s.sector+'</span></div><button id="save" aria-pressed="'+star+'">'+(star?'★ 已自选':'☆ 加自选')+'</button></div>'+
    '<div class="stockbody"><div><table>'+table(['',dates[horizon+1].slice(2).replaceAll('-','/'),dates[0].slice(2).replaceAll('-','/'),'变化'],rows)+'</table></div><div class="math"><h4>'+title+'</h4>'+expl+'</div></div>'+
    '<p class="fine">占股分母为该港股已发行股数。占比变化用百分点表示。自选只保存在本浏览器。</p>';
  $('save').onclick=()=>{
    if(star)watched.delete(s.code);else watched.add(s.code);
    try{localStorage.setItem(storage,JSON.stringify([...watched]))}catch{}
    showStock();filterRows();
  };
  $('examples').innerHTML=['00700','00939','00728','01088','09988','01211'].map(c=>'<button class="'+(c===s.code?'sel':'')+'" data-code="'+c+'">'+find(c).name+'</button>').join('');
  if(scroll)$('lookup').scrollIntoView({block:'start'});
}
function pick(code,scroll=false){
  selected=find(code);$('search').value='';closeSearch();
  try{history.replaceState(null,'','?stock='+code+'#lookup')}catch{}
  showStock(scroll);renderList();
}
$('examples').onclick=e=>{if(e.target.dataset.code)pick(e.target.dataset.code)};
function closeSearch(){
  $('options').hidden=true;$('search').setAttribute('aria-expanded','false');cursor=-1;
}
function suggest(){
  const q=$('search').value.trim().toUpperCase().replace(/\.HK$/,'');
  const digits=/^\d+$/.test(q);
  matches=stocks.filter(s=>s.name.toUpperCase().includes(q)||s.code.includes(q)||s.sector.includes(q))
    .sort((a,b)=>(digits?Number(b.code===q.padStart(5,'0'))-Number(a.code===q.padStart(5,'0')):0)||b.now[0]*b.now[1]-a.now[0]*a.now[1]).slice(0,15);
  $('options').innerHTML=matches.map((s,i)=>'<button id="sug'+i+'" role="option" data-code="'+s.code+'">'+s.code+'　'+s.name+'　'+s.sector+'</button>').join('')||'<p>样本内没有匹配。试试港股代码。</p>';
  $('options').hidden=false;$('search').setAttribute('aria-expanded','true');cursor=-1;
}
$('search').oninput=suggest;$('search').onfocus=suggest;
$('search').onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();closeSearch();$('search').blur();return}
  if(e.key==='Enter'&&matches.length&&!$('options').hidden){pick(matches[Math.max(0,cursor)].code);$('search').blur();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();if($('options').hidden)suggest();if(!matches.length)return;
  cursor=(cursor+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
  Array.from($('options').children).forEach((b,i)=>b.classList.toggle('hi',i===cursor));
  $('sug'+cursor).scrollIntoView({block:'nearest'});
};
$('options').onclick=e=>{if(e.target.dataset.code)pick(e.target.dataset.code)};
document.addEventListener('click',e=>{if(!e.target.closest('.searcharea'))closeSearch()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.searcharea'))closeSearch()});
$('industry').innerHTML=opt('','全部行业')+[...new Set(stocks.map(s=>s.sector))].sort((a,b)=>a.localeCompare(b,'zh-CN')).map(k=>opt(k,k)).join('');
function breadth(){
  const all=stocks.map(enrich).filter(s=>s.ok),more=all.filter(s=>s.delta>0),lost=more.filter(s=>s.vdiff<0);
  $('breadth').innerHTML='从 '+dates[horizon+1]+' 到 '+dates[0]+'，在 '+all.length+' 只股数可比的股票中，南向对 <b>'+more.length+' 只</b>增加了持股。这里面有 <b>'+lost.length+' 只（'+pct(100*lost.length/more.length,1)+'）</b>的持仓市值反而下降。 <button id="showLost" class="outline">看这 '+lost.length+' 只 ↓</button>';
  $('showLost').onclick=()=>{favOnly=false;$('favOnly').setAttribute('aria-pressed','false');$('industry').value='';$('ranks').children[2].click();$('ranks').scrollIntoView()};
}
const order=['val','r','qty','qty','diff','diff'];
const info=['按南向持仓市值排序，看钱主要放在哪些公司。','按南向占该港股已发行股数排序。占比缺失的股票不参加。','按新增股数的期末价值从大到小排列。','按减少股数的期末价值从大到小排列。','按持股比例增加的百分点排序，股本变化也会影响比例。','按持股比例下降的百分点排序，股本变化也会影响比例。'];
function filterRows(){
  const ind=$('industry').value;
  results=stocks.filter(s=>(!ind||s.sector===ind)&&(!favOnly||watched.has(s.code))).map(enrich)
    .filter(s=>[true,s.r!=null,s.delta>0&&s.vdiff<0,s.delta<0&&s.vdiff>0,s.diff>0,s.diff<0][rank])
    .sort((a,b)=>([3,5].includes(rank)?-1:1)*(b[order[rank]]-a[order[rank]]));
  page=0;renderList();
}
function renderList(){
  const n=results.length,pages=Math.ceil(n/pageSize);
  $('rankInfo').textContent=(favOnly&&!watched.size?'先查一只股票，点「加自选」。':info[rank]+' 共 '+n+' 只。点股票名看拆分。');
  const cut=results.slice(page*pageSize,(page+1)*pageSize);
  const heads=['持仓市值（亿）','占股比例','股数变化','市值变化（亿）','占比变化（点）','股数影响（亿）'];
  const columns=[[0,1,2,3,4],[1,0,2,3,4],[5,3,2,0,1,4],[5,3,2,0,1,4],[4,1,2,0,3],[4,1,2,0,3]][rank];
  $('list').innerHTML=table(['公司 / 代码',...columns.map(i=>heads[i])],cut.map(s=>{
    const cells=[money(s.val,2),pct(s.r),signed(s.pctQ,2,'%'),signed(s.vdiff),signed(s.diff),signed(s.qty)];
    return ['<button data-code="'+s.code+'">'+(watched.has(s.code)?'★ ':'')+s.name+'</button><small>'+s.code+' · '+s.sector+'</small>',...columns.map(i=>cells[i])];
  }));
  const max=Math.max(0.01,...results.map(s=>Math.abs(s[order[rank]])));
  cut.forEach((s,i)=>{
    const tr=$('list').tBodies[0].rows[i];tr.dataset.code=s.code;tr.classList.toggle('active',s.code===selected.code);
    const cell=tr.cells[1];cell.className='band';
    cell.style.setProperty('--pct',Math.abs(s[order[rank]])/max*100+'%');
  });
  $('list').parentElement.scrollLeft=0;
  $('page').textContent=(n?page+1:0)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;
}
$('list').onclick=e=>{const tr=e.target.closest('tr');if(tr?.dataset.code)pick(tr.dataset.code,true)};
$('prev').onclick=()=>{page--;renderList()};$('next').onclick=()=>{page++;renderList()};
$('favOnly').onclick=()=>{favOnly=!favOnly;$('favOnly').setAttribute('aria-pressed',favOnly);filterRows()};
$('industry').onchange=filterRows;
bind('ranks',i=>{rank=i;filterRows()});
bind('horizon',i=>{horizon=i;showStock();breadth();filterRows()});
$('exportNames').onclick=()=>csv('个股-'+dates[horizon+1]+'至'+dates[0],[
  ['代码','股票','行业','对照日','观察日','原股数','现股数','原价','现价','原持仓亿港元','现持仓亿港元','原占股%','现占股%','股数变化%','股价影响亿港元','股数影响亿港元','备注'],
  ...results.map(s=>[s.code,s.name,s.sector,dates[horizon+1],dates[0],s.then?.[0],s.q,s.then?.[1],s.p,s.old,s.val,s.then?.[2],s.r,s.pctQ,s.move,s.qty,s.ok?'':s.then?'股本调整':'缺少对照'])
]);
setGroup('horizon',0);setGroup('ranks',0);showStock();breadth();filterRows();
// Use only the preceding 250 observations. The signal is known at the
// close, so the earliest model entry is the next Connect close.
for(let i=250;i<days.length;i++){
  const a=days.slice(i-250,i).map(x=>x.net).sort((x,y)=>x-y);
  const threshold=a[224]*.9+a[225]*.1, d=days[i];
  d.threshold=threshold;
  d.signal=d.net<0?'sell':d.net>0?(d.net>threshold?'high':'buy'):'flat';
}
let hold=20,events=[];
const result=x=>100*(x.b.p+x.b.cash-x.a.cash-x.a.p)/x.a.p;
function study(){
  const type=$('signal').value,valid=[];
  events=[];
  let free=250;
  for(let i=250;i<days.length-hold-1;i++){
    const x={s:days[i],a:days[i+1],b:days[i+1+hold]};
    x.gain=result(x);valid.push(x);
    if(x.s.signal===type&&i>=free){
      events.push(x);
      free=i+1+hold;
    }
  }
  const N=events.length,all=valid.filter(x=>x.s.signal===type).length;
  const summary=g=>{const v=g.map(x=>x.gain).sort((a,b)=>a-b),n=v.length;
    return {n,win:v.filter(x=>x>0).length,avg:sum(v)/n,median:(v[Math.floor(n/2)]+v[Math.floor((n-1)/2)])/2,worst:v[0],best:last(v)}};
  const a=summary(events),b=summary(valid),cur=last(days);
  const labels={sell:'净卖出',buy:'一般净买入',high:'大额净买入',flat:'净额为零'};
  $('current').innerHTML='最近一个交易日 '+date(cur.day)+'，南向<b>'+labels[cur.signal]+' '+money(Math.abs(cur.net),2)+' 亿</b>。按此前 250 个交易日计算，当天净买入超过 '+money(cur.threshold,2)+' 亿才算大额。';
  const rows=[['样本数',money(N),money(b.n)],['赚钱比例',pct(a.win*100/N,1),pct(b.win*100/b.n,1)],['平均收益',signed(a.avg,2,'%'),signed(b.avg,2,'%')],['中位收益',signed(a.median,2,'%'),signed(b.median,2,'%')],['最差一次',pct(a.worst),pct(b.worst)]];
  const bounds=[-10,-5,0,5,10,Infinity],counts=Array(6).fill(0);
  events.forEach(x=>counts[bounds.findIndex(v=>x.gain<v)]++);
  const bins=counts.map((v,i)=>'<div class="bin" style="height:'+v/Math.max(...counts)*80+'%;background:var(--'+(i<3?'green':'red')+')"><b>'+v+'次</b><i>'+['＜−10','−10~−5','−5~0','0~5','5~10','≥10'][i]+'</i></div>').join('');
  const worst=events.reduce((a,b)=>b.gain<a.gain?b:a);
  $('test').innerHTML='<h3>'+(type==='sell'?'逆向买入 ':'跟买 ')+N+' 次，赚了 '+a.win+' 次。最差的一次亏了 '+pct(-a.worst)+'。</h3><div class="testbox"><table>'+table(['持有 '+hold+' 日',labels[type]+'后','全部可比日期'],rows)+'</table><div><p class="fine">每笔收益分布（%） · 绿色为亏损</p><div class="bins">'+bins+'</div><p class="fine">最差一笔　'+date(worst.a.day)+' 买入，'+date(worst.b.day)+' 卖出。</p></div></div><p class="fine">'+date(valid[0].s.day)+' 至 '+date(last(valid).s.day)+' 共有 '+all+' 次信号，去掉重复持有期后保留 '+N+' 次。平均收益不能当作年化收益，样本也不能证明预测能力。</p>';
  $('history').innerHTML=table(['信号日','净买入（亿）','买入日','买价','卖出日','卖价','每份派息','收益率'],events.slice().reverse().map(x=>[date(x.s.day),money(x.s.net,2),date(x.a.day),price(x.a.p/100),date(x.b.day),price(x.b.p/100),money((x.b.cash-x.a.cash)/100,2),signed(x.gain,2,'%')]));
}
$('exportTest').onclick=()=>csv('跟买-'+hold+'日',[
  ['信号日期','净买入亿港元','当日大额门槛亿港元','买入日期','收盘买价','卖出日期','收盘卖价','每份派息','收益%'],
  ...events.map(x=>[date(x.s.day),x.s.net,x.s.threshold.toFixed(5),date(x.a.day),x.a.p/100,date(x.b.day),x.b.p/100,(x.b.cash-x.a.cash)/100,x.gain.toFixed(6)])]);
$('signal').onchange=study;bind('length',i=>{hold=[5,20,60,120][i];study()});setGroup('length',1);study();
})();
