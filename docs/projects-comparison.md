# 刷题 / 题库类 Web 项目拆解

两部分：**A. 10 个开源项目**（读 README、SQL DDL 与模型源码，含 schema 证据）；**B. 本账号 8 个刷题站**（代码级拆解，它们是本次合并的真实来源）。最后归纳通用设计要点与本站取舍。

## A. 10 个开源项目对比

| 项目 | 功能模块 | 数据模型要点 | 技术栈 | 可借鉴点 |
| --- | --- | --- | --- | --- |
| **didi/xiaoju-survey**（问卷/表单，★3.8k） | 40+ 题型物料、显示与跳转逻辑、选项配额、断点续答、分题统计与交叉分析、数据导出、空间与多角色权限、AI 生成问卷；**无判分/错题本/交卷** | 题目 = 协议 + meta 描述 + 渲染组件 + 设置器；`field` 为题 ID，`options[{text, others, hash}]`，**hash 是稳定选项 ID**，多选值是 hash 数组；无 correctAnswer/score | Vue3 + ElementPlus；NestJS + MongoDB；Docker | 题型四件套插件化；**选项用稳定 hash 而不是下标**（重排/插入不破坏历史作答） |
| **surveyjs/survey-library**（★4.9k） | JSON 驱动的表单/问卷/quiz 与计分；20+ 题型；条件可见性、分支、计算值、表达式校验、多步导航、自动保存、部分提交；多框架渲染包；无后端与用户体系 | 定义 JSON：`pages[].elements[]`，题目含 `type`（radiogroup/checkbox）、`name`、`choices`，quiz 用 `correctAnswer` + `score`；回答以 `name` 为 key（多选数组），**定义与回答分离** | TypeScript；survey-core + react/angular/vue3/js 渲染包；零后端 | 把 schema 当产品（可版本化、可 diff、可 AI 生成）；表达式逻辑；一份 JSON 同时驱动设计器与渲染器 |
| **moodle/moodle**（quiz 子系统，★7.7k） | 题库（question/category/qbank）、组卷（固定卷、随机抽题、乱序）、多次尝试 attempt、限时、判分、反馈、成绩册、题目难度与区分度报表、Moodle XML/GIFT 导入导出、角色能力体系 | `question`（qtype、defaultmark、penalty）+ 题型扩展表如 `qtype_multichoice_options`（single、shuffleanswers、各档 feedback）；`question_answers` **每条答案自带 `fraction`** | PHP + MySQL/PG；Mustache + AMD JS；题型插件四件套（questiontype/question/renderer/install.xml） | **fraction 判分模型**：多选部分分、错选倒扣都能表达，是「少选不得分」之外的另一条路；attempt 状态机与步骤级保存 |
| **lsgwr/spring-boot-online-exam**（★1.7k） | 题库（含图片题）、试卷（单选/多选/判断）、考试大厅、限时倒计时自动交卷、服务端判分、交卷后逐题回显对错与得分、考试记录、成绩等级、教师端题库与试卷、管理员学科与用户 | `Question{questionOptionIds, questionAnswerOptionIds, questionImage}`；`Exam{examQuestionIds, examQuestionIdsRadio/Check/Judge, examTimeLimit}`；`ExamRecord{answerOptionIds, examJoinScore, examResultLevel}` | Java 21 + Spring Boot + JPA + JWT；MySQL8；Vue3 + Vite + Pinia + ElementPlus + ECharts；Docker | 「考试 = 题型 ID 串 + 题型总分」的极简组卷；交卷后逐题回显；自动交卷 |
| **shuzhao11/quiz**（★393） | 题库（x 单选 / y 多选 / z 判断 + 课程分类）、人工与随机组题、考试时间窗、前台考试与历史卷、后台学生/教师/班级/试题/试卷/成绩、班级及格率 | `question{question_type, question_opa..opd, question_opright}`；`paper{score_sin, score_che, score_jug}`；`record{record_answer, record_acc, record_score}`；`exam{paper_id, exam_begin, exam_end}` | Spring Boot + MyBatis + Thymeleaf + Bootstrap + jQuery；MySQL | 随机组卷交互；**不建议二次开发**：选项平铺 A–D、答案字符串全等比较有顺序敏感 bug、无部分分 |
| **DMOJ/online-judge**（★1.2k） | 题目与测试点、提交、判题（60+ 运行时、交互题）、比赛（ICPC/IOI/AtCoder/ECOO 赛制）、Elo-MMR 积分、通过率、私有题、MOSS 查重、OAuth/2FA | `Problem{code, time_limit, memory_limit, points, partial, allowed_languages, short_circuit, ac_rate}`；`LanguageLimit`（按语言覆盖时限内存）；`Submission{status, result AC/WA/TLE/MLE/CE, points, case_points, batch}` | Python/Django + PostgreSQL + Redis/Celery；独立 judge 守护进程与多语言沙箱 | 判题状态机与结果码；**按测试点比例给部分分**；语言级资源限制；`ac_rate` 物化统计 |
| **Improwised/jovVix**（实时竞答，★63） | 建 quiz 与题目（图片、分值、时长、顺序）、CSV 导题、分类与共享、实时竞答房间（join code）、实时排行榜、solo 模式、AI 出题（自带 provider key，AES-256-GCM 加密）、管理看板 | `Question{type, options JSONB, answers []int, points, duration_in_seconds}`；`ActiveQuizQuestions{question_id, next_question, active_quiz_id, order_no}` —— **题目游标用链表** | Nuxt 4/Vue3 + Pinia；GoFiber + PostgreSQL 15 + Valkey/Redis + WebSocket；Ory Kratos；Docker | 实时答题的「题目游标」链表（支持跳题、暂停、断线续答）；房间成员跨局复用；`quiz_version` 指纹隔离排行榜 |
| **iamrohitsuthar/Quizller**（★158） | 教师建班/建学生/建测验/加题、Excel 批量导题、按测验生成随机密码、FPDF 打印学生凭证、学生逐题作答即时判分、测验与题目统计 | `Questions{title, optionA..optionD, correctAns, score}`；`score{test_id, question_id, correct_count, wrong_count}`；`students{rollno, password, score}` | PHP 原生 + MySQL + jQuery/Bootstrap + FPDF + SpreadsheetReader | 轻量凭证分发（rollno + 随机密码 + PDF）适合线下机房；**题目级对错计数可算 P 值（难度）** |
| **MEARZIM/LeetCode-Clone**（★28） | 题目列表、题面（示例/约束/视频）、代码编辑器、运行与提交判题、已解决标记、收藏、点赞点踩、个人进度、自建认证 | `problem.json`：`{id, title, problemStatement, examples[{inputText, outputText, explanation}], constraints, difficulty, category, starterCode, testCase{input[], output[]}}` | Next.js（App Router）+ Tailwind + MongoDB/Mongoose + python-shell + 自建 crypto 认证 | 题面 JSON 结构完整可序列化（可当题库交换格式）；留存通过代码做「我的题解」；**不建议照搬**：`python-shell` 无沙箱直接跑用户代码 |
| **fkozlicki/quizlet-clone**（★66） | 学习集 CRUD、单词卡排序、四种学习模式（Flashcards / Learn 自适应多选 / Match 配对 / Test）、星标、文件夹、合并、打印导出、活动流、OAuth、暗色 | `flashcard{term, definition, position, studySetId}`；`study_set{uuid, title, description, userId}`；`starredFlashcard` 充当轻量错题 | Turborepo；Next.js 14 + tRPC + Drizzle + PostgreSQL + NextAuth | 「记忆→识别→测试」分层学习模式；`position` 保序；星标做错题替代；monorepo 分层（db/api/web） |

