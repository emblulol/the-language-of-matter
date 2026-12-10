#!/usr/bin/env python3
"""下载并处理首页所需的历史图片素材。

原则（见 docs/HOMEPAGE_DESIGN.md §4、§7）：
- 只使用 Wikimedia Commons 上标注为 Public Domain 或 CC BY 的素材；
- 每张图保留来源、作者、许可、下载日期与修改记录；
- 统一转换为 webp（仅缩放 + 压缩，不做调色/复古滤镜，保留原始质感）。

运行：python tools/build_assets.py
输出：public/assets/**、public/assets/archive/image-manifest.json
"""
from __future__ import annotations

import datetime as dt
import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets"
UA = "TheLanguageOfMatter/0.1 (game project; asset pipeline)"

COMMONS = "https://commons.wikimedia.org/wiki/File:"

# 每张图都记录完整出处。license 必须与 Commons 文件页一致。
ASSETS = [
    {
        "id": "IMG-01",
        "out": "hero/hero-laboratory.webp",
        "file_title": "Chemical laboratory, Paris. 1760 Wellcome M0009406.jpg",
        "title": "Chemical laboratory, Paris, 1760",
        "creator": "Unknown (Wellcome Collection)",
        "institution": "Wellcome Collection",
        "license": "CC BY 4.0",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Chemical_laboratory%2C_Paris._1760_Wellcome_M0009406.jpg/1920px-Chemical_laboratory%2C_Paris._1760_Wellcome_M0009406.jpg",
        "max_width": 1680,
        "quality": 78,
        "usage": "首页 Hero 背景",
        "alt": "1760 年巴黎化学实验室图，可见炉具、玻璃器皿与实验设备",
    },
    {
        "id": "IMG-02",
        "out": "history/four-elements.webp",
        "file_title": "Byrthferth enchiridion.jpg",
        "title": "Byrhtferth's diagram of the four elements",
        "creator": "Unknown (Byrhtferth, 11th century manuscript)",
        "institution": "St John's College Library, Oxford (ms. 17)",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/f/f8/Byrthferth_enchiridion.jpg",
        "max_width": 900,
        "usage": "历史旅程 · 古代：四元素说",
        "alt": "中世纪手稿中的四元素与宇宙秩序图",
    },
    {
        "id": "IMG-03",
        "out": "history/alchemy.webp",
        "file_title": "Amphitheatrum sapientiae aeternae - Alchemist's Laboratory.jpg",
        "title": "Alchemist's laboratory (Amphitheatrum sapientiae aeternae)",
        "creator": "Hans Vredeman de Vries",
        "institution": "Heinrich Khunrath, Amphitheatrum sapientiae aeternae (1609)",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/7/7f/Amphitheatrum_sapientiae_aeternae_-_Alchemist%27s_Laboratory.jpg",
        "max_width": 1000,
        "usage": "历史旅程 · 中世纪：炼金术",
        "alt": "炼金术士的圆形实验室版画，环绕着蒸馏器、炉具与象征符号",
    },
    {
        "id": "IMG-04",
        "out": "history/boyle-title.webp",
        "file_title": "Sceptical chymist 1661 Boyle Title page AQ18 (3).jpg",
        "title": "The Sceptical Chymist, title page (1661)",
        "creator": "Robert Boyle",
        "institution": "Science History Institute",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Sceptical_chymist_1661_Boyle_Title_page_AQ18_%283%29.jpg/1920px-Sceptical_chymist_1661_Boyle_Title_page_AQ18_%283%29.jpg",
        "max_width": 900,
        "usage": "历史旅程 · 17 世纪：实验科学",
        "alt": "1661 年《怀疑的化学家》扉页",
    },
    {
        "id": "IMG-05",
        "out": "investigations/lavoisier-experiment.webp",
        "file_title": "Lavoisier humanexp.jpg",
        "title": "Lavoisier's experiment on human respiration",
        "creator": "Unknown (after Lavoisier's laboratory illustrations)",
        "institution": "Public domain reproduction",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/b/b1/Lavoisier_humanexp.jpg",
        "max_width": 900,
        "usage": "历史旅程 · 18 世纪 + 样本 003",
        "alt": "拉瓦锡关于人体呼吸的实验装置插图",
    },
    {
        "id": "IMG-06",
        "out": "history/periodic-table-1871.webp",
        "file_title": "Dmitry Mendeleyev Osnovy Khimii 1869-1871 first periodic table.jpg",
        "title": "Mendeleev's periodic table from Osnovy Khimii (1869–1871)",
        "creator": "Dmitry Ivanovich Mendeleyev",
        "institution": "Science History Institute",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Dmitry_Mendeleyev_Osnovy_Khimii_1869-1871_first_periodic_table.jpg/1920px-Dmitry_Mendeleyev_Osnovy_Khimii_1869-1871_first_periodic_table.jpg",
        "max_width": 1200,
        "usage": "历史旅程 · 19 世纪：元素周期律",
        "alt": "门捷列夫《化学原理》中的早期元素周期表",
    },
    {
        "id": "IMG-07",
        "out": "history/thomson-atom.webp",
        "file_title": "Thomson atom electron arrangements.jpg",
        "title": "Thomson's atom model electron arrangements (1904)",
        "creator": "J. J. Thomson",
        "institution": "Public domain reproduction",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/d/d4/Thomson_atom_electron_arrangements.jpg",
        "max_width": 700,
        "usage": "历史旅程 · 20 世纪：原子内部",
        "alt": "汤姆孙 1904 年提出的原子模型电子排布示意图",
    },
    {
        "id": "IMG-08",
        "out": "investigations/priestley-apparatus.webp",
        "file_title": "Apparatus for impregnating water with fixed air, Joseph Priestley, 1772.jpg",
        "title": "Apparatus for impregnating water with fixed air, 1772",
        "creator": "Joseph Priestley",
        "institution": "Wellcome Collection",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/6/64/Apparatus_for_impregnating_water_with_fixed_air%2C_Joseph_Priestley%2C_1772.jpg",
        "max_width": 880,
        "usage": "样本 001 + 第一章视觉",
        "alt": "普利斯特里 1772 年用于把固定空气压入水的实验装置版画",
    },
    {
        "id": "IMG-09",
        "out": "investigations/lavoisier-portrait.webp",
        "file_title": "David - Portrait of Monsieur Lavoisier (cropped).jpg",
        "title": "Portrait of Antoine-Laurent Lavoisier",
        "creator": "Jacques-Louis David",
        "institution": "Metropolitan Museum of Art (portrait detail)",
        "license": "Public domain",
        "license_url": "",
        "download": "https://upload.wikimedia.org/wikipedia/commons/8/85/David_-_Portrait_of_Monsieur_Lavoisier_%28cropped%29.jpg",
        "max_width": 800,
        "usage": "第一章入口 / 人物",
        "alt": "大卫绘制的拉瓦锡肖像（局部）",
    },
    {
        "id": "IMG-10",
        "out": "archive/encyclopedie-plate.webp",
        "file_title": "Plate xviii chymie cn69m494r dr26xz05s dl full size.jpg",
        "title": "Plate XVIII: Chymie, Encyclopédie (Recueil de planches)",
        "creator": "Denis Diderot & Jean le Rond d'Alembert (after Goussier)",
        "institution": "Science History Institute",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Plate_xviii_chymie_cn69m494r_dr26xz05s_dl_full_size.jpg/1920px-Plate_xviii_chymie_cn69m494r_dr26xz05s_dl_full_size.jpg",
        "max_width": 1000,
        "quality": 78,
        "usage": "样本 004 + 档案质感",
        "alt": "狄德罗《百科全书》化学图版：实验室器具与操作",
    },
    {
        "id": "IMG-11",
        "out": "materials/minerals.webp",
        "file_title": "Mohs mineralogy vol 1 plate 1.jpg",
        "title": "Crystal structures, Mohs' Treatise on Mineralogy (1825)",
        "creator": "William Miller (after Friedrich Mohs)",
        "institution": "Treatise on Mineralogy, Edinburgh, 1825",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Mohs_mineralogy_vol_1_plate_1.jpg/1920px-Mohs_mineralogy_vol_1_plate_1.jpg",
        "max_width": 1100,
        "usage": "样本 002",
        "alt": "1825 年矿物学著作中的晶体结构铜版画",
    },
    {
        "id": "IMG-12",
        "out": "archive/manuscript-priestley-letter.webp",
        "file_title": "Joseph Priestley to Reverend John Seddon, 26 April 1762 (39cc0cd2-0dea-457e-943b-e106bf3413a0).jpg",
        "title": "Letter from Joseph Priestley to Rev. John Seddon, 1762",
        "creator": "Joseph Priestley",
        "institution": "National Portrait Gallery (NPGallery)",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Joseph_Priestley_to_Reverend_John_Seddon%2C_26_April_1762_%2839cc0cd2-0dea-457e-943b-e106bf3413a0%29.jpg/1920px-Joseph_Priestley_to_Reverend_John_Seddon%2C_26_April_1762_%2839cc0cd2-0dea-457e-943b-e106bf3413a0%29.jpg",
        "max_width": 1000,
        "usage": "样本 004 / 档案纸面质感",
        "alt": "普利斯特里 1762 年手书信件",
    },
    {
        "id": "IMG-13",
        "out": "investigations/hydrogen-balloon.webp",
        "file_title": "Globe aérostatique, dédié à Monsieur Charles - estampe - btv1b84103649.jpg",
        "title": "Hydrogen balloon of Jacques Charles, 1783 (coloured engraving)",
        "creator": "Martial Deny (engraver), Claude-Louis Desrais (draughtsman)",
        "institution": "Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": "",
        "download": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Globe_a%C3%A9rostatique%2C_d%C3%A9di%C3%A9_%C3%A0_Monsieur_Charles_-_estampe_-_btv1b84103649.jpg/1920px-Globe_a%C3%A9rostatique%2C_d%C3%A9di%C3%A9_%C3%A0_Monsieur_Charles_-_estampe_-_btv1b84103649.jpg",
        "max_width": 1100,
        "quality": 80,
        "usage": "样本 004：会燃烧的空气",
        "alt": "1783 年雅克·夏尔氢气球升空的彩色版画",
    },
]


