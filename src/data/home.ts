/**
 * 首页（游戏主页）内容与图片清单。
 *
 * 图片来源均为 Wikimedia Commons 的公有领域 / CC BY 素材，
 * 完整出处与许可见 public/assets/archive/image-manifest.json（由 tools/build_assets.py 生成）。
 *
 * 首页只负责「让玩家产生问题」，不提供答案：样本只描述当时能观察到的事实。
 */

const asset = (path: string): string => `${import.meta.env.BASE_URL}assets/${path}`;

export interface HomeImage {
  id: string;
  src: string;
  alt: string;
  title: string;
  creator: string;
  institution: string;
  license: string;
  licenseUrl?: string;
  source: string;
}

export const HOME_IMAGES = {
  hero: {
    id: 'IMG-01',
    src: asset('hero/hero-laboratory.webp'),
    alt: '1760 年巴黎化学实验室图，可见炉具、玻璃器皿与实验设备',
    title: 'Chemical laboratory, Paris, 1760',
    creator: 'Unknown (Wellcome Collection)',
    institution: 'Wellcome Collection',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    source:
      'https://commons.wikimedia.org/wiki/File:Chemical_laboratory,_Paris._1760_Wellcome_M0009406.jpg',
  },
  fourElements: {
    id: 'IMG-02',
    src: asset('history/four-elements.webp'),
    alt: '中世纪手稿中的四元素与宇宙秩序图',
    title: "Byrhtferth's diagram of the four elements",
    creator: 'Unknown (Byrhtferth, 11th century manuscript)',
    institution: "St John's College Library, Oxford (ms. 17)",
    license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Byrthferth_enchiridion.jpg',
  },
  alchemy: {
    id: 'IMG-03',
    src: asset('history/alchemy.webp'),
    alt: '炼金术士的圆形实验室版画，环绕着蒸馏器、炉具与象征符号',
    title: "Alchemist's laboratory (Amphitheatrum sapientiae aeternae)",
    creator: 'Hans Vredeman de Vries',
    institution: 'Heinrich Khunrath, Amphitheatrum sapientiae aeternae (1609)',
    license: 'Public domain',
    source:
      "https://commons.wikimedia.org/wiki/File:Amphitheatrum_sapientiae_aeternae_-_Alchemist's_Laboratory.jpg",
  },
  boyle: {
    id: 'IMG-04',
    src: asset('history/boyle-title.webp'),
    alt: '1661 年《怀疑的化学家》扉页',
    title: 'The Sceptical Chymist, title page (1661)',
    creator: 'Robert Boyle',
    institution: 'Science History Institute',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Sceptical_chymist_1661_Boyle_Title_page_AQ18_(3).jpg',
  },
  periodicTable: {
    id: 'IMG-06',
    src: asset('history/periodic-table-1871.webp'),
    alt: '门捷列夫《化学原理》中的早期元素周期表',
    title: "Mendeleev's periodic table from Osnovy Khimii (1869–1871)",
    creator: 'Dmitry Ivanovich Mendeleyev',
    institution: 'Science History Institute',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Dmitry_Mendeleyev_Osnovy_Khimii_1869-1871_first_periodic_table.jpg',
  },
  thomsonAtom: {
    id: 'IMG-07',
    src: asset('history/thomson-atom.webp'),
    alt: '汤姆孙 1904 年提出的原子模型电子排布示意图',
    title: "Thomson's atom model electron arrangements (1904)",
    creator: 'J. J. Thomson',
    institution: 'Public domain reproduction',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Thomson_atom_electron_arrangements.jpg',
  },
  lavoisierExperiment: {
    id: 'IMG-05',
    src: asset('investigations/lavoisier-experiment.webp'),
    alt: '拉瓦锡关于人体呼吸的实验装置插图',
    title: "Lavoisier's experiment on human respiration",
    creator: 'Unknown (after Lavoisier laboratory illustrations)',
    institution: 'Public domain reproduction',
    license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Lavoisier_humanexp.jpg',
  },
  priestleyApparatus: {
    id: 'IMG-08',
    src: asset('investigations/priestley-apparatus.webp'),
    alt: '普利斯特里 1772 年用于把固定空气压入水的实验装置版画',
    title: 'Apparatus for impregnating water with fixed air, 1772',
    creator: 'Joseph Priestley',
    institution: 'Wellcome Collection',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Apparatus_for_impregnating_water_with_fixed_air,_Joseph_Priestley,_1772.jpg',
  },
  lavoisierPortrait: {
    id: 'IMG-09',
    src: asset('investigations/lavoisier-portrait.webp'),
    alt: '大卫绘制的拉瓦锡肖像（局部）',
    title: 'Portrait of Antoine-Laurent Lavoisier',
    creator: 'Jacques-Louis David',
    institution: 'Metropolitan Museum of Art (portrait detail)',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:David_-_Portrait_of_Monsieur_Lavoisier_(cropped).jpg',
  },
  encyclopediePlate: {
    id: 'IMG-10',
    src: asset('archive/encyclopedie-plate.webp'),
    alt: '狄德罗《百科全书》化学图版：实验室器具与操作',
    title: 'Plate XVIII: Chymie, Encyclopédie (Recueil de planches)',
    creator: "Denis Diderot & Jean le Rond d'Alembert (after Goussier)",
    institution: 'Science History Institute',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Plate_xviii_chymie_cn69m494r_dr26xz05s_dl_full_size.jpg',
  },
  minerals: {
    id: 'IMG-11',
    src: asset('materials/minerals.webp'),
    alt: '1825 年矿物学著作中的晶体结构铜版画',
    title: "Crystal structures, Mohs' Treatise on Mineralogy (1825)",
    creator: 'William Miller (after Friedrich Mohs)',
    institution: 'Treatise on Mineralogy, Edinburgh, 1825',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Mohs_mineralogy_vol_1_plate_1.jpg',
  },
  manuscript: {
    id: 'IMG-12',
    src: asset('archive/manuscript-priestley-letter.webp'),
    alt: '普利斯特里 1762 年手书信件',
    title: 'Letter from Joseph Priestley to Rev. John Seddon, 1762',
    creator: 'Joseph Priestley',
    institution: 'National Portrait Gallery (NPGallery)',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Joseph_Priestley_to_Reverend_John_Seddon,_26_April_1762_(39cc0cd2-0dea-457e-943b-e106bf3413a0).jpg',
  },
  hydrogenBalloon: {
    id: 'IMG-13',
    src: asset('investigations/hydrogen-balloon.webp'),
    alt: '1783 年雅克·夏尔氢气球升空的彩色版画',
    title: 'Hydrogen balloon of Jacques Charles, 1783 (coloured engraving)',
    creator: 'Martial Deny (engraver), Claude-Louis Desrais (draughtsman)',
    institution: 'Bibliothèque nationale de France (Gallica)',
    license: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Globe_a%C3%A9rostatique,_d%C3%A9di%C3%A9_%C3%A0_Monsieur_Charles_-_estampe_-_btv1b84103649.jpg',
  },
} as const satisfies Record<string, HomeImage>;

