"""统计页面和数据里用到的字，供 make_fonts.py 裁剪字体"""
import os, json
H = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(H, '..')
# 直接读发布用的 assets/data.js（第一段是 window.AGU_DATA = {...};），不依赖中间文件
js = open(os.path.join(R, 'assets', 'data.js'), encoding='utf-8').read()
js = js[js.index('{'):js.index('window.AGU_LAYOUT')].rstrip().rstrip(';')
data = json.loads(js)
names = set()
for c in data['co']:
    names.add(c[1]); names.update(r[1] for r in c[2])
def bl_text():
    # biaoli.js 里除公司名单（co，已经算在 names 里）以外的文字：章节标签、指标名、行业名
    t = open(os.path.join(R, 'assets', 'biaoli.js'), encoding='utf-8').read()
    b = json.loads(t[t.index('{'):].rstrip().rstrip(';')); b.pop('co', None); b.pop('snap', None)
    return json.dumps(b, ensure_ascii=False)
def fh_text():
    # fenhong.js 里除公司名单以外的文字：行业名、分组名、港股公司名和类型
    t = open(os.path.join(R, 'assets', 'fenhong.js'), encoding='utf-8').read()
    b = json.loads(t[t.index('{'):].rstrip().rstrip(';')); b.pop('co', None); b.pop('book', None)
    return json.dumps(b, ensure_ascii=False)
base = ''.join(chr(i) for i in range(0x20, 0x7f)) + '·—–…“”‘’（）《》，。、；：？！%％×→←↑↓▶▼○●■□◆◇★☆年月日万亿元家个'
ui = ''.join(open(os.path.join(R, f), encoding='utf-8').read() for f in ('index.html', 'guanchao.html', 'faxian.html', 'zhencha.html', 'ganggu.html', 'guojiadui.html', 'nanyi.html', 'chiyou.html', 'sanyue.html', 'yinian.html', 'kanshu.html', 'yandi.html', 'biaoli.html', 'tijian.html', 'fenhong.html', 'video.html', 'assets/extra.js', 'assets/faxian.js', 'assets/zhencha.js', 'assets/ganggu.js', 'assets/guojiadui.js', 'assets/nanyi-page.js', 'assets/nanyi.js', 'assets/hk.js', 'assets/chiyou.js', 'assets/kanshu.js', 'assets/yandi-page.js', 'assets/biaoli-page.js', 'assets/tijian-page.js', 'assets/fenhong-page.js')) + bl_text() + fh_text() + ''.join(s[1] for s in data['sectors'])
open(os.path.join(H, 'chars_ui.txt'), 'w', encoding='utf-8').write(''.join(sorted(set(base + ui))))
open(os.path.join(H, 'chars_all.txt'), 'w', encoding='utf-8').write(''.join(sorted(set(base + ui + ''.join(names)))))
print(len(set(base + ui)), len(set(base + ui + ''.join(names))))
