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
│   ├── labels.ts            # 关系/类型/日志的中文标签
│   ├── selectors.ts         # 由 store + content 派生的只读视图
│   ├── completion.ts        # 六项完成条件判定
│   ├── search.ts            # 跨档案检索
│   └── id.ts
├── components/
│   ├── shell/               # 顶栏、帮助、错误边界
│   ├── ui/atoms.tsx         # 共享原子组件
│   ├── archive/             # 档案室
│   ├── board/               # 调查墙（React Flow）
│   ├── indices/             # 时间线 / 人物 / 实验 / 理论索引
│   ├── log/                 # 思想日志
│   ├── onboarding/          # 开场引导
│   └── ending/              # 认识网络（结案）面板
└── styles/                  # theme / ui / app 全局样式
e2e/                         # Playwright 旅程与截图
```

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
npm test                 # Vitest：内容校验、store、完成条件、各面板
npm run typecheck        # tsc 类型检查
npm run build            # 生产构建
npm run e2e              # Playwright：真实浏览器完整旅程（需先安装 chromium）
npm run shots            # 生成 shots/*.png 视觉快照
```

## 已知限制 / 下一步（对应设计文档 P3–P4）

- 目前只有第一章内容；多章知识网络（§9）尚未实现。
- 调查墙支持自由布局与八种关系，但没有自动布局、无「证据袋」全局面板（证据通过档案提取后直接上墙）。
- 玩家不能删除已建立的假设节点，只能放弃（保留历史，符合 §14.5 允许错误假设）。
- 存档为本地单槽位，没有导出/导入与云同步。
