"""
jf open 粉圓（open-huninn）字型子集化

粉圓完整檔約 4.9 MB，網頁只需要文案裡實際用到的字。
本腳本讀取 src/content/*.ts 中出現的所有字元，加上 ASCII 與常用全形標點，
輸出 src/assets/fonts/huninn-subset.woff2。

何時要重跑：修改 src/content/ 的文案之後（否則新字會退回系統字型）。

  # 完整字型檔不進版控，第一次使用先下載到 scripts/fonts-src/：
  # https://github.com/justfont/open-huninn-font/releases/download/v2.1/jf-openhuninn-2.1.ttf
  pip install fonttools brotli
  python scripts/subset-huninn.py

字型授權：SIL Open Font License 1.1（見 scripts/fonts-src/OFL.txt）
來源：https://github.com/justfont/open-huninn-font
"""

from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SRC_FONT = ROOT / "scripts" / "fonts-src" / "jf-openhuninn-2.1.ttf"
OUT = ROOT / "src" / "assets" / "fonts" / "huninn-subset.woff2"

chars = set()
for f in (ROOT / "src" / "content").glob("*.ts"):
    chars.update(f.read_text(encoding="utf-8"))
chars.update(chr(c) for c in range(0x20, 0x7F))
chars.update("，。、；：！？「」『』（）——…・／〜％＄")
chars = {c for c in chars if c.isprintable()}

options = subset.Options()
options.flavor = "woff2"
options.layout_features = ["*"]
options.name_IDs = ["*"]
options.notdef_outline = True

font = subset.load_font(str(SRC_FONT), options)
subsetter = subset.Subsetter(options)
subsetter.populate(text="".join(sorted(chars)))
subsetter.subset(font)
OUT.parent.mkdir(parents=True, exist_ok=True)
subset.save_font(font, str(OUT), options)
print(f"{len(chars)} chars -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.1f} KB)")
