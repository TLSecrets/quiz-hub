# 迁移记录：7 个题库来源 → 统一刷题站

## 1. 选型结论

以 **rugu-quiz（如故题库）** 为基座重构，而不是重写或从其它仓库扩展，理由：

| 候选 | 现状 | 结论 |
| --- | --- | --- |
| rugu-quiz | Vue3 + Vite + TS + Pinia + Dexie；已有 banks/*.json → public/generated 标准管线、11 个页面、5 种题型、导入导出/考试/错题本/PDF | **选为基座** |
| rugu-cloud | 同一套题型的服务端版本（Cloudflare Pages + Functions + D1 + KV，带账号与 ACL） | 保留为「需账号/云同步」路线，模型与本站一致 |
| xigai-quiz / nihongo-quiz / rtthread-quiz / comm-theory-static-quiz / embed-quiz / qingxingsai.github.io | 单文件 HTML + 内联 JS 数组，各自写死 UI 与判分 | **合并题库，源码归档** |

判断依据有两条硬指标：① 只有 rugu-quiz 具备「数据与 UI 分离」的构建管线，题库能作为数据迁入而不必搬 UI；② 它的题型枚举（single/multiple/judge/blank/short）与 rugu-cloud 完全一致，说明这套模型已被两个独立实现验证过。

## 2. 执行步骤

| # | 动作 | 产物 |
| --- | --- | --- |
| 1 | 盘点账号仓库（17 个，见 docs/repos-inventory.md） | 8 个题库类仓库入选，4 个私有仓库不可读，5 个非题库跳过 |
| 2 | 浅克隆 8 个题库仓库到临时目录 | 临时目录 ghrepos/<repo>（不入库） |
| 3 | 复制 rugu-quiz 为 quiz-hub，排除 .git / node_modules | 4199 个文件，npm install 121 包 |
| 4 | 写导入器：scripts/import-semester-banks.mjs（6 个单库站）、scripts/import-xinli-bank.mjs（本次抓取的 250 题） | banks/2025-2026-2/*.json、banks/2026-2027-1/大学生心理健康(2026秋).json |
| 5 | 构建：npm run build:banks | public/generated/manifest.json + 9 个 generated-*.json |
| 6 | 校验对账：npm run validate:banks + 逐题比对脚本 | docs/bank-report.md（9 库 1309 题，问题 0） |
| 7 | 端到端验证：npm run test:e2e | 14 项断言全通过（Playwright + 本机 Edge） |
## 3. 导入器设计

import-semester-banks.mjs 的每条 SOURCES 同时记录**在线地址**与**本地相对路径**：

- url：raw.githubusercontent.com/...，方便在能联网的环境一键重跑；
- local：如 xigai-quiz/index.html，配合 --from-dir <克隆目录> 走离线模式。

本机 raw.githubusercontent.com 不可达（fetch failed），因此**首次迁移全部走离线模式**：

```bash
npm run import:semester -- --from-dir %TEMP%\ghrepos
```

import-xinli-bank.mjs 同理，--src 默认指向抓取产出的 大学生心理健康(2026秋)_习题题库.json。

## 4. 字段映射

| 来源 | 原始字段 | 映射后 |
| --- | --- | --- |
| 6 个单库站 | q / question / stem | 题干 |
| | options[]（无前缀文本，或带 A. 前缀） | 选项A…选项H（stripOptPrefix 去掉 A. 、A、 、A) 前缀） |
| | answer: 0/1/2/3（0 基下标） | 下标 → 字母 A/B/C/D → 构建期 → key |
| | type 为 judge，或答案为布尔 | 题型=判断题 + 答案 正确/错误 |
| rtthread-quiz | question_bank.json 自有字段名 | 按别名表映射 |
| 心理健康题库 | stem、options:[{key,text}]、answer 连写如 ABCD、analysis、scoringNote | 已是统一形态；答案连写拆分；analysis 与 scoringNote 去重后合并为 解析 |
| 统一后 | 题型/题干/选项A-H/答案/解析/图片/标签/领域 | 运行时 Question{ type, stem, options[{key,label,content}], answer{optionKeys} } |

字段冲突一律以统一模型为准，源文件不改写：k/t → key/text；正确/错误 → 判断题 true/false；A,C,D 与 ACD 都接受。

## 5. 对账证据

| 检查 | 方法 | 结果 |
| --- | --- | --- |
| 6 个旧库是否丢题/改答案 | 基座 banks/2025-2026-2 原本已内置这 6 个库；把本次从源仓库重提取的结果与它逐题比对，key = 题干 + 选项A–H（去空白） | 1049 题：**键未匹配 0 / 答案不同 0 / 题型不同 0** |
| 心理健康 250 题 | 抓取侧 16 小节题量 vs 题库题量 | 判断 107 + 单选 78 + 多选 65 = 250，答案覆盖 100% |
| 总量 | manifest.json 求和 vs 校验器统计 | 9 库 1309 题，questionCount 全部一致，问题 0 |
| 选项完整性 | 逐库扫描最大选项数 | 6 选项题（A–F）完整，Excel/Word/PDF 导出动态列 |
| 可用性 | Playwright 全流程 | 判分、少选不得分、错题本、考试页 14 项断言通过 |
## 6. 踩过的坑（都已修）

| 现象 | 根因 | 修复 |
| --- | --- | --- |
| 65 道多选答案全空 | parseAnswer 只认单个字母，ABCD 连写被整段丢弃 | 改为拆字母 + 去重 + 排序 |
| 判断题校验报错 | 判断题为 true/false，校验器按 a/b 检查 | 判断题单独放行 true 与 false |
| 示例题库 id 冲突 | 构建示例.csv 与 .json 生成同名 id | 重命名为 构建示例-CSV / 构建示例-JSON |
| 构建失败：Rolldown failed to resolve import canvg | jspdf 的可选依赖未装 | npm install canvg |
| 线上模式导入失败 | raw.githubusercontent.com 在本机不可达 | 导入器支持 --from-dir 离线模式 |
| 解析文案重复 | analysis 与 scoringNote 内容相同 | 合并时用 Set 去重 |
| 选项显示为空（历史 bug） | 题库 JSON 用 k/t，导出脚本读 key/text | 统一为 {key,text}，导出脚本按统一模型读取 |

## 7. 重跑与回滚

整条管线是幂等的：

```bash
npm run import:semester -- --from-dir %TEMP%\ghrepos   # 重写 banks/2025-2026-2/*.json
npm run import:xinli                                   # 重写 心理健康 库
npm run build:banks                                    # 重建 public/generated（整体覆盖）
npm run validate:banks                                 # 体检，出问题 exit 1
npm run test:e2e                                       # 端到端回归
```

回滚只需 git checkout -- banks public/generated；源文件与产物分层，任何一层都可单独还原，不需要动代码。

## 8. 新增题库的方式

两条路，都不需要改页面代码：

1. **零代码**：把 .xlsx / .csv / .json / .docx 丢进 banks/<任意子目录>/，字段按 docs/unified-schema.md 的表格层写，npm run build:banks 即可上线。
2. **写导入器**：源站结构复杂（内联 JS、私有接口）时，仿照 import-semester-banks.mjs 写一个脚本，产出同样的 题型/题干/选项A-H/答案 行，再并入 banks/。
