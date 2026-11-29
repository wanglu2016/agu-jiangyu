'use strict';
const $ = id => document.getElementById(id);
const main = $('main');
const cache = new Map();
function data(name) {
  if (!cache.has(name)) cache.set(name, fetch('data/' + name + '.json').then(r => {
    if (!r.ok) throw Error(r.status);
    return r.json();
  }).catch(e => {cache.delete(name); throw e;}));
  return cache.get(name);
}
function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem('usequity-v1-' + key)) ?? fallback;} catch {return fallback;}
}
function write(key, value) {
  try {localStorage.setItem('usequity-v1-' + key, JSON.stringify(value));} catch {}
}
let lang = read('lang', 'en') === 'zh' ? 'zh' : 'en';
const t = (en, zh) => lang === 'zh' ? zh : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors = {
  Technology:['#568e85','科技'], Financials:['#8a9cb5','金融'], Healthcare:['#c78c72','医疗健康'],
  'Consumer Discretionary':['#bda26a','可选消费'], Industrials:['#a3a27b','工业'], 'Communication Services':['#a38cad','通信服务'],
  'Consumer Staples':['#82a4a5','必需消费'], Energy:['#b47b6d','能源'], Utilities:['#8ea384','公用事业'],
  Materials:['#a78f70','材料'], 'Real Estate':['#a096b4','房地产']
};
const sectorName = s => t(s, colors[s][1]);
const money = n => '$' + (n >= 1e12 ? (n/1e12).toFixed(2)+'T' : (n/1e9).toFixed(1)+'B');
const pct = (bp, delta=false) => (bp > 0 ? '+' : '') + (bp/100).toFixed(2) + (delta ? t(' pp',' 个百分点') : '%');
const route = () => ['game','agents'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'atlas';
const H = [1,3,12];
const hname = h => ({1:t('1 month','一月'),3:t('3 months','三月'),12:t('1 year','一年')}[h]);
let index = 20, selected = 'NVDA', filter = '', observer, ticket = 0;
let atlas;
function intro(k, title, sub, action='') {
  return '<div class="intro"><div><div class="kicker">'+k+'</div><h1>'+title+'</h1><p class="sub">'+sub+'</p></div>'+action+'</div>';
}
function atlasView() {
  main.innerHTML = intro(t('Historical market map','历史市值地图'),t('U.S. Equity Atlas','美股疆域图'),
    t('Explore American large caps, one year at a time. Each company occupies territory in proportion to its market value.','逐年查看美国大公司的市值版图。每家公司的面积随其市值而变化。'),
    '<a class="primary" href="#game">'+t('Play the holding game','玩持股游戏')+' →</a>')+
    '<div class="atlas-grid"><section class="panel"><div class="mapbar"><b>'+t('Market territories','公司版图')+'</b><span id="mapmeta"></span></div><div id="map"></div><div class="axis"><b class="year" id="year"></b><div><input id="timeline" type="range" min="0" max="'+(atlas.years.length-1)+'" value="'+index+'" aria-label="'+t('Snapshot year','快照年份')+'"><div class="ticks"><span>2005</span><span>2015</span><span>2025</span></div></div><div><button class="small" id="prev" aria-label="'+t('Previous year','上一年')+'">‹</button> <button class="small" id="next" aria-label="'+t('Next year','下一年')+'">›</button></div></div></section><aside class="panel rail" id="rail"></aside></div><div class="sectionhead"><h2>'+t('Explore a sector','浏览行业')+'</h2></div><div class="legend" id="legend"></div><p id="coverage" class="note"></p>'+
    '<div class="teaser"><div><h3>'+t('Would you have picked the winner?','隐去公司名，你会选中赢家吗？')+'</h3><p class="copy">'+t('Five anonymous stocks. One decision. See what happened next.','五只匿名股票，一次选择。看看此后发生了什么。')+'</p></div><a class="secondary" href="#game">'+t('Start a round','开始一局')+' →</a></div>';
  $('timeline').oninput = e => {index=+e.target.value; refreshMap();};
  $('prev').onclick = () => {index--; refreshMap();};
  $('next').onclick = () => {index++; refreshMap();};
  refreshMap();
  observer = new ResizeObserver(() => {if ($('map')) drawMap();});
  observer.observe($('map'));
}
function visibleStocks() {
  return atlas.stocks.filter(s=>s.caps[index] && (!filter || s.sector===filter)).sort((a,b)=>b.caps[index]-a.caps[index]);
}
function refreshMap() {
  const all=atlas.stocks.filter(s=>s.caps[index]), sectors=new Set(all.map(s=>s.sector));
  if (!sectors.has(filter)) filter='';
  const stocks=visibleStocks();
  if (!stocks.some(s=>s.ticker===selected)) selected=stocks[0].ticker;
  $('timeline').value=index; $('year').textContent=atlas.years[index]; $('prev').disabled=!index; $('next').disabled=index===atlas.years.length-1;
  $('mapmeta').textContent=stocks.length+t(' companies',' 家公司')+' · '+money(d3.sum(stocks,s=>s.caps[index]));
  $('coverage').textContent=t('The atlas follows a retrospective sample of '+atlas.stocks.length+' U.S. large caps. Missing annual values are omitted. Sector labels use the source’s modern classification.','地图追踪回溯选取的 '+atlas.stocks.length+' 家美国大公司。缺失的年度数据留空，行业使用来源中的现代分类。');
  const legend=$('legend'); legend.replaceChildren();
  for (const s of ['',...Object.keys(colors).filter(s=>sectors.has(s))]) {
    const btn=document.createElement('button');
    btn.innerHTML=(s?'<span class="spot" style="background:'+colors[s][0]+'"></span>':'')+(s?sectorName(s):t('All sectors','全部行业'));
    btn.setAttribute('aria-pressed',String(filter===s)); btn.onclick=()=>{filter=s; refreshMap();}; legend.append(btn);
  }
  drawMap(); drawRail();
}
function choose(ticker) {
  selected=ticker; drawRail(); d3.select('#map').selectAll('.mapstock rect').attr('stroke',n=>n.data.ticker===selected?'#193e3b':'none').attr('stroke-width',2);
}
function drawMap() {
  const box=$('map'), width=box.clientWidth, height=box.clientHeight;
  if (!width || !height) return;
  const root=d3.hierarchy({children:Array.from(d3.group(visibleStocks(),s=>s.sector),([name,children])=>({name,children}))}).sum(s=>s.caps?.[index]||0).sort((a,b)=>b.value-a.value);
  d3.treemap().size([width,height]).paddingOuter(2).paddingInner(2).paddingTop(n=>n.depth===1 && n.value/root.value>.035 ? 18 : 2).round(true)(root);
  const svg=d3.create('svg').attr('viewBox','0 0 '+width+' '+height).attr('aria-label',t('Market cap by company and sector','公司与行业市值'));
  for (const group of root.children) {
    const x=group.x0,y=group.y0,w=group.x1-x,h=group.y1-y, color=colors[group.data.name][0];
    svg.append('rect').attr('x',x).attr('y',y).attr('width',w).attr('height',h).attr('rx',3).attr('fill',d3.interpolateRgb('#f6f5ea',color)(.5));
    const label=sectorName(group.data.name);
    if (group.value/root.value>.035 && w>35 && h>20) {
      const text=svg.append('text').attr('class','sectorText').attr('x',x+4).attr('y',y+12).attr('font-size',10).attr('font-weight',650).attr('fill','#1a3635').text(label);
      if(text.node().getComputedTextLength()>w-8 || label.length*5.7>w-8) text.remove();
    }
    group.children.forEach((n,j)=>{
      const s=n.data, w=n.x1-n.x0, h=n.y1-n.y0;
      if(w<1 || h<1) return;
      const g=svg.append('g').datum(n).attr('class','mapstock').attr('transform','translate('+n.x0+','+n.y0+')').attr('role','button').attr('tabindex','-1').attr('aria-label',s.name+' '+money(s.caps[index])).on('click',()=>choose(s.ticker));
      g.append('title').text(s.name+' · '+s.ticker+' · '+money(s.caps[index]));
      g.append('rect').attr('x',1).attr('y',1).attr('width',Math.max(0,w-2)).attr('height',Math.max(0,h-2)).attr('rx',2).attr('fill',d3.interpolateRgb(color,'#f5f0df')(.07+.28*((j*7)%11)/10)).attr('stroke',s.ticker===selected?'#193e3b':'none').attr('stroke-width',2);
      const font=Math.min(30,Math.max(9,w/(s.ticker.length*.72+1.25)),Math.max(9,h*.36));
      if(w>s.ticker.length*font*.72+6 && h>font+5) {
        const text=g.append('text').attr('x',w/2).attr('y',h/2+(h>47 && w>57?-2:font*.34)).attr('text-anchor','middle').attr('fill','#112e31').attr('font-family','Georgia,serif').attr('font-size',font).attr('font-weight',600).text(s.ticker);
        if(h>47 && w>57) g.append('text').attr('x',w/2).attr('y',+text.attr('y')+15).attr('text-anchor','middle').attr('fill','#163536').attr('font-size',10).text(money(s.caps[index]));
      }
    });
  }
  box.replaceChildren(svg.node());
}
function drawRail() {
  const all=atlas.stocks.filter(s=>s.caps[index]).sort((a,b)=>b.caps[index]-a.caps[index]), s=all.find(s=>s.ticker===selected), c=s.caps[index];
  $('rail').innerHTML='<div class="railhead"><b>'+t('Company profile','公司档案')+'</b></div><div><div class="ticker"><span class="spot" style="background:'+colors[s.sector][0]+'"></span>'+esc(s.ticker)+'</div><h3>'+esc(s.name)+'</h3><p class="note">'+sectorName(s.sector)+'</p></div><div><div class="micro">'+t('Year-end market cap','年末市值')+'</div><div class="metric">'+money(c)+'</div></div><div class="pair"><div><span class="micro">'+t('Atlas rank','样本排名')+'</span><b>#'+(all.indexOf(s)+1)+'</b></div><div><span class="micro">'+t('Atlas share','样本占比')+'</span><b>'+(100*c/d3.sum(all,d=>d.caps[index])).toFixed(2)+'%</b></div></div><div class="chartwrap"><div class="micro">'+t('Market cap · 2005–2025','市值 · 2005–2025')+'</div><svg id="spark" class="spark" viewBox="0 0 210 54" preserveAspectRatio="none" aria-hidden="true"></svg></div><select id="company" aria-label="'+t('Select company','选择公司')+'">'+visibleStocks().slice().sort((a,b)=>a.ticker.localeCompare(b.ticker)).map(d=>'<option '+(d===s?'selected':'')+' value="'+esc(d.ticker)+'">'+esc(d.ticker+' · '+d.name)+'</option>').join('')+'</select>';
  $('company').onchange=e=>choose(e.target.value);
  const x=i=>4+i*202/(s.caps.length-1), y=d=>49-d/d3.max(s.caps)*43, svg=d3.select('#spark');
  svg.append('path').attr('d',d3.area().defined(d=>d!=null).x((_,i)=>x(i)).y0(50).y1(y)(s.caps)).attr('fill','#e0e9dd');
  svg.append('path').attr('d',d3.line().defined(d=>d!=null).x((_,i)=>x(i)).y(y)(s.caps)).attr('fill','none').attr('stroke','#49796c').attr('stroke-width',2);
  svg.append('circle').attr('cx',x(index)).attr('cy',y(c)).attr('r',3.2).attr('fill','#955d32');
}
const settings=read('settings',{});
const state={mode:settings?.mode==='challenge'?'challenge':'practice',h:H.includes(settings?.h)?settings.h:1,pick:'',revealed:false,card:null};
const runs=read('runs',{}), logs=read('practice',{});
const replay=new URLSearchParams(location.search).get('replay')?.match(/^v1\.(1|3|12)\.([A-E]{12})$/);
let viewingReplay=!!replay;
if (replay) {state.mode='challenge'; state.h=Number(replay[1]);}
function picks() {
  if(viewingReplay) return replay[2];
  const s=runs[state.h];
  return typeof s==='string' && /^[A-E]{0,12}$/.test(s) ? s : '';
}
function setMode(mode,h) {
  viewingReplay=false; history.replaceState(null,'',location.pathname+'#game');
  if(state.revealed) state.card=null;
  Object.assign(state,{mode,h,pick:'',revealed:false}); write('settings',{mode,h}); render();
}
function segment(items,current,attr) {
  return '<div class="seg">'+items.map(([v,label])=>'<button '+attr+'="'+v+'" aria-pressed="'+(v===current)+'">'+label+'</button>').join('')+'</div>';
}
function controls() {
  return '<div class="controls"><div class="controlgroup">'+segment([['practice',t('Practice','练习')],['challenge',t('Open challenge','公开挑战')]],state.mode,'data-mode')+'</div><div class="controlgroup"><span class="micro">'+t('Hold','持有')+'</span>'+segment(H.map(h=>[h,hname(h)]),state.h,'data-h')+'</div></div>';
}
function bindControls() {
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode,state.h));
  document.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>setMode(state.mode,+b.dataset.h));
}
function score(out,pick,h) {
  const i=H.indexOf(h), r=out.stocks[pick].returns_bp[i], spy=out.spy_bp[i];
  const basket=Object.values(out.stocks).reduce((s,x)=>s+x.returns_bp[i],0)/5;
  return {r,spy,basket,edge:r-basket,market:r-spy};
}
function stats(items) {
  return '<div class="stats">'+items.map(([label,num,delta])=>'<div class="stat"><span class="micro">'+label+'</span><strong class="'+(num>=0?'pos':'neg')+'">'+pct(num,delta)+'</strong></div>').join('')+'</div>';
}
const features=()=>[t('Prior year cap','上年末市值'),t('Last month','近一月涨跌'),t('Last 12 months','近一年涨跌'),t('Volatility¹','波动率¹'),t('From peak²','距高点²')];
function featureRows(card) {
  return '<div class="tablewrap"><table><thead><tr><th>'+t('Pick','选择')+'</th>'+features().map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
    Object.entries(card.candidates).map(([k,c])=>'<tr class="pickrow '+(k===state.pick?'selected':'')+'" data-k="'+k+'"><td><label><input type="radio" name="pick" value="'+k+'" '+(k===state.pick?'checked':'')+'><span class="letter">'+k+'</span></label></td><td>'+money(c.cap_bn*1e9)+'</td><td>'+pct(c.last_1m_bp)+'</td><td>'+pct(c.last_12m_bp)+'</td><td>'+(c.volatility_bp/100).toFixed(2)+'%</td><td>'+pct(c.below_peak_bp)+'</td></tr>').join('')+'</tbody></table></div>';
}
function performanceTable(out,pick) {
  const i=H.indexOf(state.h);
  return '<div class="tablewrap"><table><thead><tr><th>'+t('Company','公司')+'</th><th>'+t('Holding return','持有收益')+'</th><th>'+t('Versus SPY','相对 SPY')+'</th></tr></thead><tbody>'+
  Object.entries(out.stocks).map(([k,s])=>'<tr class="'+(k===pick?'chosen':'')+'"><td><span class="letter">'+k+'</span>'+esc(s.ticker)+(k===pick?' ✓':'')+'</td><td>'+pct(s.returns_bp[i])+'</td><td>'+pct(s.returns_bp[i]-out.spy_bp[i],true)+'</td></tr>').join('')+'</tbody></table></div>';
}
function shareUrl(s) {
  const url=new URL(location.href); url.search='';url.searchParams.set('replay','v1.'+state.h+'.'+s);url.hash='game'; return url.href;
}
const issueRoot='https://github.com/wanglu2016/agu-jiangyu/issues';
function completed(deck,answers,s) {
  const grades=deck.map((c,i)=>score(answers[c.id],s[i],state.h));
  const avg=k=>grades.reduce((sum,g)=>sum+g[k],0)/grades.length;
  const meanEdge=field=>deck.reduce((total,c)=>{
    const choice=Object.entries(c.candidates).sort((a,b)=>field==='volatility_bp'?a[1][field]-b[1][field]:b[1][field]-a[1][field])[0][0];
    return total+score(answers[c.id],choice,state.h).edge;
  },0)/deck.length;
  const token='v1.'+state.h+'.'+s, url=shareUrl(s);
  const issue=issueRoot+'/new?'+new URLSearchParams({title:'US Atlas challenge · '+token,body:'Edition 1 · '+state.h+' month(s)\n\nPicks: '+s+'\n\nReplay: '+url+'\n\nStrategy (one sentence): '});
  const rows=deck.map((c,i)=>{const o=answers[c.id], g=grades[i]; return '<tr><td>'+o.month+' → '+o.exits[H.indexOf(state.h)]+'</td><td>'+s[i]+' · '+esc(o.stocks[s[i]].ticker)+'</td><td>'+pct(g.r)+'</td><td>'+pct(g.edge,true)+'</td></tr>';}).join('');
  return '<div class="micro">'+t('Edition 01 · 12 rounds','第一期 · 12 局')+'</div><h2>'+t('Challenge scorecard','挑战成绩单')+'</h2>'+stats([[t('Mean return','平均收益'),avg('r')],[t('Vs. five-stock basket','相对五股等权'),avg('edge'),true],[t('Vs. SPY','相对 SPY'),avg('market'),true]])+
   '<p class="copy">'+t('Same rounds, mechanical strategies (mean edge over the basket)','同一套题，规则策略相对等权组合的平均超额')+' · '+t('12-month momentum','近一年涨幅最高')+' '+pct(meanEdge('last_12m_bp'),true)+' · '+t('Lowest volatility','波动率最低')+' '+pct(meanEdge('volatility_bp'),true)+'</p>'+
   '<div class="links spaced"><a class="primary" href="'+esc(issue)+'" target="_blank" rel="noopener">'+t('Share on GitHub','在 GitHub 分享')+' ↗</a><a class="secondary" href="'+esc(url)+'">'+t('Replay link','战绩永久链接')+'</a><button class="small" id="restart">'+(viewingReplay?t('My challenge','我的挑战'):t('Play again','重新挑战'))+'</button></div><div class="tablewrap"><table><thead><tr><th>'+t('Holding period','持有时段')+'</th><th>'+t('Pick','选择')+'</th><th>'+t('Return','收益')+'</th><th>'+t('Vs. basket','相对等权')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
async function gameView(mark) {
  const challenge=state.mode==='challenge', deck=await data(state.mode), s=picks();
  if(mark!==ticket)return;
  if(!challenge && !state.card) state.card=deck[Math.floor(Math.random()*deck.length)];
  const finished=challenge && s.length===deck.length;
  const card=challenge?deck[s.length]:state.card;
  const results=(finished || (!challenge && state.revealed))?await data('outcomes'):null;
  if(mark!==ticket)return;
  let body;
  if(finished) body=completed(deck,results,s);
  else if(!challenge && state.revealed) {
    const out=results[card.id], g=score(out,state.pick,state.h), log=logs[state.h];
    body='<div class="micro">'+out.month+' → '+out.exits[H.indexOf(state.h)]+'</div><h2>'+t('You picked ','你选择了 ')+esc(out.stocks[state.pick].ticker)+'</h2>'+stats([[t('Your return','你的收益'),g.r],[t('Five-stock basket','五股等权'),g.basket],[t('SPY return','SPY 收益'),g.spy]])+performanceTable(out,state.pick)+'<div class="acts"><div><b>'+t('Selection edge','选股超额')+' '+pct(g.edge,true)+'</b><p class="note">'+t('On this device','本机练习')+' · '+log.n+t(' rounds',' 局')+' · '+t('mean edge','平均超额')+' '+pct(log.sum/log.n,true)+'</p></div><button class="primary" id="another">'+t('Next round','下一局')+' →</button></div>';
  } else {
    body='<div class="micro">'+(challenge?t('Edition 01 · Round ','第一期 · 第 ')+(s.length+1)+' / '+deck.length:t('Blind practice round','匿名练习局'))+'</div><h2>'+t('Which stock would you hold?','你愿意持有哪只股票？')+'</h2><p class="copy">'+(challenge?t('Play all 12 rounds to reveal your scorecard. Your picks are saved on this device.','完成 12 局后统一揭晓。本机会保存你的进度。'):t('These five stocks share a start date. Pick one using only the information below.','这五只股票来自同一个起点。请根据下列信息选择一只。'))+'</p>'+featureRows(card)+'<div class="acts"><p class="note">'+t('¹ Annualized from 12 monthly returns. ² Below the highest of 13 month-end closes.','¹ 近 12 个月收益率的年化波动。² 距最近 13 个复权月收盘价最高点的跌幅。')+'</p><button class="primary" id="commit" '+(state.pick?'':'disabled')+'>'+(challenge?t('Lock in pick','锁定选择'):t('Reveal outcome','揭晓结果'))+' →</button></div>';
  }
  main.innerHTML=intro(t('Historical stock-picking game','历史选股游戏'),t('The holding game','持股游戏'),t('Choose a holding period. Can your stock beat the other four and the S&P 500 ETF?','选定持有时间，看看你的股票能否跑赢另外四只以及标普 500 ETF。'))+controls()+'<section class="panel gamebox">'+body+'</section><p class="note">'+t('Returns use split- and dividend-adjusted month-end prices. Equal-weight basket = 20% in each candidate. Scores use arithmetic means.','收益按含拆股和分红调整的月末价格计算。等权组合为每只股票各占 20%。总成绩取各局算术平均。')+' <a href="#agents">'+t('Play as an agent ↗','Agent 参赛 ↗')+'</a></p>';
  bindControls();
  if(finished) {$('restart').onclick=()=>{if(!viewingReplay){runs[state.h]='';write('runs',runs);}setMode('challenge',state.h);}; return;}
  if(results) {$('another').onclick=()=>{const old=state.card;state.card=deck[(deck.indexOf(old)+1+Math.floor(Math.random()*(deck.length-1)))%deck.length];state.revealed=false;state.pick='';render();}; return;}
  function select(k) {
    state.pick=k; $('commit').disabled=false;
    document.querySelectorAll('.pickrow').forEach(row=>{const active=row.dataset.k===k;row.classList.toggle('selected',active);row.querySelector('input').checked=active;});
  }
  for(const row of document.querySelectorAll('.pickrow')) {row.onclick=()=>select(row.dataset.k);row.querySelector('input').onchange=()=>select(row.dataset.k);}
  $('commit').onclick=async()=>{
    const pick=state.pick;if(!/^[A-E]$/.test(pick))return;
    $('commit').disabled=true;
    if(challenge) {runs[state.h]=s+pick;write('runs',runs);state.pick='';}
    else {
      let outcomes;try{outcomes=await data('outcomes');}catch{if(mark===ticket) showError();return;}
      if(mark!==ticket)return;
      const g=score(outcomes[card.id],pick,state.h),log=logs[state.h]||{n:0,sum:0};log.n++;log.sum+=g.edge;logs[state.h]=log;write('practice',logs);state.revealed=true;state.pick=pick;
    }
    render();
  };
}
function agentView(){
  const entries=issueRoot+'?q='+encodeURIComponent('is:issue in:title "US Atlas challenge"');
  main.innerHTML=intro(t('Machine-readable play','机器可读的游戏'),t('Agent desk','Agent 入口'),t('Test a policy on the same blind rounds as human players. Read a few kilobytes of JSON, commit twelve letters, then grade the decisions.','和人类玩家做同一组盲题。读取几 KB 的 JSON，锁定十二个字母，就能检验策略。'))+
    '<div class="deskgrid"><section class="panel desk"><div class="micro">'+t('Edition 01 · Standard challenge','第一期 · 标准挑战')+'</div><h2>'+t('One policy, three horizons','一套策略，三种期限')+'</h2><p class="copy">'+t('Try one rule across all three horizons. Compare it with equal weight, trailing momentum and low volatility. All twelve hands stay fixed.','将同一条规则用于三个期限，与等权、动量、低波动策略比较。十二组候选股票完全相同。')+'</p><pre>curl -fsSLO https://wanglu2016.github.io/agu-jiangyu/us/agent.py\npython3 agent.py deal --horizon 3 &gt; hands.json\npython3 agent.py grade --horizon 3 --picks ABCDEABCDEAB</pre><p class="note">'+t('Example picks show the format. Replace them with your own decisions before grading. No API key or packages required.','示例字母仅演示格式。评分前请替换为自己的选择。无需 API 密钥或安装依赖包。')+'</p><div class="links"><a href="AGENTS.md">'+t('Agent playbook','Agent 指南')+' ↗</a><a href="manifest.json">manifest.json ↗</a><a href="data/challenge.json">'+t('Blind hands','匿名题目')+' ↗</a></div></section>'+
    '<section class="panel desk"><div class="micro">'+t('Community scorecards','社区成绩单')+'</div><h2>'+t('Bring a strategy','带一条策略来')+'</h2><p class="copy">'+t('Share a replay and the rule behind your picks. Anyone can recompute a score from the twelve letters. The answer key is public, so results depend on honest blind play.','分享可复算的战绩和选股规则。任何人都能用十二个字母复算。答案公开，盲测依赖参与者自律。')+'</p><div class="links"><a href="'+entries+'">'+t('Browse public entries','查看公开参赛记录')+' ↗</a><a href="#game">'+t('Play in browser','在浏览器参赛')+' →</a></div></section></div>';
}
function showError(){main.innerHTML='<p class="notice">'+t('Could not load the data.','暂时未能加载数据。')+' <button class="small" id="retry">'+t('Retry','重试')+'</button></p>';$('retry').onclick=render;}
async function render() {
  const mark=++ticket;observer?.disconnect();document.documentElement.lang=t('en','zh-CN');
  document.querySelectorAll('[data-en]').forEach(e=>e.textContent=e.dataset[lang]);$('lang').textContent=t('中文','English');
  document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+route())a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  try {
    if(route()==='game') await gameView(mark);
    else if(route()==='agents') agentView();
    else {atlas=await data('atlas');if(mark===ticket)atlasView();}
  }catch(e){if(mark===ticket){console.error(e);showError();}}
}
$('lang').onclick=()=>{lang=t('zh','en');write('lang',lang);render();};
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});render();
