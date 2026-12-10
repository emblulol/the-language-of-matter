# 开发说明 · The Language of Matter

本文档面向继续开发的人。设计意图见 [`CHEMISTRY_GAME_DESIGN.md`](./CHEMISTRY_GAME_DESIGN.md)（原始设计文档）。

## 技术栈与取舍

| 部分 | 选择 | 理由 |
|---|---|---|
| 界面 | React 18 + TypeScript | 组件化组织档案、卡片、面板 |
| 构建 | Vite 6 | 快、离线产物简单 |
| 调查墙 | `@xyflow/react` v12 | 自由画布、自定义节点/边、缩放拖拽 |
| 状态 | `zustand` + `persist` | 玩家状态集中在单一 store，页面刷新不丢 |
| 存档 | `localStorage`（`the-language-of-matter/save-v1`） | 离线、零依赖；数据量小 |
| 测试 | Vitest + Testing Library；Playwright | 逻辑单测 + 真实浏览器旅程与截图 |

运行时不发起任何外部网络请求（无 CDN 字体、无远程图片）。字体使用系统中文字体栈。

## 目录结构

```text
src/
├── App.tsx                  # 外壳：页签、完成度、弹层
├── main.tsx                 # 入口 + 内容自检
├── types/index.ts           # 全项目类型契约（唯一数据结构定义）
├── store/gameStore.ts       # 玩家状态与全部 action
├── data/
│   ├── index.ts             # 内容加载、索引、一致性校验
│   └── content/*.json       # 章节语料（只读）
├── lib/
│   ├── labels.ts            # 关系/类型/日志/摘录状态的中文标签
│   ├── selectors.ts         # 由 store + content 派生的只读视图
│   ├── completion.ts        # 六项完成条件判定
│   ├── search.ts            # 跨档案检索
│   ├── textSelection.ts     # 选区→段落锚点、引文定位、上下文提取（ARG）
│   └── id.ts
├── components/
│   ├── home/                # 游戏首页（Hero / 未知物质 / 历史旅程 / 第一章入口 / 页脚）
│   ├── shell/               # 顶栏、帮助、错误边界
│   ├── ui/atoms.tsx         # 共享原子组件
│   ├── archive/             # 档案室（阅读、摘录、来源高亮）
│   ├── clue/                # 线索板抽屉（摘录 / 预置证据卡片）
│   ├── board/               # 调查墙（React Flow，含摘录节点与拖放接收）
│   ├── indices/             # 时间线 / 人物 / 实验 / 理论索引
│   ├── log/                 # 思想日志
│   ├── onboarding/          # 开场引导
│   └── ending/              # 认识网络（结案）面板
├── styles/                  # theme / ui / app / home 全局样式
├── public/assets/           # 首页历史图片 + 版权清单（构建时不打包为模块）
├── tools/build_assets.py    # 图片下载/压缩/版权清单生成脚本
e2e/                         # Playwright 旅程与截图
```

## 首页（`components/home/`）

对应设计文档 [`HOMEPAGE_DESIGN.md`](./HOMEPAGE_DESIGN.md)。首页与游戏工作区是同一 SPA 的两个视图：

```text
App（view = 'home' | 'game'）
├── HomePage（lazy）
│   ├── HomeHeader          固定导航 / scrollspy / <900px 折叠菜单
│   ├── HomeHero            id=hero，100svh，历史实验室版画
│   ├── SpecimensSection    id=unknown，4 个样本 + SpecimenPanel
│   ├── TimelineSection     id=timeline，6 个阶段 + TimelineDetail
│   ├── FeaturedInvestigation id=investigation，第一章入口 + 存档进度
│   ├── HomeFooter          id=about，理念、项目、图片致谢、返回顶部
│   └── HomeTransition      进入游戏前的 620ms 过渡层
└── GameShell（archive / indices / board / log）
```

- **数据**：`src/data/home.ts`（`HOME_IMAGES` / `SPECIMENS` / `TIMELINE_STAGES` / `CHAPTER_PREVIEW` / `HOME_SECTIONS`）。
  样本引用的证据与档案都是游戏内真实 id，由 `src/test/home.test.ts` 校验。
- **交互**：`src/lib/homeHooks.ts`（`useReveal` / `useScrollSpy` / `useScrolled` / `useScrollToSection` / `usePrefersReducedMotion`）。
- **图片**：`public/assets/**` + `public/assets/archive/image-manifest.json`；重新生成运行
  `python tools/build_assets.py`（Pillow；只做缩放与 WebP 压缩，不统一加滤镜）。
  使用 `import.meta.env.BASE_URL` 拼接路径，保证 GitHub Pages 子路径部署可用。
