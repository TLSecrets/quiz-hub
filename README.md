# quiz-hub · 统一刷题站

把散落在多个仓库里的题库合并到一个站点：**9 个库、1309 道题**，纯前端 SPA（Vue 3 + Vite + TypeScript），题库、收藏、笔记、错题与设置存在浏览器本机（IndexedDB），部署到 GitHub Pages 即可用，不需要后端和账号。

本项目由 [rugu-quiz（如故题库）](https://github.com/TLSecrets/rugu-quiz) 重构而来：保留它成熟的练习/考试/错题/导入导出能力，把 6 个单文件题库站的题目迁移成统一数据模型，并纳入本次抓取的《大学生心理健康(2026秋)》250 题。

## 题库总览

| 题库 | 题量 | 单选 | 多选 | 判断 | 填空 | 简答 | 来源 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 习概 | 337 | 197 | 56 | 84 | 0 | 0 | xigai-quiz |
| 大学日语Ⅲ | 303 | 238 | 0 | 0 | 65 | 0 | nihongo-quiz |
| 嵌入式应用开发 | 167 | 99 | 11 | 42 | 15 | 0 | embed-quiz |
| 青星赛心理健康 | 100 | 100 | 0 | 0 | 0 | 0 | qingxingsai.github.io |
| 实时操作系统 | 72 | 26 | 0 | 0 | 46 | 0 | rtthread-quiz |
| 通信系统原理 | 70 | 32 | 0 | 34 | 0 | 4 | comm-theory-static-quiz |
| 大学生心理健康(2026秋) | 250 | 78 | 65 | 107 | 0 | 0 | 本次抓取（学堂在线小程序） |
| 构建示例-CSV / 构建示例-JSON | 各 5 | 1 | 1 | 1 | 1 | 1 | 仓库自带示例 |

合计 1309 题（9 个库，含 2 个导入示例库）。首次打开站点时还会自动写入一个内置的「示例题库 · 入门演示」（10 题，用于演示图片/公式等排版），所以首页显示为 10 套题库、1319 题；删除它不影响其他题库。逐库题量与题型分布由 `npm run validate:banks` 生成，见 [docs/bank-report.md](docs/bank-report.md)。

## 功能一览

- 刷题：单选 / 多选 / 判断 / 填空 / 简答；顺序或随机；多题库与题型筛选；标签（如学年）；选项乱序；题号导航；自动下一题；即时或手动看答案；字号调节；浅色/深色/跟随系统；移动端适配
- **模拟考试（不限时）**：按题库 + 题型组卷、空白试卷 PDF、交卷评分、简答自评、错题入库
- 题库：Excel / Word / CSV / JSON 导入导出（选项 A–H，题型可空自动推断）；可编辑名称/简介/标签；`banks/` 构建期自动收录
- 学习：搜索、收藏、笔记、**持久错题本**（专项训练 / 筛选移出 / PDF）
- 复盘：**做题记录时间线**（按天分组、按题库/结果筛选）、**成绩统计**（正确率、连续天数、14 天趋势图、题库与题型维度）、**重练计划**（按答错次数排 1/2/4/7/15/30 天间隔，到期提醒）
- 排版：Markdown + KaTeX 公式；PDF 导出（当前题 / 错题 / 整库）
- 可选：AI 辅助导入（OpenAI 兼容，默认 DeepSeek，Key 只存在浏览器）

## 快速开始

```bash
npm install
npm run dev        # 开发（先扫描 banks/）
npm run build      # 模板 + 扫描 + 构建
npm run preview    # 预览生产构建
```

环境：Node 20+（本项目在 Node 24.19 / npm 11.17 验证），不需要数据库、不需要后端进程。

## 脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发服务器（先跑 `predev` 扫描题库） |
| `npm run build` | 生成导入模板 + 扫描 `banks/` + 构建静态站点 |
| `npm run build:banks` | 仅扫描 `banks/` → `public/generated/` |
| `npm run import:semester` | 从 6 个单库站提取题库 → `banks/2025-2026-2/` |
| `npm run import:xinli` | 把《大学生心理健康(2026秋)》JSON → `banks/2026-2027-1/` |
| `npm run validate:banks` | 题库体检（空答案/选项不足/题量不符…），报告写 `docs/bank-report.md` |
| `npm run test:e2e` | Playwright 端到端冒烟（需要本机 Edge） |
| `npm run gen:templates` | 重新生成导入模板 |

### 导入其它仓库的题库（离线）

`raw.githubusercontent.com` 在部分网络下不可达，导入器支持本地模式：

```bash
git clone --depth 1 https://github.com/TLSecrets/xigai-quiz.git %TEMP%\ghrepos\xigai-quiz
npm run import:semester -- --from-dir %TEMP%\ghrepos
```

## 目录结构

```
quiz-hub/
  banks/                     题库源文件（按学年/学期分目录，可嵌套任意子目录）
    2025-2026-2/             6 个迁移库 + 示例
    2026-2027-1/             大学生心理健康(2026秋).json
  public/generated/          构建产物：manifest.json + generated-*.json（自动生成，勿手改）
  scripts/
    import-semester-banks.mjs  6 个单库站的提取器（支持 --from-dir 离线）
    import-xinli-bank.mjs      心理健康题库转换器
    build-banks.mjs            banks/ → public/generated/
    validate-banks.mjs         数据体检
    e2e-smoke.mjs              Playwright 冒烟
  src/                       页面、组件、状态、判分（src/lib/grade.ts）
  docs/                      模型、迁移、仓库盘点、体检报告
```
## 判分规则

| 题型 | 规则 | 反馈文案 |
| --- | --- | --- |
| 判断题 | 所选与答案完全一致（key 为 true/false） | 回答正确 / 回答错误 |
| 单选题 | 所选与答案一致 | 回答正确 / 回答错误 |
| 多选题 | **集合完全相等**：少选、多选、错选都判错（少选不得分） | 全部选对 / 多选需与标准答案完全一致 |
| 填空题 | 逐空比对，可忽略大小写与空格 | 填空全部正确 / 部分正确 / 错误 |
| 简答题 | 不自动判分，交卷后自评 | — |

多选题的严格判分不是可选配置，而是全站统一口径（`src/lib/grade.ts` 的 `sameKeySet`）。题库里的「少选不得分」写在解析中，与判分行为一致。

## 统一数据模型

源文件用「表格友好」的字段（题型/题干/选项A-H/答案/解析/图片/标签/领域），构建期转成运行时模型 `Question{ type, stem, options[{id,key,label,content}], answer{optionKeys,texts,explanation}, domain, tags }`，选项数量由数据决定（2–8 个，A–H）。

- 模型与字段说明：[docs/unified-schema.md](docs/unified-schema.md)
- 各仓库如何迁入、如何对账：[docs/migration.md](docs/migration.md)
- 仓库盘点（含跳过的私有仓库）：[docs/repos-inventory.md](docs/repos-inventory.md)
- 数据体检报告：[docs/bank-report.md](docs/bank-report.md)
- 10 个刷题项目拆解与通用设计要点：[docs/projects-comparison.md](docs/projects-comparison.md)

## 相较基座（rugu-quiz）的改动

| 类型 | 改动 |
| --- | --- |
| 新增数据 | 6 个单库站题库 → `banks/2025-2026-2/`；《大学生心理健康(2026秋)》250 题 → `banks/2026-2027-1/` |
| 新增脚本 | `import-semester-banks.mjs`（含离线模式）、`import-xinli-bank.mjs`、`validate-banks.mjs`、`e2e-smoke.mjs` |
| 修复 | `build-banks.mjs` 的 `parseAnswer` 只认单字母，多选题连写答案 `ABCD` 被整个丢弃（65 道多选答案因此为空） |
| 修复 | 判断题答案校验按 a/b 检查，实际为 true/false |
| 修复 | 两个示例题库生成同名 id，导致 manifest 覆盖 |
| 依赖 | 补 `canvg`（jspdf 的可选依赖，Vite 8/rolldown 构建时会报解析失败）；测试补 `playwright-core` |
| 不改 | 页面、组件、状态管理、判分逻辑、导入导出格式保持基座行为 |

## 站名与品牌

站点标题与页头沿用基座的「如故题库」。如需改名，集中在 `index.html`（title/meta）、`src/components/layout/AppHeader.vue`、`src/components/layout/SideNav.vue`、`src/components/layout/AppShell.vue`、`src/views/HomeView.vue`、`src/router/index.ts` 修改；注意 `scripts/e2e-smoke.mjs` 的首条断言会校验首页标题。

## 部署（GitHub Pages）

线上地址：**https://tlsecrets.github.io/quiz-hub/**（公开仓库 [TLSecrets/quiz-hub](https://github.com/TLSecrets/quiz-hub)）

发布方式：把 `dist/` 推到 `gh-pages` 分支，仓库 Pages 的来源设为该分支。本站是纯静态产物，不需要 Actions 构建，也不依赖服务器。

```bash
# 1) 本地构建（题库会在 prebuild 阶段重新生成）
npm run build

# 2) 发布到 gh-pages（GH_TOKEN 需要有该仓库的 Contents 写权限）
GH_TOKEN=ghp_xxx npm run deploy

# 或者一步到位：构建 + 发布
GH_TOKEN=ghp_xxx npm run deploy:build
```

`scripts/deploy-pages.mjs` 只提交构建产物（并补一个 `.nojekyll`），主分支历史不受影响；仓库名或分支名不同时用 `GH_REPO` / `GH_PAGES_BRANCH` 覆盖。需要走代理时先设置 `http_proxy` / `https_proxy`。

首次开启 Pages：仓库 Settings → Pages → Build and deployment → Source 选 **Deploy from a branch**，分支选 `gh-pages` / 根目录；也可以直接调 `POST /repos/<owner>/<repo>/pages`。

`vite.config.ts` 用 `base: './'` + Hash 路由，project site（`https://<user>.github.io/<repo>/`）开箱可用；若改用自定义域名或子路径，在 Pages 变量里加 `VITE_BASE=/<仓库名>/` 后重新构建。

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| `npm error enoent spawn cmd.exe ENOENT` | 在受限环境里调 npm 时 PATH 缺 `C:\Windows\System32`，补上即可 |
| `Rolldown failed to resolve import "canvg"` | 未装 canvg：`npm install canvg` |
| `import:semester` 报 fetch failed | 本机访问不了 raw.githubusercontent.com，用 `--from-dir` 离线模式 |
| 端到端测试超时 | 每个用例需要新的 browser context（IndexedDB 残留会让页面停在「已提交」态）；本机需装 Edge |
| 选项顺序和题库不一致 | 设置里默认开启选项乱序，label 会重排，但 key 与判分不变；按正文匹配选项 |

## 安全提示

- 不要把 API Key 写进仓库或 Actions Secrets（本应用只在浏览器本地使用 Key）
- 勿把含隐私的真实题库提交到公开 `banks/`

## 技术栈

Vue 3 · Vite · TypeScript · Pinia · Vue Router（hash）· Dexie · KaTeX · markdown-it · SheetJS · mammoth · jsPDF