export type HomeImageKey = keyof typeof HOME_IMAGES;

/** 页脚致谢用：同一张图只列一次 */
export const HOME_IMAGE_CREDITS: HomeImage[] = Object.values(HOME_IMAGES);

/** 页面区域 id —— 导航、锚点、scrollspy 共用 */
export const HOME_SECTIONS = [
  { id: 'hero', label: 'THE LANGUAGE OF MATTER' },
  { id: 'unknown', label: 'THE UNKNOWN' },
  { id: 'timeline', label: 'TIMELINE' },
  { id: 'investigation', label: 'INVESTIGATION' },
  { id: 'about', label: 'ABOUT' },
] as const;

export type HomeSectionId = (typeof HOME_SECTIONS)[number]['id'];

/* ------------------------------------------------------------------ */
/* 未知物质样本（对应设计文档 §9.3）                                    */
/* ------------------------------------------------------------------ */

export interface Specimen {
  id: string;
  code: string;
  name: string;
  englishName: string;
  /** 当时能观察到的现象，不含现代结论 */
  observation: string;
  /** 玩家要自己回答的问题 */
  question: string;
  image: HomeImage;
  /** 相关档案（进入游戏后可直接打开） */
  archiveIds: string[];
  /** 详情面板中展示的真实证据条目 */
  evidenceIds: string[];
  /** 历史背景（编者说明，非史料原文） */
  context: string;
  /** 观察笔记（编者据史料改写） */
  notes: string[];
  era: string;
}

