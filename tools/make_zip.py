"""打包离线版 → ../download/agu-jiangyu-site.zip
包内是能双击打开的地图、“观潮”“发现好公司”“财报侦探”“港股通”“国家队”“难易”“持有一月”“持有三月”“持有一年”“看数”“烟蒂股”“表里”“体检”和“分红”十五页；讲解视频太大不放进包，页面里的视频链接改指向在线地址。
"""
import os, re, zipfile
H = os.path.dirname(os.path.abspath(__file__))
R = os.path.normpath(os.path.join(H, '..'))
TOP = 'agu-jiangyu/'
ONLINE = 'https://wanglu2016.github.io/agu-jiangyu/'
NOTE = """A股疆域图 · 离线版

双击 index.html 打开地图；guanchao.html 是“观潮”，faxian.html 是“发现好公司”，
zhencha.html 是“财报侦探”，ganggu.html 是“港股通”，guojiadui.html 是“国家队”，nanyi.html 是“难易”，
chiyou.html、sanyue.html、yinian.html 是“持有一月”“持有三月”“持有一年”三个小游戏，
kanshu.html 是“看数”，yandi.html 是“烟蒂股”，biaoli.html 是“表里”，tijian.html 是“体检”，fenhong.html 是“分红”。
不需要安装任何软件；除了小游戏的排行榜，都不需要联网。
需要较新的 Chrome、Edge、Safari 或 Firefox。

地图：拖动底部时间轴或点播放，看各行业的市值版图怎么变化；
点地图上的一块看公司或行业的详情；右上角搜索框可以找公司（含已退市的）；
时间轴左下角可以切换到“看海平面”；虚线国界是创新药、机器人、储能三个候选国。

观潮：从这张图里算出来的六条规律（水位、造陆、峰值、巨头、少数、国界），
每张图都可以拖动、切换。

发现好公司：从学科、产业、公司、价格筛四遍（源头、沃土、城基、地价），
再到“寻城”里自己改条件筛选，点一家公司看它2010–2025年的财报小传。

财报侦探：把净资产收益率（杜邦拆解）、利润含金量、融资与分红、商誉一项项拆开，
看这些线索后来应验了多少；六份造假卷宗、十六条附注线索，最后在“侦查”里查任何一家公司。

港股通：港股通能买什么、A股和H股的价差、股息扣税后还剩多少、港股的暗礁，
以及给两地上市的公司做体检。港股数字是2026年11月13日的快照。

国家队：2008年以来国家队的16次出手（托底与减持降温）放回水位里看，
它在什么水位出手、托住了谁、什么时候松手；每次出手都附了出处。

难易：芒格的三个筐（要、不要、太难）。A股800家、港股通约250家，每家放进
景气与股价 × 半年后、一年后、五年后六个格子，只有历史上三次能对两次的才写正面或负面；
可以按六个格子筛选公司，点一家看理由。

持有一月：用真实历史练眼力的小游戏。系统从2013–2026年随机抽出一天和几只股票，
隐去名字和日期；每只最多翻开五项指标，决定加仓、减仓还是不动，一个月后揭晓，
再往后看一年、三年。持有三月、持有一年玩法相同，只是等三个月、一年才揭晓。
联网时每局会匿名记到排行榜，三个游戏各有各的排行榜；自己的战绩保存在这台电脑的浏览器里。

看数：任选股票、日期和指标，列出每只股票在当天全部A股里的数值和分位，算出平均得分；
不选日期就看得分的走势。也能在全部A股里按得分找出最低、最高的公司。数据在 assets/ks 文件夹里。

烟蒂股：市值低于净资产的“破净”公司从哪里来、捡一筐的历史成绩、哪些会烧手、什么能让它重新冒烟，
H股为什么更便宜；附等待时间计算器、用真实历史练眼力的小测验（成绩存在这台电脑的浏览器里）
和带历史同类成绩的筛选器。

表里：市盈率、市净率、换手率、净资产收益率、股息率五个数背后的逻辑——它们之间的方程、
市场为好生意付多少钱、回报率的重力、留下的一元值多少、哪个数能预告未来；
最后一章可以任选一只股票，把它的回报拆成生意、估值和分红（读 assets/ks 里的数据）。

体检：写下一个买入判断（价格、公司现状、期望回报），页面由价格反推它要求利润和估值做到什么，
再拿2013年以来历史上“像它的公司”逐条对照，给出基准率、缺数据区间和三值判定；
附三个典型判断和二十条常见说法的基准率（读 assets/tijian.js）。

分红：A股公司一年分出多少、从股东那里拿走多少，分红集中在谁手里，分红率为什么扎堆在30%，
一年多次分红，连续分红与减少分红，分红与此后的股价，A+H两地的股息与税；
最后一章可以查任何一家公司的分红账（读 assets/fenhong.js 和 assets/ks 里的数据）。

在线版与讲解视频：https://wanglu2016.github.io/agu-jiangyu/
源代码：https://github.com/wanglu2016/agu-jiangyu

本项目不构成投资建议。
"""
def page(name):
    s = open(os.path.join(R, name), encoding='utf-8').read()
    return re.sub(r'href="video\.html"', f'href="{ONLINE}video.html" target="_blank" rel="noopener"', s)
out = os.path.join(R, 'download', 'agu-jiangyu-site.zip')
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.writestr(TOP + '使用说明.txt', NOTE)
    z.writestr(TOP + 'index.html', page('index.html'))
    z.writestr(TOP + 'guanchao.html', page('guanchao.html'))
    z.writestr(TOP + 'faxian.html', page('faxian.html'))
    z.writestr(TOP + 'zhencha.html', page('zhencha.html'))
    z.writestr(TOP + 'ganggu.html', page('ganggu.html'))
    z.writestr(TOP + 'guojiadui.html', page('guojiadui.html'))
    z.writestr(TOP + 'nanyi.html', page('nanyi.html'))
    z.writestr(TOP + 'chiyou.html', page('chiyou.html'))
    z.writestr(TOP + 'sanyue.html', page('sanyue.html'))
    z.writestr(TOP + 'yinian.html', page('yinian.html'))
    z.writestr(TOP + 'kanshu.html', page('kanshu.html'))
    z.writestr(TOP + 'yandi.html', page('yandi.html'))
    z.writestr(TOP + 'biaoli.html', page('biaoli.html'))
    z.writestr(TOP + 'tijian.html', page('tijian.html'))
    z.writestr(TOP + 'fenhong.html', page('fenhong.html'))
    z.write(os.path.join(R, 'README.md'), TOP + 'README.md')
    for d, _, fs in sorted(os.walk(os.path.join(R, 'assets'))):
        for f in sorted(fs):
            if f.startswith('.'): continue
            full = os.path.join(d, f)
            z.write(full, TOP + os.path.relpath(full, R).replace(os.sep, '/'))
print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
