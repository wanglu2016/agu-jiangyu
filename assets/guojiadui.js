/* “国家队”页：历次出手的事实（手工整理，附出处）+ 用 data.js 实时计算的水位与涨跌。
   EVENTS 里的月份是公告或报道的月份；k：buy 托底，sell 减持降温；span：标出的月数。 */
"use strict";

// ================================================================ 事实（每条都有出处）
const S = {
  chinanews08: ['中国新闻网（每日经济新闻）：中央汇金增持四大国有行，历史上出手五次，2023年10月12日', 'https://www.chinanews.com.cn/cj/2023/10-12/10092600.shtml'],
  cls09: ['财联社：汇金历次增持回顾，2023年10月', 'https://www.cls.cn/detail/1482648'],
  jiemian13: ['界面新闻：汇金增持历史回顾', 'https://www.jiemian.com/article/10272919.html'],
  nbdEtf: ['每日经济新闻：中央汇金历年买卖ETF回顾，2023年10月24日', 'https://www.nbd.com.cn/articles/2023-10-24/3068352.html'],
  wscn15: ['华尔街见闻（国金证券）：深度复盘2015，“国家队”如何行动', 'https://wallstreetcn.com/articles/3708390'],
  rmzx15: ['人民政协网（新京报）：21家券商出资不低于1200亿元，2015年7月7日', 'https://www.rmzxw.com.cn/c/2015-07-07/529253.shtml'],
  thepaper15: ['澎湃新闻：54小时十大救市措施全解读，2015年7月6日', 'https://www.thepaper.cn/newsDetail_forward_1348782'],
  qz15: ['前瞻网：21家券商资金一次足额划拨证金公司，2015年7月7日', 'https://www.qianzhan.com/indynews/detail/284/150707-dcffe331.html'],
  cls18: ['财联社：历次国家队进场复盘', 'https://www.cls.cn/detail/2432109'],
  thepaper23: ['澎湃新闻：汇金时隔八年再增持四大行，2023年10月12日', 'https://www.thepaper.cn/newsDetail_forward_24905123'],
  stcn24: ['证券时报：中央汇金增持四大行，将长期支持其稳健发展，2024年4月12日', 'https://www.stcn.com/article/detail/1174656.html'],
  cls24: ['财联社：中央汇金半年内第三次出手护盘，2024年2月6日', 'https://www.cls.cn/detail/1591772'],
  bbn24: ['北京商报：“国家队”出手，加大ETF增持力度，2024年2月6日', 'https://news.10jqka.com.cn/20240206/c654878665.shtml'],
  ifeng26: ['《财经》：金融监管部门联手力挺，千亿增量资金有望入市，2026年11月', 'https://finance.ifeng.com/c/8xjVy226LUX'],
  xh26: ['新华网（中国人民银行）：三部门召开支持资本市场两项工具座谈会，2026年11月2日', 'https://www.news.cn/fortune/20261102/871d29b4b44b4c238022d3ae90db6bdc/c.html'],
  yicai25: ['第一财经：中央汇金公司、央行、金融监管总局发声，2025年4月8日', 'https://www.yicai.com/news/102557591.html'],
  xh25: ['新华网：中央汇金发挥类“平准基金”作用，2025年4月8日', 'https://www.news.cn/fortune/20250408/b73e517367074e94846a9af62ac8937d/c.html'],
  sina2611: ['第一财经：中央汇金类“平准基金”功能再明确，2026年11月5日', 'https://finance.sina.cn/2026-11-05/detail-inixsvxu9415996.d.html'],
  pbc25: ['中国人民银行：货币当局资产负债表（2025年）', 'https://nanjing.pbc.gov.cn/diaochatongjisi/attachDir/2025/12/2025121515580678224.htm'],
  pbc24: ['中国人民银行：货币当局资产负债表（2024年）', 'https://camlmac.pbc.gov.cn/diaochatongjisi/attachDir/2025/11/2025111416402849859.htm'],
  lxr: ['理杏仁：央行资产负债表（2026年6月）', 'https://www.lixinger.com/equity/macro/central-bank-balance-sheet'],
  jiemian25: ['界面新闻：“国家队”来了，央企宣布增持，2025年4月', 'https://m.jiemian.com/article/12578543.html'],
  cls26a: ['财联社：沪深北交易所融资保证金比例提高至100%，2026年1月14日', 'https://www.cls.cn/detail/2257206'],
  yicai26a: ['第一财经：融资杠杆从1.25倍降至1倍，2026年1月14日', 'https://www.yicai.com/news/103004667.html'],
  stcn26: ['证券时报：基金季报印证“国家队”调仓，核心宽基份额回落，2026年1月', 'https://www.stcn.com/article/detail/3607554.html'],
  star26: ['The Star（彭博）：China US$68bil exit alters stock playbook，2026年1月27日', 'https://www.thestar.com.my/business/business-news/2026/01/27/china-us68bil-exit-alters-stock-playbook'],
  bbg26: ['Bloomberg：China’s “National Team” Cut ETF Stakes Below 20% Disclosure Mark，2026年4月22日', 'https://www.bloomberg.com/news/articles/2026-04-22/china-s-national-team-retreats-as-key-etf-holder-after-selling'],
  ths26: ['同花顺财经：国家队赎回、科技主题崛起，ETF大洗牌，2026年7月6日', 'https://fund.10jqka.com.cn/20260706/c677988154.shtml'],
  zqzx26: ['证券之星：7月ETF净流入4778亿元，2026年8月3日', 'https://wap.stockstar.com/detail/SS2026080300028886'],
  dfcf26: ['第一财经（东方财富转载）：“国家队”率先出手护盘，2026年7月20日', 'https://finance.eastmoney.com/a/202607203811889342.html'],
  yicai26b: ['第一财经：“国家队”加速集结，稳市资金下场呵护A股基本盘，2026年7月20日', 'https://www.yicai.com/news/103284034.html'],
  stcn2611: ['证券时报（证券之星转载）：“国家队”护盘过程中各类机构均为净买入，2026年11月27日', 'https://wap.stockstar.com/detail/SS2026112700021115'],
  hexun26: ['和讯（虎嗅转载）：国家队4.38万亿持仓，谁在守、谁在调，2026年11月13日', 'https://www.huxiu.com/article/4905437.html'],
  cj26: ['《财经》（新浪转载）：A股下探3600点，国家队买了谁，2026年11月3日', 'https://finance.sina.cn/2026-11-03/detail-inixmswc8758401.d.html'],
  csrc26: ['新华财经：中长期资金近两年净买入A股超1.5万亿元，2026年11月2日', 'https://www.cnfin.com/yw-lb/detail/20261102/4489953_1.html'],
  zqrb25: ['证券日报（同花顺转载）：上半年末中央汇金持仓ETF市值达1.28万亿元，2025年9月1日', 'https://news.10jqka.com.cn/20250901/c670782405.shtml'],
  jjb25: ['同花顺财经：中央汇金6月底ETF持仓超1.28万亿元，2025年9月1日', 'https://news.10jqka.com.cn/20250901/c670782401.shtml'],
  tx25: ['中国基金报（天相投顾数据）：2025年末汇金持有ETF总市值1.53万亿元', 'https://www.chnfund.com/article/AR91daf6cb-19e9-ae7f-5cd1-3a205b406158'],
  sfc25: ['21世纪经济报道：中国信达等四家金融机构股权划转至中央汇金，2025年2月14日', 'https://www.sfccn.com/2025/2-14/1MMDE1MjBfMTk5MTk1MQ.html'],
  jiemian25b: ['界面新闻：三大AMC划归后，中央汇金控参股券商已达8家，2025年', 'https://m.jiemian.com/article/12355468.html'],
  bank26: ['凤凰网财经：财政部统筹推进国有金融机构资本补充，2026年', 'https://finance.ifeng.com/c/8wCiml0NvCn'],
  bank25: ['第一财经：财政部5000亿注资四家大行，2025年6月', 'https://www.yicai.com/news/102686975.html']
};