export const SPECIMENS: Specimen[] = [
  {
    id: 'specimen-001',
    code: 'SPECIMEN 001',
    name: '不可见之物',
    englishName: 'The Invisible Substance',
    observation: '一种无法直接看见的东西，却能让蜡烛烧得异常明亮。',
    question: 'What is it?',
    image: HOME_IMAGES.priestleyApparatus,
    archiveIds: ['priestley-1775', 'scheele-fire-air-1777'],
    evidenceIds: [
      'ev-priestley-candle-bright',
      'ev-scheele-prep-fire-air',
      'ev-priestley-identify-by-burning',
    ],
    context:
      '1774 年，普利斯特里用聚光镜加热氧化汞，收集到一种气体。它看不见，却让烛火烧得更旺。他相信这是一种「除去了燃素」的空气。',
    notes: [
      '普利斯特里：凸透镜聚焦阳光加热红色氧化汞，气体自汞灰中释出。',
      '舍勒：硝石与硫酸共热，或以加热氧化汞，可得同类气体。',
      '两人都注意到：其中的蜡烛燃烧比在普通空气中明亮得多。',
    ],
    era: '18 世纪',
  },
  {
    id: 'specimen-002',
    code: 'SPECIMEN 002',
    name: '更重的灰',
    englishName: 'The Heavier Ash',
    observation: '一块金属加热后变成灰，质量却比原来的金属更重。',
    question: 'Where did the weight come from?',
    image: HOME_IMAGES.minerals,
    archiveIds: ['lavoisier-tin-1774'],
    evidenceIds: ['ev-lavoisier-calx-heavier', 'ev-lavoisier-closed-mass'],
    context:
      '如果燃烧被解释为「物质放出燃素」，那么金属煅烧后应当变轻。但天平给出了相反的答案：灰比金属更重。',
    notes: [
      '拉瓦锡：锡在密闭曲颈甑中加热，容器整体质量不变。',
      '冷却后称量：金属煅灰的质量大于原金属。',
      '打开容器时空气被吸入，说明有一部分空气已被消耗。',
    ],
    era: '18 世纪',
  },
  {
    id: 'specimen-003',
    code: 'SPECIMEN 003',
    name: '消失的空气',
    englishName: 'The Vanishing Air',
    observation: '一种空气被碱液吸收后就消失了，剩下的空气不再支持燃烧。',
    question: 'Is air a single substance?',
    image: HOME_IMAGES.lavoisierExperiment,
    archiveIds: ['black-1756'],
    evidenceIds: [
      'ev-black-fixed-air-release',
      'ev-black-limewater-milky',
      'ev-black-fixed-air-extinguishes',
    ],
    context:
      '布莱克用天平研究「固定空气」：它可以被碱吸收，使石灰水变浑浊，而且不能支持燃烧或呼吸。这意味着空气也许不是一种单纯的东西。',
    notes: [
      '加热镁白（碱式碳酸镁）时放出一种气体，可被碱液吸收。',
      '该气体使石灰水变浑浊，可作为识别它的依据。',
      '剩下的空气不能维持燃烧，也不能维持呼吸。',
    ],
    era: '18 世纪',
  },
  {
    id: 'specimen-004',
    code: 'SPECIMEN 004',
    name: '会燃烧的空气',
    englishName: 'The Flammable Air',
    observation: '金属溶于酸时放出一种气体，它比普通空气轻得多，遇火会猛烈燃烧。',
    question: 'What is it made of?',
    image: HOME_IMAGES.hydrogenBalloon,
    archiveIds: ['cavendish-factitious-air-1766'],
    evidenceIds: [
      'ev-cavendish-metal-acid-gas',
      'ev-cavendish-inflammable-density',
      'ev-cavendish-phlogiston-identification',
    ],
    context:
      '卡文迪许精确测量了「可燃空气」的密度，并发现它与普通空气混合燃烧后会生成水。在当时，它被许多人直接当成了「燃素」本身。',
    notes: [
      '金属溶于酸时放出可燃空气。',
      '它比普通空气轻得多，密度测量精确到令人惊讶的程度。',
      '与普通空气混合后遇火燃烧，产物是水——这一点使「燃素」的解释开始动摇。',
    ],
    era: '18 世纪',
  },
];

/* ------------------------------------------------------------------ */
/* 历史旅程（对应设计文档 §9.4）                                        */
/* ------------------------------------------------------------------ */

export interface TimelineStage {
  id: string;
  label: string;
  years: string;
  title: string;
  coreQuestion: string;
  summary: string;
  detail: string;
  image: HomeImage;
  people: string[];
  /** 已有的调查章节入口（当前只有第一章） */
  chapterId?: string;
}

