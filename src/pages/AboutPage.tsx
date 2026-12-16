import { useEffect, useState } from 'react'
import { t, useLang } from '../i18n'
import { loadIndex, type AtlasIndex } from '../content/data'
import { A } from '../shell'

export default function AboutPage() {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  return (
    <div className="page prose-page">
      <h1>{t('来源与许可', 'Sources and licence', l)}</h1>
      <h2>{t('只用美国公有领域的作品', 'Only stories in the US public domain', l)}</h2>
      <p>{t('在美国，1930 年及以前发表的作品已于 2026 年 1 月 1 日前进入公有领域（杜克大学公有领域研究中心，2026 年公有领域日）。本站只采用 H. P. 洛夫克拉夫特首次发表于 1930 年及以前的作品，逐篇核对首次发表年份；1931 年以后发表的作品（包括《印斯茅斯的阴霾》《梦寻秘境卡达斯》《疯狂山脉》等）一概不用，也不采用后来其他作者的扩写以及游戏、影视等改编的设计与商标。', 'In the United States, works published in 1930 or earlier were in the public domain by 1 January 2026 (Duke Center for the Study of the Public Domain, Public Domain Day 2026). This site uses only stories by H. P. Lovecraft first published in 1930 or earlier, each checked for its first publication; nothing published in 1931 or later (such as The Shadow over Innsmouth, The Dream-Quest of Unknown Kadath or At the Mountains of Madness) is used, nor any later writer’s additions or any design or trademark of games, films or other adaptations.', l)}</p>
      <table className="works-table">
        <thead><tr><th>{t('作品', 'Story', l)}</th><th>{t('首次发表', 'First published', l)}</th><th>{t('刊物', 'Venue', l)}</th></tr></thead>
        <tbody>{index?.works.map(w => <tr key={w.id}><td><A href={`/works/${w.id}`}>{l === 'zh' ? `《${w.zh}》` : w.en}</A></td><td>{w.published}</td><td><a href={w.text} rel="noopener">{w.venue}</a></td></tr>)}</tbody>
      </table>
      <h2>{t('三种陈述分开标注', 'Three kinds of statement, kept apart', l)}</h2>
      <ul>
        <li><strong>{t('真实地理（实测）', 'Real geography (measured)', l)}</strong>：{t('新英格兰六州的镇、县、州界来自美国人口普查局 2024 年 1:500,000 制图边界文件（美国政府作品，公有领域）；埃塞克斯县局部水系来自该局的 2024 TIGER/Line 面状水系文件；区域水系、邻近州省与世界陆地来自 Natural Earth（公有领域）。显示用的简化只在副本上进行。', 'towns, counties and states of the six New England states are from the US Census Bureau’s 2024 cartographic boundary files at 1:500,000 (a US Government work, public domain); detailed water in Essex County comes from the Bureau’s 2024 TIGER/Line Area Hydrography file. Regional water, neighbouring states and provinces and world land are from Natural Earth (public domain). Simplification for display is done on copies.', l)}</li>
        <li><strong>{t('原文所说（编辑性）', 'What the stories say (editorial)', l)}</strong>：{t('每条要点都附有出处作品与一句简短原文，引文经脚本逐字核对。', 'every fact carries its story and a short quotation, checked word for word by script.', l)}</li>
        <li><strong>{t('本站推定（示意性）', 'The site’s inferences (illustrative)', l)}</strong>：{t('虚构城镇在真实地图上的位置、所画的米斯卡托尼克河，以及整张梦境平面图，都是本站依据原文推定或安排的，并不指认任何真实城镇，也不是任何已出版地图的描摹。每个地点注明“原文给出 / 据原文推定 / 本站所定”。', 'the positions of the fictional towns on the real map, the Miskatonic as drawn, and the whole Dreamlands sheet are the site’s own inferences and arrangements; they identify no real town and trace no published map. Each place is marked as stated, derived or the site’s choice.', l)}</li>
      </ul>
      <h2>{t('声明', 'Notice', l)}</h2>
      <p>{t('本站为非官方、非商业的爱好者作品，无广告、无销售、无捐助链接，与任何出版方、权利人或改编作品无关联。条目由本站以自己的话写成；不托管任何封面、插图、标志或字体。', 'This is an unofficial, non-commercial fan work with no advertising, sales or donation links, and no connection with any publisher, rights holder or adaptation. Entries are written in the site’s own words; no covers, illustrations, logos or fonts are hosted.', l)}</p>
      <h2>{t('数据下载', 'Data', l)}</h2>
      <p><a href="/data/lovecraft-atlas.pack.json" download>{t('全部内容（Orbcraft 内容包 JSON）', 'All content (Orbcraft content pack, JSON)', l)}</a>。{t('地图使用 Orbcraft 渲染。', 'The map is drawn with Orbcraft.', l)} {t('地理数据：Made with Natural Earth；US Census Bureau。', 'Geography: Made with Natural Earth; US Census Bureau.', l)}</p>
    </div>
  )
}