const EVENTS = [
  { m: '2008-09', d: '2008年9月18日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '首次在二级市场增持工、中、建三行',
    x: '汇金宣布在二级市场自主购入工商银行、中国银行、建设银行的股票，承诺期一年，期间共买入三行股票<b>4.91亿股</b>。消息出来的第二天，上证指数涨了9.45%；但真正的底还要再等一个多月，在1664点。',
    src: ['chinanews08'] },
  { m: '2009-10', d: '2009年10月9日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '第二次增持三大行',
    x: '工、中、建三行公告收到汇金通知，汇金已通过上交所交易系统买入，增持三行的A股股份。',
    src: ['cls09'] },
  { m: '2011-10', d: '2011年10月10日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '增持工、农、中、建四行',
    x: '汇金宣布“为支持国有重点金融机构的稳健经营和发展，稳定国有商业银行股价”，在二级市场自主购入四行股票，即日开始操作。',
    src: ['cls09', 'chinanews08'] },
  { m: '2012-10', d: '2012年10月10日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '再次增持四大行，承诺期六个月',
    x: 'A股持续低迷，汇金宣布从10月10日起在二级市场购入四大行股票，承诺期6个月。',
    src: ['cls09', 'jiemian13'] },
  { m: '2013-06', d: '2013年6月', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '“钱荒”里增持银行股，并大手笔买入ETF',
    x: '6月13日公告增持四大行，以及光大银行、新华保险；6月下旬“钱荒”中上证指数跌破2000点，汇金又大量申购指数ETF，主要是华夏上证50、华安上证180、华泰柏瑞沪深300和华夏沪深300。这是汇金第一次出现在ETF的持有人名单里。',
    src: ['jiemian13', 'nbdEtf'] },
  { m: '2015-05', d: '2015年5月26–28日', k: 'sell', tag: '汇金减持', who: '中央汇金', tt: '牛市高点附近卖出大行股票和ETF',
    x: '5月26日，汇金在场内卖出工商银行<b>16.29亿元</b>、建设银行<b>19.06亿元</b>；28日公告“近期出售了部分增持股份和ETF”。2014年下半年到2015年上半年，它已陆续卖出几只宽基ETF的部分持仓。半个月后，上证指数在5178点见顶。',
    src: ['wscn15', 'nbdEtf'] },
  { m: '2015-07', d: '2015年7月4–8日', k: 'buy', tag: '救市', who: '证金公司、中央汇金、21家券商、央行', tt: '股灾救市：证金拿着央行的流动性入场',
    x: '6月15日到7月3日，上证指数14个交易日跌了28.6%。7月4日，21家券商以6月底净资产的15%出资、合计不低于1200亿元买蓝筹ETF（实际到账超过<b>1280亿元</b>，交给证金公司统一投资）；7月5日，证监会公告央行将“协助通过多种形式”给证金公司流动性支持；汇金增持了6只ETF。券商研究估计，这一轮救市动用的资金接近<b>1.5万亿元</b>。下跌在7月9日附近止住，但8月、2016年1月又跌了两轮。',
    src: ['thepaper15', 'rmzx15', 'qz15', 'wscn15', 'nbdEtf'] },
  { m: '2018-10', d: '2018年10月19日前后', k: 'buy', tag: '纾困', who: '地方国资、国新、诚通等', tt: '股权质押纾困，“政策底”',
    x: '贸易摩擦、经济下行和股权质押风险叠加，上证指数跌到2449点附近。10月19日前后，高层和“一行两会”密集表态；地方国资和国新、诚通等平台参与增持和纾困，主线是化解质押爆仓的风险，而不是全市场扫货。',
    src: ['cls18'] },
  { m: '2023-10', d: '2023年10月11日、23日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '时隔八年再增持四大行，并公告买入ETF',
    x: '10月11日，汇金增持四大行A股合计约<b>4.77亿元</b>，承诺六个月内继续增持；到2024年4月，累计增持的股份按当时股价约52亿元。10月23日，汇金公告“今日买入ETF，并将在未来继续增持”。',
    src: ['thepaper23', 'stcn24', 'jiemian13'] },
  { m: '2024-02', d: '2024年2月6日', k: 'buy', tag: '汇金增持', who: '中央汇金', tt: '扩大ETF增持范围，加大增持力度',
    x: '1月底小盘股踩踏，上证指数2月5日盘中跌到2635点。2月6日，汇金公告已扩大ETF增持范围，将持续加大增持力度、扩大增持规模；证监会当天表态支持。这一次除了沪深300，中证1000 ETF的成交也明显放大。',
    src: ['cls24', 'bbn24'] },
  { m: '2024-09', d: '2024年9月24日', k: 'buy', tag: '央行工具', who: '中国人民银行等', tt: '一揽子政策：创设两项支持股市的工具',
    x: '央行宣布创设“证券、基金、保险公司互换便利”和“股票回购增持专项再贷款”，让机构和上市公司可以拿到钱买股票。到2026年11月，互换便利余额<b>1050亿元</b>，回购增持贷款签约约4400亿元、累计发放超过2800亿元。这一次不是国家队直接买入，而是给“一起扛”的人递钱。',
    src: ['ifeng26', 'xh26'] },
  { m: '2025-04', d: '2025年4月7–8日', k: 'buy', tag: '类平准基金', who: '中央汇金、央行、诚通、国新', tt: '关税冲击，汇金第一次明说自己是类“平准基金”',
    x: '4月7日上证指数跌了7.34%，汇金尾盘公告“已再次增持ETF，未来将继续增持”；8日答记者问时说，汇金是资本市场上的“国家队”，发挥类“平准基金”作用；央行随即表示必要时向汇金提供充足的再贷款。诚通、国新同时宣布增持。当月，央行“对其他金融性公司债权”从6595亿元升到<b>10295亿元</b>。',
    src: ['yicai25', 'xh25', 'sina2611', 'jiemian25', 'pbc25'] },
  { m: '2026-01', d: '2026年1月–2月', span: 2, k: 'sell', tag: '减持降温', who: '中央汇金、交易所', tt: '指数逼近4200点，融资保证金提回100%，汇金大幅减持宽基ETF',
    x: '1月14日，沪深北交易所把融资保证金最低比例从80%提回100%。对照基金四季报，华泰柏瑞沪深300ETF在1月21日的总份额只有719.78亿份，已经低于汇金两家机构2025年末持有的<b>735.13亿份</b>，华夏上证50ETF等也一样。彭博行业研究估计，截至1月22日的六个交易日里，汇金在14只ETF上卖出约675亿美元。',
    src: ['cls26a', 'yicai26a', 'stcn26', 'star26'] },
  { m: '2026-04', d: '2026年4月–5月', span: 2, k: 'sell', tag: '减持降温', who: '中央汇金', tt: '一季报：汇金在主要ETF的持有比例降到20%以下',
    x: '一季报显示，汇金在多只主要宽基ETF里已不再是持有20%以上的持有人，连原来九成多由国家队持有的华安上证180ETF也是如此。券商研究认为，4–5月市场再度过热时国家队又减持了一轮。上半年，挂钩沪深300的ETF规模合计减少<b>9236亿元</b>；华泰柏瑞沪深300ETF到6月末只剩189.15亿份，约为汇金2025年末持有份额的四分之一。',
    src: ['bbg26', 'ths26'] },
  { m: '2026-07', d: '2026年7月', k: 'buy', tag: '稳市资金', who: '国新、诚通、汇金重仓的ETF、保险资金', tt: '科技股急跌，股票ETF单月净流入创纪录',
    x: '全球科技股回调，半导体、存储芯片轮番下跌，创业板指7月跌了23%，科创50跌了近26%。当月股票型ETF净流入<b>4778亿元</b>，是此前纪录的两倍多；7月19日，国新宣布已动用超500亿元再贷款及配套资金增持央企股票，诚通累计投入近百亿元；20日证监会主席表示全力维护市场平稳运行，五大保险公司表态加仓宽基ETF。',
    src: ['zqzx26', 'dfcf26', 'yicai26b'] },
  { m: '2026-10', d: '2026年10月起', k: 'buy', tag: '稳市资金', who: '国家队与中长期资金', tt: '再度急跌，宽基蓝筹ETF净申购约4000亿元',
    x: '10月初起海外科技股剧烈震荡，A股波动加大，“国家队”入市护盘。到11月下旬，股票型ETF净申购近<b>8000亿元</b>，其中沪深300、上证50等宽基蓝筹ETF约4000亿元；上市公司回购增持实施近600亿元。11月2日，央行会同金融监管总局、证监会召开两项工具座谈会。',
    src: ['stcn2611', 'xh26', 'cj26'] }
];

// 汇金控股的上市金融机构（按今天的名单往回算；中信建投汇金是第二大股东，不计入）
const HJ_BIG4 = ['601398', '601288', '601988', '601939'];
const HJ_OTHER = ['601818', '601336', '601995', '601881', '000166', '601788', '601059', '601198'];

// 汇金持有ETF的几个时点
const ETF_ROWS = [
  ['2013年二季度', '第一次出现在华泰柏瑞沪深300ETF的持有人名单里', '', 'jjb25'],
  ['2014年下半年–2015年上半年', '卖出了几只ETF的部分持仓', '', 'nbdEtf'],
  ['2015年下半年', '增持华夏上证50、华安上证180、华泰柏瑞沪深300等6只ETF', '', 'nbdEtf'],
  ['2023年10月23日', '公告买入ETF，并将继续增持', '', 'jiemian13'],
  ['2025年6月末', '汇金与汇金资管合计持有ETF的市值', '1.28万亿元', 'zqrb25'],
  ['2025年12月末', '持有ETF的市值（3758.65亿份）', '1.53万亿元', 'tx25'],
  ['2026年1月21日', '华泰柏瑞沪深300ETF总份额，已低于汇金2025年末持有的735.13亿份', '719.78亿份', 'stcn26'],
  ['2026年3月末', '多只主要ETF里汇金持有降到20%披露线以下', '', 'bbg26'],
  ['2026年6月末', '华泰柏瑞沪深300ETF总份额，约为汇金2025年末持有的25.7%', '189.15亿份', 'ths26'],
  ['2026年10–11月', '沪深300、上证50等宽基蓝筹ETF净申购', '约4000亿元', 'stcn2611']
];