- **存档边界**：首页只读存档（`HomeProgress` 由 App 计算并传入），浏览首页不会写入调查进度；
  `seenSpecimens` / `seenStages` 是独立的首页浏览状态，与 `readArchiveIds` / `items` / `hypotheses` 分开。

新增首页区域时：在 `HOME_SECTIONS` 注册 id → 在 `HomePage` 里插入组件 → 组件用 `.home-section` / `.home-container`
与 `--home-*` token，nav 会自动通过 scrollspy 高亮。首页区块样式放各自的 `src/components/home/*.css`，不要改 `home.css` 的共享 token 语义。

## ARG 式调查（`components/clue/` + 摘录）

对应设计文档 [`ARG_DESIGN.md`](./ARG_DESIGN.md) 的 P0。两套证据体系必须区分：

| | 预置证据 `Evidence` | 玩家摘录 `Excerpt` |
|---|---|---|
| 来源 | `src/data/content/evidence.json`（作者整理，73 条） | 玩家从译文/原文中亲手选中 |
| 存储 | 只读内容；`extractedEvidenceIds` 记录是否提取 | `store.excerpts`（持久化） |
| 参与完成条件 | 是（六项结构条件按 `kind` 判定） | 否（摘录是玩家自己的材料） |
| 可上墙 | `pinEvidence` | `pinExcerpt`（`BoardItem.kind = 'excerpt'`） |

数据流：

```text
ArchiveReader（段落 data-block-index + Range 选区）
   └─ lib/textSelection.ts：selection → { quote, anchor:{block,start,end}, context }
        └─ store.addExcerpt(...) ──► excerpts ──► ClueBoard 卡片
                                            └──► pinExcerpt ──► 调查墙 ExcerptNode

ClueBoard「回到原文」/ EvidenceRail「回到原文」
   └─ store.requestTrace(archiveId, quote, block?)
        └─ App 切到档案室 + ArchiveRoom 订阅 traceTarget（nonce 触发）
             └─ ArchiveReader 定位段落 → <mark data-testid="archive-highlight">
```

- 选区计算全部放在 `src/lib/textSelection.ts`（纯函数，可单测）：跨段截断到起始块、两端空白裁剪、少于 2 字无效。
- 右键拖动只在译文/原文文字容器上接管 `contextmenu`；普通左键选择、触屏长按、`Ctrl/Cmd+Shift+E` 走同一 `commitSelection` 路径。
- 摘录卡片在调查墙上与证据卡同等参与八种关系；`removeItem` 只撤下卡片并把 `excerpt.pinned=false`，`deleteExcerpt` 才真正删除摘录（并清理墙上的卡片与关系线）。
- 线索板与调查墙通过 HTML5 DnD 互操作：`application/x-clue` = `{type:'excerpt'|'evidence', id}`；调查墙另有「钉到调查墙」按钮作为键盘/触屏替代。
- `traceTarget` 不进存档（每次定位是临时 UI 状态）；`excerpts` 进存档。

新增 ARG 相关 UI 时复用这些 testid 约定：`translation-block-{i}`、`excerpt-selected`、`excerpt-toast`、`archive-highlight`、`clue-board`、`excerpt-card-{id}`、`pin-excerpt-{id}`、`trace-excerpt-{id}`、`excerpt-node-{id}`。


## 数据流

```text
content/*.json ──► data/index.ts（校验 + 查询）┐
                                              ├─► components（渲染）
store/gameStore.ts（玩家状态，持久化）────────┘
                        │
                        └─► lib/completion.ts ─► 顶栏进度 / 结案面板
```

原则：

1. **内容只读。** 档案、证据、人物、实验、理论全部来自 JSON；玩家不能修改它们。
2. **玩家状态只有一份。** 组件只通过 store 的 action 写入；派生数据用 `lib/selectors.ts`。
3. **完成条件检查结构，不检查措辞。** `lib/completion.ts` 只判断证据类型、关系类型、假设连接等结构，
   不做自然语言匹配，因此玩家可以自由书写假设。
4. **证据与解释分离。** `Evidence.kind` 区分观察/制备/识别/理论/共同体/定量；历史人物的主张标为 `theory`。

## 内容数据结构（精简）