## B. 本账号 8 个刷题站（代码级拆解）

这 8 个是本次合并的真实素材，拆解结论直接决定「拿谁当基座」「其余怎么迁」。字段名照抄源码。

| 仓库 | 页面/交互 | 数据模型（源码字段） | 技术栈 | 判分实现 | 结论 |
| --- | --- | --- | --- | --- | --- |
| **rugu-quiz** | 11 页：首页/题库/练习/考试/考试结果/错题/搜索/收藏/笔记/导入导出/设置；路由 hash | `banks/<标签>/<题库>.json` 源 → `scripts/build-banks.mjs` → `public/generated/manifest.json` + `generated-*.json`；运行时有 `Question/QuestionOption/QuestionAnswer` 类型；题型 `single/multiple/judge/blank/short` | Vue 3 + Vite + TS + Pinia + Vue Router + Dexie(IndexedDB) + KaTeX + SheetJS + mammoth + jsPDF | 单选/判断全等；多选与标准答案集合全等（少选即错）；填空按多答案匹配；简答人工看 | **基座**。唯一做到「题库是数据、UI 是代码」 |
| **rugu-cloud** | 需注册登录；题库列表按 ACL 过滤；学习数据云同步 | D1 表存题库与作答，导入走 JSON bulk；题型枚举与 rugu-quiz 完全一致 | Cloudflare Pages + Pages Functions + D1 + KV；PBKDF2 口令 | 与 rugu-quiz 同规则，在 Functions 里实现 | 保留为「多用户/云同步」路线，不作基座（要域名+云资源+账号） |
| **xigai-quiz** | 单页：章节下拉 + 顺序刷题 + 对错即时反馈 + localStorage 进度 | index.html 内联数组：`q` / `options[]` / `answer`（**选项下标**） | 单文件 HTML + 原生 JS | 单选用下标相等；多选比较数组 | 合并；337 题已迁入「习概」 |
| **nihongo-quiz** | 单页：词汇/语法分块 + 填空输入 | 内联数组，含填空题（`blank`） | 单文件 HTML | 填空按字符串包含匹配（大小写敏感） | 合并；303 题（含 65 填空）→「大学日语Ⅲ」 |
| **rtthread-quiz** | 单页：题号导航 + 收藏 + 乱序 | `question_bank.json`，自有字段名（含中文类型名） | HTML + 原生 JS + fetch JSON | 每题一个正确项，选择题按值比较 | 合并；72 题（46 填空）→「实时操作系统」 |
| **comm-theory-static-quiz** | 单页：按章刷题 + 简答题展示参考答案 | `js/question.js`：`q` / `options` / `answer`，含 4 道简答 | HTML + 原生 JS | 客观题全等；简答只看不判 | 合并；70 题 →「通信系统原理」 |
| **embed-quiz** | 单页：题型筛选 + 错题重做 | `js/question.js`，字段同上，含 15 填空 | HTML + 原生 JS | 全等比较，多选顺序敏感（bug 源） | 合并；167 题 →「嵌入式应用开发」 |
| **qingxingsai.github.io** | 单页：青心赛宣传 + 100 题刷题，GitHub Pages 托管 | index.html 内联数组，**全部单选** | 单文件 HTML + Pages | 单选全等 | 合并；100 题 →「青星赛心理健康」；站点可保留作展示 |

