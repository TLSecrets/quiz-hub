# 统一题目数据模型（Unified Question Schema）

本文定义 quiz-hub 的题目模型，以及「原始题库 → 统一模型」的映射规则。
模型在代码中的唯一事实来源是 `src/types/question.ts`，本文是它的文字版与兼容说明。

## 1. 三层数据

| 层 | 位置 | 作用 | 谁写 | 
| --- | --- | --- | --- |
| 源文件层 | `banks/<标签>/<题库名>.json`、`.csv`、`.xlsx`、`.docx` | 人可读、可版本管理的题库源 | 人 / 导入脚本 |
| 构建产物层 | `public/generated/generated-*.json` + `manifest.json` | 浏览器直接加载的静态数据 | `scripts/build-banks.mjs` |
| 运行时模型层 | `src/types/question.ts`（TypeScript 接口） | 页面渲染、判分、错题、导出的统一结构 | 构建期映射 + 导入器 |

源文件层刻意保持「表格友好」（题型/题干/选项A-H/答案/解析/图片/标签/领域），
这样同一份数据既能写 JSON，也能直接贴进 Excel 导入模板；复杂结构（选项 id、媒体锚点、来源行号）由构建期补齐。

## 2. 源文件字段（表格友好层）

| 字段 | 必填 | 说明 | 可接受的别名 |
| --- | --- | --- | --- |
| `题型` | 否 | single/multiple/judge/blank/short 或中文单选/多选/判断/填空/简答；留空时按选项与答案自动推断 | `type`、`类型` |
| `题干` | 是 | 题目正文，支持 Markdown 与 `$...$` / `$$...$$` 公式 | `stem`、`题目` |
| `选项A` … `选项H` | 选择/判断题必填 | 最多 8 个选项，留空即不存在；判断题可留空（默认 正确/错误） | — |
| `答案` | 是 | 选择/判断：字母（`B`、`ACD`、`A,C,D`、`正确/错误`）；填空：空格分隔多空答案；简答：参考答案文本 | `answer` |
| `解析` | 否 | 解析文本；多选题可写「少选不得分」等评分说明 | `explanation` |
| `图片` | 否 | `;` 分隔的图片地址，`答案:` 前缀表示答案配图 | `images`、`image` |
| `标签` | 否 | 题目级标签（本次题库用「小节号 第N题」） | `tags` |
| `领域` | 否 | 分类/章节，用于筛选与组卷（本次题库用章名） | `domain`、`分类`、`category` |

## 3. 运行时模型

```ts
type QuestionType = 'single' | 'multiple' | 'judge' | 'blank' | 'short'

interface QuestionOption {
  id: string        // 稳定 id，如 opt-a / opt-true
  label: string     // 展示标签 A/B/C…（选项乱序后会重新分配）
  content: string   // 选项正文
  key: string       // 稳定键 a/b/c…（乱序不变，判分用它）
  media?: QuestionMedia[]
}

interface QuestionAnswer {
  optionKeys?: string[]  // 选择/判断：正确选项的 key 集合
  texts?: string[]       // 填空：按空顺序；简答：单段参考答案
  explanation?: string;  // 解析（含评分说明）
  media?: QuestionMedia[]
}

interface Question {
  id: string; bankId: string; type: QuestionType;
  stem: string; media: QuestionMedia[];
  options?: QuestionOption[]; answer: QuestionAnswer;
  domain?: string; tags?: string[];
  sourceMeta?: { fileName?: string; sheet?: string; row?: number; inferredType?: boolean; uncertain?: boolean }
}
```

### 示例：判断题

```json
{
  "id": "q-generated-大学生心理健康-2026秋-1",
  "bankId": "generated-大学生心理健康-2026秋",
  "type": "judge",
  "stem": "心理健康是一种客观体验",
  "media": [],
  "options": [
    { "id": "opt-true", "key": "true", "label": "A", "content": "正确" },
    { "id": "opt-false", "key": "false", "label": "B", "content": "错误" }
  ],
  "answer": { "optionKeys": ["false"] },
  "tags": ["1.4 第1题"],
  "domain": "第一章 做一名身心健康的大学生"
}
```

### 示例：多选题（含少选不得分说明）

```json
{
  "id": "q-generated-大学生心理健康-2026秋-5",
  "type": "multiple",
  "stem": "人的健康包括（ ）这几个部分，缺一不可。",
  "options": [
    { "id": "opt-a", "key": "a", "label": "A", "content": "身体健康" },
    { "id": "opt-b", "key": "b", "label": "B", "content": "心理健康" },
    { "id": "opt-c", "key": "c", "label": "C", "content": "社会适应良好" },
    { "id": "opt-d", "key": "d", "label": "D", "content": "道德健康" }
  ],
  "answer": { "optionKeys": ["a", "b", "c", "d"], "explanation": "多选，少选不得分" },
  "tags": ["1.4 第5题"],
  "domain": "第一章 做一名身心健康的大学生"
}
```