```ts
ArchiveDoc { id, title, year, yearLabel, authorId, kind, source{authenticity,...},
             original?, translation, context, summary, evidenceIds[], personIds[],
             experimentIds[], theoryIds[], tags[] }
Evidence   { id, label, statement, kind, archiveId, quote, personIds[],
             experimentIds[], theoryIds[], crossLinks?[] }
Person     { id, name, nameOriginal, lifespan, role, bio, monogram, color }
Experiment { id, title, year, personIds[], apparatus, procedure[], observations[],
             evidenceIds[], archiveIds[] }
Theory     { id, name, yearLabel, proponents[], claims[], explains[], difficulties[],
             evidenceIds[], personIds[], status: 'historical' | 'modern' }
Chapter    { id, title, subtitle, premise, intro, questionClusters[], closingNote }
```

`src/data/index.ts` 的 `validateContent()` 会检查：

- id 唯一
- 所有交叉引用存在
- `archive.evidenceIds` 与 `evidence.archiveId` 双向一致
- `editorial` 档案的 `authorId` 为 `editor`
- 问题簇引用的档案与证据存在

新增内容后跑 `npx vitest run src/test/content.test.ts` 即可发现数据错误（开发模式启动时也会在控制台报错）。

## 完成条件（`lib/completion.ts`）

对应设计文档 §8.4，六条结构条件：

| id | 条件 | 判定方式 |
|---|---|---|
| `contributions` | 区分研究者贡献 | 从舍勒/普利斯特里/拉瓦锡相关档案各提取过至少一条证据 |
| `oxygen-process` | 制备与识别过程 | 墙上有「制备」与「识别」证据，且两者直接相连 |
| `phlogiston` | 解释燃素说 | 存在假设与燃素说相关证据相连 |
| `difficulties` | 燃素说的困难 | 存在指向燃素说证据或假设的「反驳」关系 |
| `lavoisier-evidence` | 拉瓦锡的主要证据 | 同一假设连接 ≥2 条「定量测量」证据 |
| `fact-vs-interpretation` | 事实与解释分离 | 同一假设同时连接「理论」证据与「观察」证据 |

修改判定逻辑时必须同步更新 `src/test/completion.test.ts`。

## 新增章节

1. 在 `src/data/content/` 增加该章的 JSON（或将 `GameContent` 扩展为多章结构；当前实现是单章）。
2. 若需多章，建议把 `GameContent.chapter` 改为 `chapters[]`，并在 store 增加 `currentChapterId`；
   完成条件改为按章节配置，而不是硬编码六条。当前代码按「第一章 Demo」优先实现，未做多章抽象。

## 测试

```bash
npm test                 # Vitest：内容/首页数据校验、store（含摘录/追溯）、完成条件、各面板与首页组件（145 用例）
npm run typecheck        # tsc 类型检查
npm run build            # 生产构建
npm run e2e              # Playwright：首页 + 调查旅程 + ARG 摘录链路 + 刷新存档 + 完成状态（20 个用例，需先安装 chromium）
npm run shots            # 生成 shots/*.png 视觉快照（19 张，含移动端与 ARG 交互）
```

测试分布：`src/test/home.test.ts`（首页数据/素材/版权清单）、`src/test/store.test.ts`（含摘录与追溯状态机）、
`src/components/home/*.test.tsx`、`src/components/archive/ArchiveExcerpt.test.tsx`（选区→摘录→追溯）、
`src/components/clue/ClueBoard.test.tsx`、`src/components/board/board.test.tsx`（摘录节点与拖放）。

## 已知限制 / 下一步（对应设计文档）

- 目前只有第一章内容；多章知识网络（主设计 §9）尚未实现。
- ARG 尚缺：把文字**拖**到侧栏的拖影手势（已提供右键拖动 +「摘录所选」+ 键盘 + 触屏长按四条等价路径）、
  文献交叉引用、隐藏注释与缺失片段、实验重构、数据比较计算、个人术语表（ARG §7）、按理解显现新信息（ARG §9）。
- 调查墙支持自由布局与八种关系，但没有自动布局、无「证据袋」全局面板。
- 玩家不能删除已建立的假设节点，只能放弃（保留历史，符合「允许错误假设」原则）。
- 存档为本地单槽位，没有导出/导入与云同步。
- 首页图片来源为第三方公有领域/CC BY 素材，替换素材时必须同步更新 `image-manifest.json` 与页脚致谢。