def download(url: str, target: pathlib.Path) -> None:
    """下载带重试：Wikimedia 对短时间内的批量下载会返回 429。"""
    last_error: Exception | None = None
    for attempt in range(8):
        request = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                target.write_bytes(response.read())
            return
        except urllib.error.HTTPError as error:
            last_error = error
            if error.code not in (429, 503):
                raise
            wait = 8 * (attempt + 1)
            print(f"  限流（{error.code}），{wait}s 后重试 …")
            time.sleep(wait)
    raise RuntimeError(f"多次重试后仍无法下载：{url}") from last_error


def main() -> None:
    retrieved = dt.date.today().isoformat()
    manifest = []
    OUT.mkdir(parents=True, exist_ok=True)
    for index, asset in enumerate(ASSETS):
        quality = asset.get("quality", 82)
        target = OUT / asset["out"]
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.stat().st_size > 0:
            with Image.open(target) as existing:
                width, height = existing.size
            print(f"= {asset['id']} 已存在，跳过下载：{asset['out']} ({width}×{height})")
        else:
            raw = target.with_suffix(".download")
            print(f"↓ {asset['id']} {asset['file_title']}")
            download(asset["download"], raw)
            with Image.open(raw) as image:
                image = ImageOps.exif_transpose(image).convert("RGB")
                width, height = image.size
                if width > asset["max_width"]:
                    height = round(height * asset["max_width"] / width)
                    width = asset["max_width"]
                    image = image.resize((width, height), Image.LANCZOS)
                image.save(target, "WEBP", quality=quality, method=6)
            raw.unlink()
            size_kb = round(target.stat().st_size / 1024)
            print(f"  → {asset['out']}  {width}×{height}  {size_kb} KB")
            if index < len(ASSETS) - 1:
                time.sleep(3)
        manifest.append(
            {
                "id": asset["id"],
                "filename": asset["out"],
                "title": asset["title"],
                "creator": asset["creator"],
                "institution": asset["institution"],
                "source": COMMONS + urllib.parse.quote(asset["file_title"]),
                "license": asset["license"],
                "licenseUrl": asset["license_url"],
                "retrieved": retrieved,
                "modifications": [
                    f"缩放至最大宽度 {asset['max_width']}px",
                    f"转换为 WebP（quality {quality}）",
                ],
                "usage": asset["usage"],
                "alt": asset["alt"],
            }
        )

    manifest_path = OUT / "archive" / "image-manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "note": "首页图片素材清单。所有图片来自 Wikimedia Commons，许可为 Public Domain 或 CC BY 4.0。",
                "generatedBy": "tools/build_assets.py",
                "retrieved": retrieved,
                "assets": manifest,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"\n清单写入 {manifest_path.relative_to(ROOT)}，共 {len(manifest)} 张。")


if __name__ == "__main__":
    main()