共性缺陷（也是合并的动机）：六个单库站都把题目、判分、UI 写在一个文件里 —— 题目无法被其它程序读取，无法对账、无法换皮、无法加错题本；`answer` 存选项下标，一旦重排选项答案就错位；多选用数组比较，**顺序敏感**。

## C. 通用设计要点（12 条）

1. **题库是数据，不是页面**。源文件（`banks/*.json`）→ 构建产物（`manifest.json` + 分库 json）→ 运行时类型，三层分离后才能对账、迁移、换 UI。（rugu-quiz、surveyjs）
2. **选项要有稳定 ID**。存 `key`（A/B/C…）而不是下标，渲染时可乱序而不破坏判分；xiaoju-survey 更进一步用选项内容 `hash` 当 ID，重排、插入新选项都不影响历史作答。
3. **题型枚举集中定义**。一份 `single/multiple/judge/blank/short` 枚举被 rugu-quiz 与 rugu-cloud 两个独立实现共用，说明它是够用的最小集合；扩展题型应加枚举而不是塞特例。
4. **多选判分必须显式声明策略**。三选一：全等（少选错、多选错）/ 少选给部分分 / 错选倒扣。Moodle 用 `question_answers.fraction` 逐项表达权重，是唯一能同时表达这三种的模型；本站取「全等 + 提示少选不得分」，因为课程原始规则如此。
5. **答案与解析同源**。`answer`（判分）+ `analysis`（讲解）+ `scoringNote`（少选不得分之类规则）分开存，判分只读前者，避免把说明文字混进答案字符串（源仓库就有 `ABCD(少选不得分)` 这种脏数据）。
6. **构建期校验，不要运行期兜底**。`validate:banks` 校验答案落在选项集合内、判断题答案是 true/false、多选至少两项、选项 key 连续，构建失败优于线上答对不了。
7. **错题本用「题目 ID + 最近一次作答」两张表**，不要复制题目正文；quizlet-clone 的 `starredFlashcard` 说明轻量星标就够用，但要做「重做后移出」就必须留最近结果。
8. **作答状态与题目分离**。surveyjs 的回答以 `name` 为 key、Moodle 用 attempt 表，都是这个思路：换题、改题面不丢进度。
9. **考试 = 题目 ID 串 + 分值/时长配置**（spring-boot-online-exam），不要为考试单独建一套题目表。
10. **导入器要能离线跑**。`--from-dir` 模式让迁移不依赖网络（本次 raw.githubusercontent 不可达就是靠它）；导入先 dry-run 出报告（题量、题型分布、缺答案清单），再落库。
11. **实时竞答才需要游标**。只有 jovVix 这类实时房间才需要 `next_question` 链表；自测型刷题站用「题号 + 顺序数组」即可，别过度设计。
12. **判分逻辑要可单测**。把「答案 → 得分」写成纯函数，E2E 只验证界面回显；否则每次改 UI 都要重跑全部判分用例。

## D. 本站取舍

| 维度 | 候选 | 取舍 | 理由 |
| --- | --- | --- | --- |
| 基座 | rugu-quiz / rugu-cloud / 自己写 | **rugu-quiz** | 已有 11 页、5 题型、错题本、导入导出；数据与 UI 已分离，迁移成本只是往 banks/ 加数据 |
| 后端 | 无 / Cloudflare（rugu-cloud 路线） | **无（纯前端 + IndexedDB）** | 单机自测场景；需要多用户时可直接接 rugu-cloud 的 D1 模型，题型枚举已对齐 |
| 多选判分 | 全等 / fraction 部分分 | **全等 + 提示「少选不得分」** | 跟课程原始规则一致；fraction 作为后续可选项写进文档，不在本次实现 |
| 选项存储 | 下标 / key | **key（A–F 动态）** | 选项乱序是本站功能，下标方案会直接判错 |
| 题库格式 | 内联数组 / 独立 JSON | **独立 JSON + 构建产物** | 可对账（本次 1049 题三方比对 0 差异）、可校验、可增量导入 |
| 旧站处置 | 删除 / 归档 | **源码归档、README 指向新站** | 不可逆操作需先确认；旧站仍有展示价值（如青心赛） |
| 部署 | 自建 / GitHub Pages | **先本地，部署方式待用户确认** | 用户把部署与访问要求列为待补充项 |