### 示例：六选项单选题（验证 A–F 可变数量）

```json
{
  "id": "q-demo-6opt",
  "type": "single",
  "stem": "以下哪项正确？",
  "options": [
    { "id": "opt-a", "key": "a", "label": "A", "content": "选项一" },
    { "id": "opt-b", "key": "b", "label": "B", "content": "选项二" },
    { "id": "opt-c", "key": "c", "label": "C", "content": "选项三" },
    { "id": "opt-d", "key": "d", "label": "D", "content": "选项四" },
    { "id": "opt-e", "key": "e", "label": "E", "content": "选项五" },
    { "id": "opt-f", "key": "f", "label": "F", "content": "选项六" }
  ],
  "answer": { "optionKeys": ["f"] }
}
```

选项数量由数据决定（2–8 个），页面、导出（Excel/Word/PDF）与判分都不假设固定 4 个。

## 4. 编码规则（踩过的坑）

| 规则 | 原因 |
| --- | --- |
| 判断题不使用 a/b，固定 `true` / `false` | 判断题的「正确/错误」不是字母选项，固定 key 后乱序、导入导出都不丢语义 |
| 多选题答案允许连写 `ABCD` | 多数题库导出为连写；构建期 `parseAnswer` 会拆成 `[a,b,c,d]`。**旧版仅识别单个字母，导致 65 道多选答案全空**，已修 |
| 答案字母统一小写 key | 页面上 `label` 是大写 A/B，`key` 是小写 a/b；乱序只改 label，不改 key |
| 选项正文是稳定身份，标签不是 | 开启选项乱序后 A/B 会重排，端到端测试因此按正文匹配选项 |
| `解析` 中的「少选不得分」只作说明 | 判分统一走严格全等，说明文字不参与计分 |

## 5. 判分规则

| 题型 | 判分 | 说明文案 |
| --- | --- | --- |
| 判断题 | 所选 key 集合与答案集合完全相等 | 回答正确 / 回答错误 |
| 单选题 | 集合完全相等（单元素） | 回答正确 / 回答错误 |
| 多选题 | **集合完全相等**：少选、多选、错选都判错 | 全部选对 / 多选需与标准答案完全一致 |
| 填空题 | 逐空比对，可配置忽略大小写与空格 | 填空全部正确 / 部分正确（半对）/ 错误 |
| 简答题 | 不自动判分，交卷后自评（对/半对/错） | — |

「少选不得分」在实现上不是独立开关，而是多选题的唯一判分口径（`src/lib/grade.ts` 的 `sameKeySet` 全等比较）。
将来若需要「少选得部分分」，只需在 `grade.ts` 的 `multiple` 分支按命中比例计分——`optionKeys` 已包含判定所需的全部信息，模型不必改字段。

## 6. 校验规则（`npm run validate:banks`）

1. 题干非空；2. 答案非空；3. 选择题选项 ≥ 2；4. 判断题恰好 2 个选项且 key ∈ {true,false}、答案取其一；
5. 多选题答案 ≥ 2 个且不重复；6. 选项 key ∈ a–h（判断题允许 true/false）；7. 答案必须在选项集合内；
8. 题量与 `manifest.json` 声明的 `questionCount` 一致；9. 题库 id 不重复；10. 构建产物与源文件同名同源。

最近一次校验：9 个库 / 1309 题 / 0 问题（报告见 `docs/bank-report.md`）。

## 7. 来源格式 → 统一模型 映射

| 来源格式 | 原始形态 | 映射方式 |
| --- | --- | --- |
| 独立站 HTML 内联数组（xigai/nihongo/qingxingsai） | `{ q, options[], answer: 1 }`（answer 为 0 基下标） | 下标 → 字母 → key；`q` → 题干 |
| 独立站 JS 数据文件（embed/comm） | `js/question.js` 内的对象数组，字段同上或含 `type` | 同上；`type` 归一化为 single/multiple/judge |
| JSON 题库（rtthread） | `question_bank.json`，字段名不一致 | 按字段别名表映射；判断题为布尔答案 |
| 本次抓取题库（心理健康） | `{ type, stem, options:[{key,text}], answer:"ABCD", analysis, scoringNote }` | `options.key/text` 已是统一形态；`answer` 连写拆分；`analysis + scoringNote` 去重后写 `解析` |
| Excel / CSV | 表头即字段名 | `build-banks.mjs` 的 `normalizeHeader` 归一化中英文表头 |
| Word | 段落/表格文本 | `mammoth` 提取后按同上规则解析 |

字段冲突一律以统一模型为准：`k`/`t` → `key`/`text`，`answer`/`题型` 等中文别名 → 统一字段，映射结果写进构建产物，源文件不改写。