export const TIMELINE_STAGES: TimelineStage[] = [
  {
    id: 'ancient',
    label: '古代',
    years: '前 5 世纪 – 4 世纪',
    title: '万物由什么构成',
    coreQuestion: '物质由什么构成？',
    summary: '土、水、气、火——物质被理解为几种基本性质的组合，而不是「元素」的现代含义。',
    detail:
      '恩培多克勒提出四种根，亚里士多德把冷、热、干、湿四种性质与元素相连，用来解释万物为何会变化；德谟克利特则设想不可分割的原子。这两种思路都试图用少数原理统一解释世界，但都不依赖定量实验。',
    image: HOME_IMAGES.fourElements,
    people: ['亚里士多德', '德谟克利特', '恩培多克勒'],
  },
  {
    id: 'medieval',
    label: '中世纪',
    years: '3 – 16 世纪',
    title: '炼金术与物质转化',
    coreQuestion: '一种物质能否变成另一种物质？',
    summary: '蒸馏、升华与煅烧被反复实践；操作技术先于理论成熟。',
    detail:
      '炼金术士追求金属转化与长生，却留下了大量可重复的实验室技术：蒸馏器、坩埚、水浴、结晶与煅烧。物质被按照性质分类，符号体系也发展起来。这些操作后来成为化学的实验基础。',
    image: HOME_IMAGES.alchemy,
    people: ['贾比尔·伊本·哈扬', '阿尔伯图斯·马格努斯', '帕拉塞尔苏斯'],
  },
  {
    id: 'seventeenth',
    label: '17 世纪',
    years: '1600 – 1700',
    title: '怀疑与实验',
    coreQuestion: '我们凭什么相信一种物质是「元素」？',
    summary: '波义耳要求用实验检验传统元素说，化学开始成为可重复的科学。',
    detail:
      '波义耳在《怀疑的化学家》中质疑四元素与三要素说：所谓元素应当是无法再分解的物质。与此同时，空气泵、温度计与显微镜扩展了可观察的范围，实验与仪器成为知识的标准。',
    image: HOME_IMAGES.boyle,
    people: ['罗伯特·波义耳', '罗伯特·胡克'],
  },
  {
    id: 'eighteenth',
    label: '18 世纪',
    years: '1700 – 1800',
    title: '空气被拆开，天平进入化学',
    coreQuestion: '燃烧究竟是什么？',
    summary: '燃素说兴起又崩塌；定量测量把「看不见的空气」变成可研究、可称量的对象。',
    detail:
      '布莱克分离出固定空气，卡文迪许测量可燃空气，舍勒与普利斯特里制得多燃的空气。拉瓦锡用天平重新解释燃烧与煅烧，提出氧化学说与质量守恒。化学第一次拥有了统一的解释体系与新的命名语言。',
    image: HOME_IMAGES.hero,
    people: ['约瑟夫·布莱克', '卡尔·威廉·舍勒', '约瑟夫·普利斯特里', '安托万·拉瓦锡', '亨利·卡文迪许'],
    chapterId: 'chapter-one',
  },
  {
    id: 'nineteenth',
    label: '19 世纪',
    years: '1800 – 1900',
    title: '原子与元素周期律',
    coreQuestion: '宏观实验能否推断微观结构？',
    summary: '定比定律与气体体积定律指向原子；元素周期表把零散的物质知识组织成体系。',
    detail:
      '道尔顿把原子重新带回化学，阿伏伽德罗区分原子与分子，门捷列夫按原子量排列元素并成功预测了尚未发现的元素。化学从「描述物质」变成「预测物质」。',
    image: HOME_IMAGES.periodicTable,
    people: ['约翰·道尔顿', '阿伏伽德罗', '德米特里·门捷列夫'],
  },
  {
    id: 'twentieth',
    label: '20 世纪',
    years: '1900 – 现在',
    title: '原子的内部世界',
    coreQuestion: '原子里面究竟是什么？',
    summary: '电子、原子核与量子理论把化学键变成了可计算的对象。',
    detail:
      '汤姆孙发现电子，卢瑟福提出原子核模型，玻尔引入量子化的能级，量子力学最终解释了化学键与元素性质。化学与物理在这一步合流，物质的语言被改写为方程与波函数。',
    image: HOME_IMAGES.thomsonAtom,
    people: ['J. J. 汤姆孙', '欧内斯特·卢瑟福', '尼尔斯·玻尔'],
  },
];

/* ------------------------------------------------------------------ */
/* 第一章入口文案（对应设计文档 §9.5）                                   */
/* ------------------------------------------------------------------ */

export const CHAPTER_PREVIEW = {
  number: 'CHAPTER 01',
  englishTitle: 'THE MISSING AIR',
  title: '失踪的空气',
  subtitle: 'CHAPTER 01 / HISTORICAL INVESTIGATION',
  lines: [
    '空气一直存在于我们周围。',
    '但它究竟是什么？',
    '为什么某些空气能够支持燃烧，而另一些不能？',
    '18 世纪的科学家开始通过实验寻找答案。',
  ],
  image: HOME_IMAGES.lavoisierPortrait,
} as const;

/** 首页版本信息（页脚） */
export const HOME_VERSION = 'V1.1 · 2026';