// ================================================================ 数据
const DATA = window.AGU_DATA, EX = window.AGU_EXTRA;
const MONTHS = DATA.months, NM = MONTHS.length, LAST = NM - 1, TOT = DATA.tot;
const raw = Uint8Array.from(atob(DATA.caps), c => c.charCodeAt(0));
const Q = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
let off = 0;
const CO = DATA.co.map((c, j) => {
  const o = { j, code: c[0], name: c[1], a: c[4], b: c[5] };
  const n = o.b - o.a + 1; o.v = new Float32Array(n);
  for (let i = 0; i < n; i++) o.v[i] = Math.pow(10, Q[off + i] / 9000 - 2);
  off += n; return o;
});
const cap = (o, t) => (!o || t < o.a || t > o.b) ? 0 : o.v[t - o.a];
const byCode = new Map(CO.map(o => [o.code, o]));
const mi = m => MONTHS.indexOf(m);
const GDP = EX.gdp;
const gdpAt = t => { const y = +MONTHS[t].slice(0, 4), m = +MONTHS[t].slice(5); return GDP[y - 1] + (GDP[y] - GDP[y - 1]) * m / 12; };
const SEA = MONTHS.map((_, t) => TOT[t] / gdpAt(t) * 100);
const LAND = new Float64Array(NM); LAND[0] = 1;
for (let t = 1; t < NM; t++) { let a = 0, b = 0; for (const o of CO) if (t > o.a && t <= o.b) { a += o.v[t - 1 - o.a]; b += o.v[t - o.a]; } LAND[t] = LAND[t - 1] * (a > 0 ? b / a : 1); }
const BANK = DATA.sec[DATA.sectors.findIndex(s => s[0] === 'bank')];
const SEA_LO = 60, SEA_HI = 80;

// ================================================================ 格式
const fmtYi = v => v >= 10000 ? (v / 10000).toFixed(v >= 100000 ? 1 : 2) + '万亿' : Math.round(v).toLocaleString('zh-CN') + '亿';
const pct = (v, d = 1) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) + '%';
const pctC = (v, d = 1) => `<span class="${v >= 0 ? 'up' : 'dn'}">${pct(v, d)}</span>`;
const ym = t => { const [y, m] = MONTHS[t].split('-'); return `${y}年${+m}月`; };
const ymS = t => { const [y, m] = MONTHS[t].split('-'); return `${y}.${+m}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = s => String(s).replace(/<[^>]+>/g, '');
const $ = id => document.getElementById(id);
const cssv = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const CN = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'];
const cn = n => CN[n] !== undefined ? CN[n] : String(n);

// ================================================================ 图表小工具
const tt = $('tt');
function tip(html, cx, cy) {
  tt.innerHTML = html; tt.hidden = false;
  const w = tt.offsetWidth, h = tt.offsetHeight;
  tt.style.left = Math.max(6, Math.min(cx + 14, innerWidth - w - 8)) + 'px';
  tt.style.top = Math.max(6, (cy + 16 + h > innerHeight ? cy - h - 12 : cy + 16)) + 'px';
}
const untip = () => { tt.hidden = true; };
function svgIn(el, h, label) {
  el.textContent = '';
  const w = Math.max(120, el.clientWidth);
  const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label || '');
  return { svg, w, h };
}
const narrow = () => innerWidth < 640;
function yearAxis(g, x, y, i0, i1, w) {
  const span = (i1 - i0) / 12, step = span > 20 ? (w < 520 ? 5 : w < 800 ? 3 : 2) : span > 8 ? 2 : 1;
  for (let yr = 2000; yr <= 2026; yr += 1) { const i = mi(`${yr}-01`); if (i < i0 || i > i1 || (yr - 2000) % step) continue;
    g.append('text').attr('class', 'tick').attr('x', x(i)).attr('y', y).attr('text-anchor', 'middle').text(yr); }
}
function timeCursor(svg, { x, i0, i1, top, bot, left, right, show, click }) {
  const line = svg.append('line').attr('y1', top).attr('y2', bot).attr('stroke', cssv('--fg-3')).attr('stroke-width', 1).attr('visibility', 'hidden');
  const hit = svg.append('rect').attr('x', left).attr('y', top).attr('width', Math.max(1, right - left)).attr('height', Math.max(1, bot - top)).attr('fill', 'transparent').attr('tabindex', 0).style('outline-offset', '2px');
  let cur = i1;
  const at = (t, cx, cy) => { cur = Math.max(i0, Math.min(i1, t)); line.attr('x1', x(cur)).attr('x2', x(cur)).attr('visibility', 'visible');
    if (cx === undefined) { const r = svg.node().getBoundingClientRect(); cx = r.left + x(cur); cy = r.top + top + 10; }
    tip(show(cur), cx, cy); };
  const pick = ev => Math.round(x.invert(d3.pointer(ev, svg.node())[0]));
  hit.on('pointermove pointerdown', ev => at(pick(ev), ev.clientX, ev.clientY))
     .on('pointerleave blur', () => { line.attr('visibility', 'hidden'); untip(); })
     .on('focus', () => at(cur))
     .on('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: 12, PageDown: -12 }[ev.key]; if (d) { ev.preventDefault(); at(cur + d); } if (ev.key === 'Enter' && click) click(cur); });
  if (click) hit.style('cursor', 'pointer').on('click', ev => click(pick(ev)));
  return hit;
}
const rows = (...r) => r.map(([k, v, c]) => `<div class="r"><span>${c ? `<i style="background:${c}"></i>` : ''}${k}</span><b>${v}</b></div>`).join('');

// ================================================================ 计算
const chg = (a, b) => (LAND[b] / LAND[a] - 1) * 100;
EVENTS.forEach((e, i) => {
  e.i = i; e.t = mi(e.m); e.span = e.span || 1;
  const t = e.t, b = t - 1;
  let pk = 0; for (let s = Math.max(0, b - 12); s <= b; s++) pk = Math.max(pk, LAND[s]);
  e.seaB = SEA[b]; e.seaT = SEA[t];
  e.dd = (LAND[b] / pk - 1) * 100;
  e.m0 = chg(b, t);
  e.f = {}; for (const h of [1, 3, 12, 36]) e.f[h] = t + h <= LAST ? chg(t, t + h) : null;
  let lo = LAND[t], lt = t; for (let s = t; s <= Math.min(LAST, t + 12); s++) if (LAND[s] < lo) { lo = LAND[s]; lt = s; }
  e.lowAfter = (lo / LAND[t] - 1) * 100; e.lowAt = lt; e.lowFull = t + 12 <= LAST;
});
const BUYS = EVENTS.filter(e => e.k === 'buy'), SELLS = EVENTS.filter(e => e.k === 'sell');
const ALLF12 = []; for (let t = 0; t + 12 <= LAST; t++) ALLF12.push(chg(t, t + 12));
const ALLMED12 = d3.median(ALLF12);
const eventAt = t => EVENTS.filter(e => t >= e.t && t < e.t + e.span);

// 某个月：市值前300 / 其余（按上月末市值，市值加权）、中位数、上涨家数，三组中位数
const SPLIT = new Map();
function split(t) {
  if (SPLIT.has(t)) return SPLIT.get(t);
  const arr = [];
  for (const o of CO) if (t - 1 >= o.a && t <= o.b) arr.push([o.v[t - 1 - o.a], o.v[t - o.a]]);
  arr.sort((p, q) => q[0] - p[0]);
  const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
  const big = arr.slice(0, 300), rest = arr.slice(300), tiny = arr.slice(-1000), mid = arr.slice(300, Math.max(300, arr.length - 1000));
  const r = a => a.map(p => (p[1] / p[0] - 1) * 100);
  const all = r(arr);
  const s = { n: arr.length, big: (sum(big, 1) / sum(big, 0) - 1) * 100, rest: (sum(rest, 1) / sum(rest, 0) - 1) * 100,
    med: d3.median(all), up: all.filter(v => v > 0).length / all.length * 100,
    gBig: d3.median(r(big)), gMid: d3.median(r(mid)), gTiny: d3.median(r(tiny)) };
  SPLIT.set(t, s); return s;
}
const realm = t => {
  const a = HJ_BIG4.reduce((s, c) => s + cap(byCode.get(c), t), 0), b = HJ_OTHER.reduce((s, c) => s + cap(byCode.get(c), t), 0);
  return { big4: a / TOT[t] * 100, other: b / TOT[t] * 100, bank: BANK[t] / TOT[t] * 100, big4Cap: a };
};

// ================================================================ 页首
function drawFacts() {
  const sb = d3.median(BUYS, e => e.seaB), ss = d3.median(SELLS, e => e.seaB);
  const done = BUYS.filter(e => e.f[12] !== null), upN = done.filter(e => e.f[12] > 0).length, med = d3.median(done, e => e.f[12]);
  const t16 = mi('2016-01'); let hiT = t16; for (let t = t16; t <= LAST; t++) if (SEA[t] > SEA[hiT]) hiT = t;
  $('facts').innerHTML = [
    [`${Math.round(sb)}<small>%</small>`, `<b>托底</b>时的海平面：出手前一个月末，${cn(BUYS.length)}次的中位数`],
    [`${Math.round(ss)}<small>%</small>`, `<b>减持降温</b>时的海平面，${cn(SELLS.length)}次的中位数；${ym(hiT)}升到 ${Math.round(SEA[hiT])}%，是2015年以来最高`],
    [`${upN}<small>/${done.length}</small>`, `托底之后一年，老公司市值上涨的次数；中位数 <b>${pct(med, 0)}</b>，全部月份的中位数是 ${pct(ALLMED12, 0)}`]
  ].map(([n, k]) => `<li><span class="n num">${n}</span><span class="k">${k}</span></li>`).join('');
}
function drawHero() {
  const el = $('heroChart'), { svg, w, h } = svgIn(el, el.clientHeight, '海平面曲线与国家队历次出手的位置');
  const top = 30, bot = h - 26, x = d3.scaleLinear([0, LAST], [6, w - 6]), y = d3.scaleLinear([0, 150], [bot, top]);
  const area = k => d3.area().x((d, i) => x(i)).y0(h).y1(d => y(d * k)).curve(d3.curveMonotoneX)(SEA);
  svg.append('path').attr('d', area(1)).attr('fill', cssv('--water'));
  svg.append('path').attr('d', area(0.6)).attr('fill', cssv('--water-2')).attr('opacity', .5);
  [0.82, 0.64, 0.46].forEach((k, i) => svg.append('path').attr('d', d3.line().x((d, j) => x(j)).y(d => y(d * k)).curve(d3.curveMonotoneX)(SEA)).attr('fill', 'none').attr('stroke', cssv('--water-line')).attr('stroke-width', 1).attr('stroke-dasharray', i % 2 ? '3 5' : null));
  const gold = cssv('--gold');
  svg.append('rect').attr('x', 0).attr('width', w).attr('y', y(SEA_HI)).attr('height', y(SEA_LO) - y(SEA_HI)).attr('fill', cssv('--band'));
  [SEA_HI, SEA_LO].forEach(v => svg.append('text').attr('class', 'hl halo').attr('x', 10).attr('y', y(v) - 5).style('fill', gold).text(v + '%'));
  svg.append('path').attr('d', d3.line().x((d, j) => x(j)).y(d => y(d)).curve(d3.curveMonotoneX)(SEA)).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 1.5).attr('opacity', .78);
  const step = w < 520 ? 5 : w < 900 ? 3 : 2;
  for (let yr = 2000; yr <= 2026; yr += step) svg.append('text').attr('class', 'hl').attr('x', Math.max(16, Math.min(w - 16, x(mi(`${yr}-01`))))).attr('y', h - 8).attr('text-anchor', 'middle').text(yr);
  // 出手的位置：竖线 + 点
  const buy = cssv('--buy'), sell = cssv('--sell'), sea = cssv('--sea');
  for (const e of EVENTS) {
    const cx = x(e.t), cy = y(SEA[e.t]);
    svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', cy).attr('y2', bot).attr('stroke', e.k === 'buy' ? buy : sell).attr('stroke-width', 1).attr('opacity', .35);
    if (e.k === 'buy') svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 5).attr('fill', buy).attr('stroke', sea).attr('stroke-width', 1.5);
    else svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).attr('fill', sea).attr('stroke', sell).attr('stroke-width', 2.2);
  }
  const lab = (m, text, dy, anchor) => { const e = EVENTS.find(v => v.m === m); if (!e) return;
    svg.append('text').attr('class', 'hl big halo').attr('x', Math.max(8, Math.min(w - 8, x(e.t)))).attr('y', y(SEA[e.t]) + dy).attr('text-anchor', anchor).style('fill', e.k === 'buy' ? buy : sell).text(text); };
  if (w > 560) {
    lab('2008-09', '2008.9 汇金首次增持', 20, 'middle');
    lab('2015-05', '2015.5 汇金卖出', -12, 'end');
    lab('2015-07', '2015.7 救市', 22, 'start');
    lab('2024-02', '2024.2', 22, 'middle');
    lab('2026-04', '2026 减持', -14, 'end');
    lab('2026-10', '2026.10', 22, 'end');
  }
  timeCursor(svg, { x, i0: 0, i1: LAST, top, bot: h, left: 0, right: w,
    show: t => { const ev = eventAt(t); return `<div class="t">${ym(t)}</div>` + rows(['海平面', Math.round(SEA[t]) + '%'], ['全图市值', fmtYi(TOT[t]) + '元'], ['老公司市值当月', t ? pct(chg(t - 1, t)) : '—'])
      + ev.map(e => `<div class="s">${e.k === 'buy' ? '● 托底' : '○ 降温'}：${esc(e.tt)}</div>`).join(''); },
    click: t => { const e = EVENTS.find(v => t >= v.t && t < v.t + v.span); if (e) { pickEvent(e.i, true); } } });
}

// ================================================================ 一 点将
function drawRealm() {
  const el = $('pRealm'), small = narrow(), hgt = small ? 230 : 280, { svg, w } = svgIn(el, hgt, '汇金控股的上市金融机构占全图市值的份额');
  const m = { l: 36, r: 12, t: 12, b: 26 }, i0 = mi('2007-09');
  const R = d3.range(i0, NM).map(t => ({ t, ...realm(t) }));
  const x = d3.scaleLinear([i0, LAST], [m.l, w - m.r]), y = d3.scaleLinear([0, Math.ceil(d3.max(R, d => d.bank) / 5) * 5], [hgt - m.b, m.t]);
  const g = svg.append('g');
  y.ticks(5).forEach(v => { g.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    g.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); });
  yearAxis(g, x, hgt - 8, i0, LAST, w);
  const red = cssv('--cinnabar');
  svg.append('path').attr('d', d3.area().x(d => x(d.t)).y0(d => y(d.big4)).y1(d => y(d.big4 + d.other)).curve(d3.curveMonotoneX)(R)).attr('fill', red).attr('opacity', .4);
  svg.append('path').attr('d', d3.area().x(d => x(d.t)).y0(y(0)).y1(d => y(d.big4)).curve(d3.curveMonotoneX)(R)).attr('fill', red).attr('opacity', .9);
  svg.append('path').attr('d', d3.line().x(d => x(d.t)).y(d => y(d.bank)).curve(d3.curveMonotoneX)(R)).attr('fill', 'none').attr('stroke', cssv('--fg-3')).attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3');
  timeCursor(svg, { x, i0, i1: LAST, top: m.t, bot: hgt - m.b, left: m.l, right: w - m.r,
    show: t => { const d = realm(t); return `<div class="t">${ym(t)}</div>` + rows(['四大行', d.big4.toFixed(1) + '%', red], ['其他汇金控股', d.other.toFixed(1) + '%'], ['合计', (d.big4 + d.other).toFixed(1) + '%'], ['银行业', d.bank.toFixed(1) + '%']); } });
}
function initRealm() {
  let hi = mi('2007-09'), lo = mi('2010-01');
  for (let t = hi; t <= LAST; t++) { const v = realm(t); if (v.big4 + v.other > realm(hi).big4 + realm(hi).other) hi = t; }
  for (let t = lo; t <= LAST; t++) { const v = realm(t); if (v.big4 + v.other < realm(lo).big4 + realm(lo).other) lo = t; }
  const sh = t => { const v = realm(t); return v.big4 + v.other; };
  $('hjTiles').innerHTML = [
    [sh(LAST).toFixed(1) + '%', `${ym(LAST)}，汇金控股的上市金融机构占全图`],
    [sh(hi).toFixed(1) + '%', `最高：${ym(hi)}`],
    [sh(lo).toFixed(1) + '%', `2010年以来最低：${ym(lo)}`],
    ['4.38<small>万亿元</small>', '2026年9月末国家队的持股市值（Wind，前十大流通股东口径，不含ETF）']
  ].map(([v, k]) => `<div class="tile"><div class="v num">${v}</div><div class="k">${k}</div></div>`).join('');
  const t23 = mi('2023-10'), b4 = realm(t23).big4Cap;
  $('realmSay').innerHTML = `汇金从2023年10月到2024年4月增持四大行，按2024年4月12日的收盘价算约 <b>52亿元</b>；2023年10月末，四大行的市值合计 ${fmtYi(b4)}元，这笔钱约是它的 <b>万分之${Math.max(1, Math.round(52.29 / b4 * 10000))}</b>。买大行与其说是用钱托住股价，不如说是一个信号：控股股东亲自下场了。真正花大钱的是后来的ETF。`;
  $('t1').innerHTML = `按 Wind 的口径，2026年9月末国家队出现在上市公司前十大流通股东里的持股市值约4.38万亿元，八成在汇金一系；而汇金控股的上市金融机构本身就占全图的 <b>${sh(LAST).toFixed(1)}%</b>。它既是买家，也是这片版图上最大的地主之一。`;
  $('pbocAct').textContent = '2025年4月一个月，央行对其他金融性公司的债权增加约3700亿元。';
}

// ================================================================ 二 出手
let KIND = 'buy', SEL = EVENTS.findIndex(e => e.m === '2015-07');
function evList() { return EVENTS.filter(e => KIND === 'all' || e.k === KIND); }
function drawEvBtns() {
  $('evBtns').innerHTML = evList().map(e => `<button class="ev ${e.k}" data-i="${e.i}" aria-pressed="${e.i === SEL}"><i></i>${ymS(e.t)} ${esc(e.tag)}</button>`).join('');
  $('evBtns').querySelectorAll('button').forEach(b => b.onclick = () => pickEvent(+b.dataset.i));
}
function pickEvent(i, scroll) {
  SEL = i; const e = EVENTS[i];
  if (KIND !== 'all' && e.k !== KIND) { KIND = e.k; $('segKind').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === KIND)); }
  drawEvBtns(); drawStudy(); drawCard(); markRow();
  if (scroll) $('chushou').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  try { history.replaceState(null, '', '#ev=' + e.m); } catch (err) { /* 本地文件可能不允许 */ }
}
function path(e) { const b = e.t - 1, out = []; for (let k = -12; k <= 36; k++) { const s = b + k; if (s < 0 || s > LAST) continue; out.push([k, LAND[s] / LAND[b] * 100]); } return out; }
function drawStudy() {
  const el = $('pStudy'), small = narrow(), hgt = small ? 300 : 360, { svg, w } = svgIn(el, hgt, '出手前后三年老公司市值的走势');
  const m = { l: 40, r: 14, t: 14, b: 32 };
  const list = evList(), sel = EVENTS[SEL];
  const P = list.map(e => ({ e, p: path(e) }));
  const buyP = BUYS.map(path);
  const med = d3.range(-12, 37).map(k => { const v = buyP.map(p => (p.find(q => q[0] === k) || [])[1]).filter(v => v !== undefined); return v.length >= 4 ? [k, d3.median(v)] : null; }).filter(Boolean);
  const vals = P.flatMap(d => d.p.map(q => q[1])).concat(med.map(q => q[1]));
  const x = d3.scaleLinear([-12, 36], [m.l, w - m.r]), y = d3.scaleLog([Math.max(30, d3.min(vals) * 0.95), Math.min(260, d3.max(vals) * 1.05)], [hgt - m.b, m.t]);
  const g = svg.append('g');
  const yt = [40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 200, 250].filter(v => v >= y.domain()[0] && v <= y.domain()[1]);
  yt.forEach(v => { g.append('line').attr('class', v === 100 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    g.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v); });
  g.append('rect').attr('x', x(0)).attr('width', x(1) - x(0)).attr('y', m.t).attr('height', hgt - m.b - m.t).attr('fill', cssv('--band'));
  [-12, 0, 12, 24, 36].forEach(k => g.append('text').attr('class', 'tick').attr('x', x(k)).attr('y', hgt - 12).attr('text-anchor', 'middle').text(k === 0 ? '出手前月末' : (k > 0 ? '+' : '') + k + '个月'));
  g.append('text').attr('class', 'tick').attr('x', x(0.5)).attr('y', m.t + 12).attr('text-anchor', 'middle').text('当月');
  const line = d3.line().x(q => x(q[0])).y(q => y(q[1])).curve(d3.curveMonotoneX);
  const mute = cssv('--mute'), buy = cssv('--buy'), sell = cssv('--sell'), gold = cssv('--gold');
  for (const d of P) if (d.e.i !== SEL) {
    svg.append('path').attr('d', line(d.p)).attr('fill', 'none').attr('stroke', d.e.k === 'buy' ? mute : sell).attr('stroke-width', 1.1).attr('opacity', d.e.k === 'buy' ? .75 : .45);
    svg.append('path').attr('d', line(d.p)).attr('fill', 'none').attr('stroke', 'transparent').attr('stroke-width', 10).style('cursor', 'pointer')
      .on('click', () => pickEvent(d.e.i)).on('pointermove', ev => tip(`<div class="t">${ym(d.e.t)} · ${esc(d.e.tag)}</div><div class="s">${esc(d.e.tt)}</div><div class="s">点一下选中</div>`, ev.clientX, ev.clientY)).on('pointerleave', untip);
  }
  if (KIND !== 'sell' && med.length) {
    svg.append('path').attr('d', line(med)).attr('fill', 'none').attr('stroke', gold).attr('stroke-width', 2.4).attr('stroke-dasharray', '6 3');
    const lm = med[med.length - 1]; svg.append('text').attr('class', 'lab hp').attr('x', x(lm[0]) - 4).attr('y', y(lm[1]) - 8).attr('text-anchor', 'end').style('fill', gold).text('托底的中位数');
  }
  const sp = path(sel), col = sel.k === 'buy' ? buy : sell;
  svg.append('path').attr('d', line(sp)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 3);
  const le = sp[sp.length - 1];
  svg.append('circle').attr('cx', x(le[0])).attr('cy', y(le[1])).attr('r', 4).attr('fill', col);
  svg.append('text').attr('class', 'lab b hp').attr('x', Math.min(x(le[0]) + 6, w - m.r - 4)).attr('y', y(le[1]) + (le[0] > 30 ? -10 : 4)).attr('text-anchor', le[0] > 30 ? 'end' : 'start').style('fill', col).text(`${ymS(sel.t)} ${le[1].toFixed(0)}`);
  // 十字线
  const cur = svg.append('line').attr('y1', m.t).attr('y2', hgt - m.b).attr('stroke', cssv('--fg-3')).attr('visibility', 'hidden');
  const hit = svg.insert('rect', 'path').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', hgt - m.t - m.b).attr('fill', 'transparent');
  hit.on('pointermove', ev => { const k = Math.max(-12, Math.min(36, Math.round(x.invert(d3.pointer(ev, svg.node())[0]))));
      cur.attr('x1', x(k)).attr('x2', x(k)).attr('visibility', 'visible');
      const v = (sp.find(q => q[0] === k) || [])[1], mv = (med.find(q => q[0] === k) || [])[1], s = sel.t - 1 + k;
      tip(`<div class="t">${k === 0 ? '出手前一个月末' : (k > 0 ? '出手后 ' : '出手前 ') + Math.abs(k) + ' 个月'}${s >= 0 && s <= LAST ? '（' + ym(s) + '）' : ''}</div>` + rows([`${ymS(sel.t)} ${sel.tag}`, v !== undefined ? v.toFixed(1) : '—', col], ...(KIND !== 'sell' && mv !== undefined ? [['托底的中位数', mv.toFixed(1), gold]] : [])), ev.clientX, ev.clientY); })
    .on('pointerleave', () => { cur.attr('visibility', 'hidden'); untip(); });
}
function kv(e) {
  const f = h => e.f[h] === null ? '<span style="color:var(--fg-3)">还没到</span>' : pctC(e.f[h]);
  return `<dl class="kv"><dt>出手前一个月末的海平面</dt><dd>${Math.round(e.seaB)}%</dd>
    <dt>此前一年最大回撤</dt><dd>${e.dd > -0.5 ? '在高点附近' : pctC(e.dd)}</dd>
    <dt>出手当月</dt><dd>${pctC(e.m0)}</dd>
    <dt>此后 1 个月</dt><dd>${f(1)}</dd><dt>此后 3 个月</dt><dd>${f(3)}</dd><dt>此后 1 年</dt><dd>${f(12)}</dd><dt>此后 3 年</dt><dd>${f(36)}</dd>
    <dt>此后一年里的最低点</dt><dd>${e.lowAfter < -0.05 ? pctC(e.lowAfter) + ` <small style="font-weight:400;color:var(--fg-3)">${ymS(e.lowAt)}</small>` : '当月就是'}${e.lowFull ? '' : ' <small style="font-weight:400;color:var(--fg-3)">（未满一年）</small>'}</dd></dl>`;
}
function drawCard() {
  const e = EVENTS[SEL];
  $('evCard').innerHTML = `<h4>${esc(e.d)} · ${esc(e.tt)} <span class="tag ${e.k}">${e.k === 'buy' ? '托底' : '降温'} · ${esc(e.tag)}</span><small>${esc(e.who)}</small></h4>
    <div class="body"><div><p>${e.x}</p><div class="src">出处：${e.src.map(k => `<a href="${S[k][1]}" target="_blank" rel="noopener">${esc(S[k][0])}</a>`).join('；')}</div></div>${kv(e)}</div>`;
}
function drawEvTable() {
  const f = v => v === null ? '<span style="color:var(--fg-3)">—</span>' : pctC(v);
  $('tEv').innerHTML = `<thead><tr><th>月份</th><th class="l">　</th><th class="l who">谁</th><th>海平面</th><th>此前一年最大回撤</th><th>当月</th><th>此后3个月</th><th>此后1年</th><th>此后3年</th><th>此后还跌</th></tr></thead><tbody>`
    + EVENTS.map(e => `<tr class="pick" data-i="${e.i}"><td>${ymS(e.t)}</td><td class="l"><span class="tag ${e.k}">${esc(e.tag)}</span></td><td class="l who">${esc(e.who.length > 12 ? e.who.slice(0, 11) + '…' : e.who)}</td><td>${Math.round(e.seaB)}%</td><td>${e.dd > -0.5 ? '<span style="color:var(--fg-3)">高点</span>' : pctC(e.dd)}</td><td>${pctC(e.m0)}</td><td>${f(e.f[3])}</td><td>${f(e.f[12])}</td><td>${f(e.f[36])}</td><td>${e.lowAfter < -0.05 ? pctC(e.lowAfter) : '—'}</td></tr>`).join('') + '</tbody>';
  $('tEv').querySelectorAll('tr.pick').forEach(r => { r.onclick = () => pickEvent(+r.dataset.i, true); });
  markRow();
}
function markRow() { $('tEv').querySelectorAll('tr.pick').forEach(r => r.classList.toggle('sel', +r.dataset.i === SEL)); }
function initStudyText() {
  const sb = d3.median(BUYS, e => e.seaB), dd = d3.median(BUYS, e => e.dd);
  const done = BUYS.filter(e => e.f[12] !== null), upN = done.filter(e => e.f[12] > 0).length, med = d3.median(done, e => e.f[12]);
  const deep = BUYS.filter(e => e.lowAfter <= -10), e08 = EVENTS.find(e => e.m === '2008-09');
  $('t2').innerHTML = `${cn(BUYS.length)}次托底，出手前一个月末的海平面中位数是 <b>${Math.round(sb)}%</b>，此前一年老公司市值从高点跌去的中位数是 ${Math.abs(dd).toFixed(0)}%。从出手当月末算，有一年后数据的${cn(done.length)}次里<b>${cn(upN)}次上涨</b>，中位数 ${pct(med, 0)}；全部月份往后看一年，中位数是 ${pct(ALLMED12, 0)}。</p><p>但有<b>${cn(deep.length)}次</b>，出手之后一年内又跌了10%以上。2008年9月汇金第一次增持后，老公司市值又跌了 ${Math.abs(e08.lowAfter).toFixed(0)}%，底在${ym(e08.lowAt)}。政策底和市场底之间，常常隔着几个月。`;
}

// ================================================================ 三 托底
function drawDumb() {
  const el = $('pDumb'), small = narrow();
  const list = EVENTS.map(e => ({ e, s: split(e.t) }));
  const rowH = 26, m = { l: small ? 92 : 150, r: small ? 46 : 70, t: 24, b: 26 }, hgt = m.t + m.b + rowH * list.length;
  const { svg, w } = svgIn(el, hgt, '每次出手当月市值前300的公司与其余公司的涨跌');
  const lo = Math.floor(Math.min(0, d3.min(list, d => Math.min(d.s.big, d.s.rest))) / 5) * 5, hi = Math.ceil(Math.max(0, d3.max(list, d => Math.max(d.s.big, d.s.rest))) / 5) * 5;
  const x = d3.scaleLinear([lo, hi], [m.l, w - m.r]);
  const g = svg.append('g');
  d3.range(lo, hi + 1, 5).forEach(v => { g.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t - 6).attr('y2', hgt - m.b + 4);
    if (v % 10 === 0 || !small) g.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', hgt - 8).attr('text-anchor', 'middle').text((v > 0 ? '+' : '') + v + '%'); });
  g.append('text').attr('class', 'tick').attr('x', w - 2).attr('y', m.t - 10).attr('text-anchor', 'end').text('上涨的公司');
  const big = cssv('--big'), sm = cssv('--small'), buy = cssv('--buy'), sell = cssv('--sell'), panel = cssv('--panel');
  list.forEach((d, i) => {
    const cy = m.t + rowH * i + rowH / 2, e = d.e, s = d.s;
    const row = svg.append('g').style('cursor', 'pointer').on('click', () => pickEvent(e.i, true))
      .on('pointermove', ev => tip(`<div class="t">${ym(e.t)} · ${esc(e.tag)}</div>` + rows(['市值前300', pct(s.big), big], ['其余公司', pct(s.rest), sm], ['全部公司的中位数', pct(s.med)], ['上涨的公司', Math.round(s.up) + '%']) + `<div class="s">${esc(e.tt)}</div>`, ev.clientX, ev.clientY))
      .on('pointerleave', untip);
    row.append('rect').attr('x', 0).attr('y', cy - rowH / 2).attr('width', w).attr('height', rowH).attr('fill', e.i === SEL ? cssv('--band') : 'transparent');
    if (e.k === 'buy') row.append('circle').attr('cx', 6).attr('cy', cy).attr('r', 4).attr('fill', buy);
    else row.append('circle').attr('cx', 6).attr('cy', cy).attr('r', 3.5).attr('fill', 'none').attr('stroke', sell).attr('stroke-width', 2);
    row.append('text').attr('class', 'lab').attr('x', 16).attr('y', cy + 4).text(small ? ymS(e.t) : `${ymS(e.t)} ${e.tag}`);
    row.append('line').attr('x1', x(s.big)).attr('x2', x(s.rest)).attr('y1', cy).attr('y2', cy).attr('stroke', s.big >= s.rest ? buy : sell).attr('stroke-width', 3).attr('opacity', .55);
    row.append('circle').attr('cx', x(s.rest)).attr('cy', cy).attr('r', 5).attr('fill', sm).attr('stroke', panel).attr('stroke-width', 1.5);
    row.append('circle').attr('cx', x(s.big)).attr('cy', cy).attr('r', 5).attr('fill', big).attr('stroke', panel).attr('stroke-width', 1.5);
    row.append('text').attr('class', 'lab dim num').attr('x', w - 2).attr('y', cy + 4).attr('text-anchor', 'end').text(Math.round(s.up) + '%');
  });
}
function drawMicro() {
  const el = $('pMicro'), ms = ['2024-01', '2024-02', '2024-03'].map(mi), small = narrow(), hgt = small ? 220 : 250;
  const { svg, w } = svgIn(el, hgt, '2024年1至3月按市值分组的中位数涨跌');
  const groups = [['gBig', '市值前300'], ['gMid', '中间的公司'], ['gTiny', '最小的一千家']];
  const data = ms.map(t => ({ t, s: split(t) }));
  const vals = data.flatMap(d => groups.map(([k]) => d.s[k]));
  const m = { l: 40, r: 10, t: 16, b: 40 };
  const y = d3.scaleLinear([Math.floor(Math.min(0, d3.min(vals)) / 5) * 5, Math.ceil(Math.max(0, d3.max(vals)) / 5) * 5], [hgt - m.b, m.t]);
  const x0 = d3.scaleBand(ms, [m.l, w - m.r]).paddingInner(.28).paddingOuter(.1), x1 = d3.scaleBand(groups.map(g => g[0]), [0, x0.bandwidth()]).padding(.12);
  const g = svg.append('g');
  y.ticks(5).forEach(v => { g.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    g.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text((v > 0 ? '+' : '') + v + '%'); });
  const col = { gBig: cssv('--big'), gMid: cssv('--fg-3'), gTiny: cssv('--small') };
  for (const d of data) {
    const ev = eventAt(d.t)[0];
    g.append('text').attr('class', 'lab b').attr('x', x0(d.t) + x0.bandwidth() / 2).attr('y', hgt - 22).attr('text-anchor', 'middle').text(ym(d.t));
    if (ev) g.append('text').attr('class', 'lab dim').attr('x', x0(d.t) + x0.bandwidth() / 2).attr('y', hgt - 6).attr('text-anchor', 'middle').style('fill', cssv('--buy')).text('汇金扩大ETF增持');
    for (const [k, name] of groups) {
      const v = d.s[k], bx = x0(d.t) + x1(k);
      g.append('rect').attr('x', bx).attr('width', x1.bandwidth()).attr('y', Math.min(y(0), y(v))).attr('height', Math.max(1, Math.abs(y(v) - y(0)))).attr('fill', col[k]).attr('rx', 2)
        .on('pointermove', ev2 => tip(`<div class="t">${ym(d.t)} · ${name}</div>` + rows(['市值变化的中位数', pct(v)]), ev2.clientX, ev2.clientY)).on('pointerleave', untip);
      if (!small || x1.bandwidth() > 26) g.append('text').attr('class', 'lab dim num').attr('x', bx + x1.bandwidth() / 2).attr('y', v >= 0 ? y(v) - 4 : y(v) + 13).attr('text-anchor', 'middle').text(pct(v, 0));
    }
  }
  const lg = svg.append('g'); let lx = m.l;
  for (const [k, name] of groups) { lg.append('rect').attr('x', lx).attr('y', 2).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', col[k]); const tx = lg.append('text').attr('class', 'lab dim').attr('x', lx + 14).attr('y', 11).text(name); lx += 14 + tx.node().getComputedTextLength() + 14; }
}
function initTuodiText() {
  const bs = BUYS.map(e => ({ e, s: split(e.t) })), dn = bs.filter(d => d.e.m0 < 0), upm = bs.filter(d => d.e.m0 >= 0);
  const kd = dn.filter(d => d.s.big > d.s.rest).length, gap = d3.mean(dn, d => d.s.big - d.s.rest), ku = upm.filter(d => d.s.rest > d.s.big).length;
  const j1 = split(mi('2024-01')), f2 = split(mi('2024-02')), m3 = split(mi('2024-03')), s26 = split(mi('2026-01'));
  $('t3').innerHTML = `托底的那个月如果还在跌（${cn(dn.length)}次），有<b>${cn(kd)}次</b>市值前300的公司比其余公司跌得少，平均少跌 ${gap.toFixed(1)} 个百分点；如果当月已经反弹（${cn(upm.length)}次），有${cn(ku)}次是其余公司弹得更高，跌得最深的，弹得也最猛。</p><p>它买的是沪深300、上证50这类宽基ETF和大行股票，钱先落在大公司身上。反过来也一样：2026年1月汇金减持宽基ETF，市值前300的公司当月只涨了 ${pct(s26.big)}，其余公司涨了 ${pct(s26.rest)}。`;
  $('microSay').innerHTML = `2024年1月，最小的一千家公司市值变化的中位数是 <b>${pct(j1.gTiny, 0)}</b>，市值前300只有 ${pct(j1.gBig, 0)}。2月汇金扩大ETF增持，前300的中位数涨了 ${pct(f2.gBig, 0)}，最小的一千家仍是 <b>${pct(f2.gTiny, 0)}</b>；到3月，小公司才跟着反弹（${pct(m3.gTiny, 0)}）。指数止跌，不等于你手里的每一只都止跌。`;
}

// ================================================================ 四 双向
function drawTwo() {
  const el = $('pTwo'), small = narrow(), hgt = small ? 260 : 320, { svg, w } = svgIn(el, hgt, '2023年以来的海平面和国家队的买卖');
  const i0 = mi('2023-01'), m = { l: 36, r: 12, t: 30, b: 28 };
  const x = d3.scaleLinear([i0 - 0.5, LAST + 0.5], [m.l, w - m.r]), seg = SEA.slice(i0);
  const y = d3.scaleLinear([Math.floor(d3.min(seg) / 10) * 10 - 5, Math.ceil(d3.max(seg) / 10) * 10 + 5], [hgt - m.b, m.t]);
  const g = svg.append('g');
  y.ticks(5).forEach(v => { g.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v));
    g.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v + '%'); });
  for (let yr = 2023; yr <= 2026; yr++) { const i = mi(`${yr}-01`); g.append('text').attr('class', 'tick').attr('x', x(i)).attr('y', hgt - 8).attr('text-anchor', 'start').text(yr); g.append('line').attr('class', 'grid').attr('x1', x(i - 0.5)).attr('x2', x(i - 0.5)).attr('y1', m.t).attr('y2', hgt - m.b); }
  const bb = cssv('--buyband'), sb = cssv('--sellband'), buy = cssv('--buy'), sell = cssv('--sell');
  const evs = EVENTS.filter(e => e.t >= i0);
  const short = { '2023-10': '增持大行+ETF', '2024-02': '扩大ETF增持', '2024-09': '央行两项工具', '2025-04': '类平准基金', '2026-01': '减持宽基ETF', '2026-04': '再减持', '2026-07': '国新诚通+ETF', '2026-10': '护盘' };
  evs.forEach((e, n) => {
    g.append('rect').attr('x', x(e.t - 0.5)).attr('width', x(e.t + e.span - 0.5) - x(e.t - 0.5)).attr('y', m.t).attr('height', hgt - m.b - m.t).attr('fill', e.k === 'buy' ? bb : sb);
    if (!small) g.append('text').attr('class', 'lab dim hp').attr('x', x(e.t - 0.5) + 2).attr('y', m.t - (n % 2 ? 4 : 16)).style('fill', e.k === 'buy' ? buy : sell).text(short[e.m] || e.tag);
  });
  const ln = d3.line().x((d, j) => x(i0 + j)).y(d => y(d)).curve(d3.curveMonotoneX);
  svg.append('path').attr('d', ln(seg)).attr('fill', 'none').attr('stroke', cssv('--fg')).attr('stroke-width', 2);
  seg.forEach((v, j) => { const t = i0 + j, ev = eventAt(t)[0]; if (!ev) return;
    if (ev.k === 'buy') svg.append('circle').attr('cx', x(t)).attr('cy', y(v)).attr('r', 4).attr('fill', buy).attr('stroke', cssv('--panel')).attr('stroke-width', 1.5);
    else svg.append('circle').attr('cx', x(t)).attr('cy', y(v)).attr('r', 4).attr('fill', cssv('--panel')).attr('stroke', sell).attr('stroke-width', 2.2); });
  timeCursor(svg, { x, i0, i1: LAST, top: m.t, bot: hgt - m.b, left: m.l, right: w - m.r,
    show: t => { const ev = eventAt(t); return `<div class="t">${ym(t)}</div>` + rows(['海平面', SEA[t].toFixed(1) + '%'], ['老公司市值当月', pct(chg(t - 1, t))]) + ev.map(e => `<div class="s">${e.k === 'buy' ? '● 托底' : '○ 降温'}：${esc(e.tt)}</div>`).join(''); },
    click: t => { const e = EVENTS.find(v => t >= v.t && t < v.t + v.span); if (e) pickEvent(e.i, true); } });
}
function drawStrip() {
  const el = $('pStrip'), small = narrow(), gapX = small ? 30 : 38;
  const lane = list => { const placed = []; list.slice().sort((p, q) => p.seaB - q.seaB).forEach(e => { const px = e.seaB; let lv = 0; while (placed.some(p => p.lv === lv && Math.abs(p.px - px) * (el.clientWidth - 24) / 80 < gapX)) lv++; placed.push({ e, px, lv }); }); return placed; };
  const pb = lane(BUYS), ps = lane(SELLS), nb = d3.max(pb, p => p.lv) + 1, ns = d3.max(ps, p => p.lv) + 1, rowH = 24, top = 10, gap = 16;
  const hgt = top + (nb + ns) * rowH + gap + 34, { svg, w } = svgIn(el, hgt, '每次出手前一个月末的海平面');
  const x = d3.scaleLinear([30, 110], [12, w - 12]), axisY = hgt - 26;
  const g = svg.append('g');
  g.append('rect').attr('x', x(SEA_LO)).attr('width', x(SEA_HI) - x(SEA_LO)).attr('y', 2).attr('height', axisY - 2).attr('fill', cssv('--band'));
  [30, 40, 50, 60, 70, 80, 90, 100, 110].forEach(v => { g.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 2).attr('y2', axisY);
    g.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', axisY + 16).attr('text-anchor', 'middle').text(v + '%'); });
  const yB = top + nb * rowH, yS = yB + gap + ns * rowH;
  g.append('line').attr('class', 'zero').attr('x1', 12).attr('x2', w - 12).attr('y1', yB + gap / 2).attr('y2', yB + gap / 2);
  g.append('text').attr('class', 'lab b hp').attr('x', x(31)).attr('y', yB - 6).style('fill', cssv('--buy')).text('托底');
  g.append('text').attr('class', 'lab b hp').attr('x', x(31)).attr('y', yS - 6).style('fill', cssv('--sell')).text('降温');
  const buy = cssv('--buy'), sell = cssv('--sell'), panel = cssv('--panel');
  const put = (p, base) => {
    const e = p.e, cx = x(e.seaB), cy = base - p.lv * rowH - 7;
    const gg = svg.append('g').style('cursor', 'pointer').on('click', () => pickEvent(e.i, true))
      .on('pointermove', ev => tip(`<div class="t">${ym(e.t)} · ${esc(e.tag)}</div>` + rows(['出手前一个月末的海平面', Math.round(e.seaB) + '%'], ['此后一年', e.f[12] === null ? '还没到' : pct(e.f[12])]) + `<div class="s">${esc(e.tt)}</div>`, ev.clientX, ev.clientY)).on('pointerleave', untip);
    if (e.k === 'buy') gg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 5.5).attr('fill', buy).attr('stroke', panel).attr('stroke-width', 1.5);
    else gg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 5).attr('fill', panel).attr('stroke', sell).attr('stroke-width', 2.4);
    gg.append('text').attr('class', 'tick hp').attr('x', cx + 9).attr('y', cy + 4).text(MONTHS[e.t].slice(2).replace('-', '.'));
  };
  pb.forEach(p => put(p, yB)); ps.forEach(p => put(p, yS));
}
function initTwoText() {
  const sellMonths = []; SELLS.filter(e => e.t >= mi('2026-01')).forEach(e => { for (let s = e.t; s < e.t + e.span && s <= LAST; s++) sellMonths.push(SEA[s]); });
  const lo = d3.min(sellMonths), hi = d3.max(sellMonths);
  $('t4').innerHTML = `2025年4月关税冲击，上证指数一天跌了7.34%，汇金尾盘公告增持ETF，央行承诺再贷款；当月央行对其他金融性公司的债权增加约3700亿元。到2025年末，汇金持有ETF的市值约1.53万亿元。</p><p>2026年开年，上证指数逼近4200点，两融余额创新高，交易所把融资保证金比例提回100%，汇金则大幅减持宽基ETF。减持的那几个月，海平面在 <b>${Math.round(lo)}%–${Math.round(hi)}%</b>，是2015年以来最高的一段。7月和10月市场急跌，它又转回来买。</p><p>汇金也不是第一次卖：2015年5月底，它在场内卖出工行、建行共约35亿元，并公告出售了部分ETF；半个月后，上证指数在5178点见顶。`;
  const sb = d3.median(BUYS, e => e.seaB), e15 = EVENTS.find(e => e.m === '2015-07'), others = BUYS.filter(e => e !== e15 && e.m !== '2026-10' && e.m !== '2026-07');
  const ss = SELLS.map(e => e.seaB);
  $('stripSay').innerHTML = `托底时的水位中位数是 <b>${Math.round(sb)}%</b>。从高水位出发的托底只有两段：2015年7月（${Math.round(e15.seaB)}%），一年后老公司市值 ${pct(e15.f[12])}、三年后 ${pct(e15.f[36])}；以及2026年7月、10月这一段，结果还没出来。其余托底都在 ${Math.round(d3.min(others, e => e.seaB))}%–${Math.round(d3.max(others, e => e.seaB))}% 之间。三次降温在 ${Math.round(d3.min(ss))}%–${Math.round(d3.max(ss))}%。`;
  $('twoTiles').innerHTML = [
    ['+3700<small>亿元</small>', '2025年4月，央行“对其他金融性公司债权”一个月的增加（6595亿→10295亿元）'],
    ['2851<small>亿元</small>', '2026年6月末的同一项，比2025年4月末少了约7400亿元'],
    ['约26<small>%</small>', '华泰柏瑞沪深300ETF在2026年6月末的总份额，相当于汇金2025年末持有份额的比例'],
    ['4778<small>亿元</small>', '2026年7月股票型ETF净流入，月度纪录']
  ].map(([v, k]) => `<div class="tile"><div class="v num">${v}</div><div class="k">${k}</div></div>`).join('');
  $('tEtf').innerHTML = '<thead><tr><th class="l">时点</th><th class="l">事情</th><th>数字</th><th class="l">出处</th></tr></thead><tbody>' + ETF_ROWS.map(([a, b, c, s]) => `<tr><td class="l">${a}</td><td class="l wrap">${b}</td><td>${c || '—'}</td><td class="l wrap"><a href="${S[s][1]}" target="_blank" rel="noopener">${esc(S[s][0].split('：')[0])}</a></td></tr>`).join('') + '</tbody>';
}

// ================================================================ 六 读懂
function initMyths() {
  const deep = BUYS.filter(e => e.lowAfter <= -10), e08 = EVENTS.find(e => e.m === '2008-09'), e15 = EVENTS.find(e => e.m === '2015-07');
  const f2 = split(mi('2024-02')), o26 = split(mi('2026-10')), j26 = EVENTS.find(e => e.m === '2026-01'), a26 = EVENTS.find(e => e.m === '2026-04');
  const jul = chg(mi('2026-06'), mi('2026-07')), oct = chg(mi('2026-09'), mi('2026-10'));
  const lowBuys = BUYS.filter(e => e.seaB < 75 && e.f[12] !== null), lowUp = lowBuys.filter(e => e.f[12] > 0).length;
  const f3 = e => e.f[3] === null ? '还没到' : pct(e.f[3]);
  $('myths').innerHTML = [
    ['国家队一出手就是底', `${cn(BUYS.length)}次托底里有<b>${cn(deep.length)}次</b>，此后一年内又跌了10%以上。2008年9月汇金第一次增持后，老公司市值又跌了 ${Math.abs(e08.lowAfter).toFixed(0)}%；2015年7月救市后，一年里的最低点在${ym(e15.lowAt)}，比救市当月末又低了 ${Math.abs(e15.lowAfter).toFixed(0)}%。出手说明跌得够深，不说明跌完了。`],
    ['国家队会托住我手里的股票', `它买的是指数和大行。2024年2月汇金扩大ETF增持，最小的一千家公司当月市值的中位数仍是 <b>${pct(f2.gTiny, 0)}</b>；2026年10月国家队入市护盘，上涨的公司只占 ${Math.round(o26.up)}%。`],
    ['跟着国家队买，一定赚', `从海平面75%以下出发的托底，有一年后数据的${cn(lowBuys.length)}次里${cn(lowUp)}次上涨；但2015年7月的救市从 ${Math.round(e15.seaB)}% 的高水位出发，一年后老公司市值 ${pct(e15.f[12])}，三年后 ${pct(e15.f[36])}。决定后来涨跌的，更多是出发时的水位。`],
    ['国家队一卖，市场就要崩', `2026年1月和4月两轮减持之后三个月，老公司市值分别是 ${f3(j26)} 和 ${f3(a26)}；后一段的下跌由海外科技股带动，国家队随即又转回买入。它卖是因为水位太高，卖出更像一个“过热”的提示，而不是下跌的原因。`],
    ['有国家队在，股市只涨不跌', `2026年7月和10月国家队都在买，老公司市值当月仍分别 ${pct(jul)} 和 ${pct(oct)}。它能让急跌变短、让过热变慢，改变不了公司赚多少钱、价格贵不贵。`]
  ].map(([h, p]) => `<li><div><h4><s>${h}</s></h4><p>${p}</p></div></li>`).join('');
}

// ================================================================ 资料来源
function initSources() {
  const used = new Set(); EVENTS.forEach(e => e.src.forEach(k => used.add(k))); ETF_ROWS.forEach(r => used.add(r[3]));
  ['hexun26', 'csrc26', 'sfc25', 'jiemian25b', 'bank25', 'bank26', 'pbc24', 'lxr', 'sina2611', 'tx25'].forEach(k => used.add(k));
  const extra = [['香港金管局《汇思》：亚洲金融危机——入市难，退市更难，2019年9月18日', 'https://www.hkma.gov.hk/gb_chi/news-and-media/insight/2019/09/20190918/'],
    ['商业周刊：国安基金资金来源与进场条件', 'https://www.businessweekly.com.tw/focus/blog/3018235'],
    ['三立新闻：国安基金第9次护盘战果，2026年8月6日', 'https://www.setn.com/news/1884772'],
    ['大和总研：日本银行决定出售ETF，2025年9月22日', 'https://www.dir.co.jp/report/research/capital-mkt/securities/20250922_025321.html'],
    ['日经新闻中文版（钜亨转载）：日本央行决定出售所持ETF和REIT', 'https://hao.cnyes.com/post/195621']];
  $('srcList').innerHTML = [...used].map(k => S[k]).concat(extra).map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')
    + '<li>市值、海平面与“老公司的市值”：本项目的 assets/data.js、assets/extra.js（来源见项目 README）</li>';
}

// ================================================================ 启动
function readHash() { const m = /ev=(\d{4}-\d{2})/.exec(location.hash || ''); if (!m) return; const i = EVENTS.findIndex(e => e.m === m[1]); if (i >= 0) { SEL = i; KIND = EVENTS[i].k; $('segKind').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === KIND)); setTimeout(() => $('chushou').scrollIntoView(), 60); } }
function drawAll() { drawHero(); drawRealm(); drawEvBtns(); drawStudy(); drawDumb(); drawMicro(); drawTwo(); drawStrip(); }
$('hN').textContent = NM; $('hNev').textContent = EVENTS.length;
$('fLast').textContent = ym(LAST);
$('segKind').querySelectorAll('button').forEach(b => b.onclick = () => {
  KIND = b.dataset.k; $('segKind').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  if (KIND !== 'all' && EVENTS[SEL].k !== KIND) SEL = (KIND === 'sell' ? SELLS[SELLS.length - 2] || SELLS[0] : BUYS.find(e => e.m === '2015-07')).i;
  drawEvBtns(); drawStudy(); drawCard(); markRow();
});
readHash();
drawFacts(); initRealm(); initStudyText(); initTuodiText(); initTwoText(); initMyths(); initSources();
drawEvTable(); drawCard(); drawAll();
let rsT = 0, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rsT); rsT = setTimeout(drawAll, 160); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawAll);
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawHero(); drawMicro(); });
const navA = [...document.querySelectorAll('#bar nav a')], secs = navA.map(a => document.querySelector(a.getAttribute('href')));
const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) navA.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }, { rootMargin: '-45% 0px -50% 0px' });
secs.forEach(s => io.observe(s));
addEventListener('scroll', untip, { passive: true });
