# 刷题 Web 项目拆解（10 个）

拆解对象：8 个是本账号下的真实项目（已克隆到本地、读过源码，属于代码级拆解），另 2 个是不同产品形态的参考案例（不臆造其内部实现，只对比公开的产品形态与交互）。

- 代码级：rugu-quiz、rugu-cloud、comm-theory-static-quiz、embed-quiz、rtthread-quiz、xigai-quiz、nihongo-quiz、qingxingsai.github.io
- 参考级：AnkiWeb（间隔重复记忆）、问卷星/考试星类在线考试平台（表单 + 成绩统计）

## 1. 对比表

| 项目 | 功能模块 | 页面结构 | 题目数据模型 | 交互流程 | 技术栈 | 可借鉴点 |
| --- | --- | --- | --- | --- | --- | --- |
| **rugu-quiz**（基座） | 练习、模拟考试、错题本、收藏、笔记、搜索、导入导出、设置、手册 | 11 个路由页：首页 / 题库 / 练习 / 考试 / 考试结果 / 错题 / 搜索 / 收藏 / 笔记 / 导入导出 / 设置 | 源文件表格层（题型/题干/选项A-H/答案/解析/图片/标签/领域）→ 运行时 Question{options[{key,label,content}], answer{optionKeys,texts,explanation}} | 选题库→配练习（题型/顺序、乱序、即时判分）→逐题作答→即时反馈→交卷汇总→错题入库 | Vue3 + Vite + TS + Pinia + Vue Router(hash) + Dexie(IndexedDB) + KaTeX + SheetJS + mammoth + jsPDF | 数据与 UI 分离的构建管线；题型枚举覆盖客观+主观；导入模板即字段文档 |
| **rugu-cloud** | 注册登录、私有/公共题库、练习、考试、错题、收藏、笔记、导入导出、设置（服务端持久化）、管理端 | 登录页 / 首页 / 练习 / 考试 / 结果 / 错题 / 搜索 / 收藏 / 笔记 / 导入导出 / 设置 / admin.html | D1 表：users、banks、questions、attempts、wrong_book、favorites、notes、settings、audit_logs；导入用 JSON bulk | 登录（会话 Cookie→KV）→选题库→练习/考试→记录写 D1→跨设备同步 | 原生 SPA（无框架）+ Pages Functions + D1(SQLite) + KV + PBKDF2 | 账号/多端同步的完整参考；题库 ACL 与按用户隔离；安全头/限流/审计 |
| **comm-theory-static-quiz** | 练习、考试（exam.html）、错题收集（collect.html）、收藏、计时、导出、深色 | 多页：index（入口）/ exam / collect + 共享 css/js | js/question.js 内 `const questions = [...]`：{q, options[], answer: 下标} | 选模式→逐题点选→立即判分→错题写 localStorage→collect 页集中复习 | 原生 HTML/CSS/JS，localStorage + sessionStorage | 多页拆分（练习/考试/错题）比单页更清晰；题目与逻辑同文件但对小站够用 |
| **embed-quiz** | 练习、考试、错题、收藏、计时、进度、深色、标签筛选 | 同上多页（index/exam/collect + js/app.js、js/common.js） | js/question.js 数组，含判断题（布尔答案）与填空题 | 选题型/标签→答题→计时→交卷→错题与进度落本地 | 原生 HTML/CSS/JS + 移动端适配 css/mobile.css | common.js 抽出共享判分/存储；移动端单独样式表 |
| **rtthread-quiz** | 练习、错题、收藏、随机、进度、分页、暗色、标签、重置 | 单页 index.html（视图切换） | question_bank.json：独立数据文件，构建时 fetch | 加载 JSON→选题库→分页/随机→判分→错题本地 | 原生 JS + fetch + localStorage | 题库独立成 JSON（可被其它程序复用），单页内做视图切换 |
| **xigai-quiz** | 练习、随机、错题、进度、标签、重置 | 单文件 index.html | 内联 `const questions`，{q, options[], answer: 下标} | 进入即练→点选→判分→进度条 | 原生 JS + localStorage | 单文件极简部署（一个 html 即站）；标签做章节筛选 |
| **nihongo-quiz** | 练习、随机、标签（假名/汉字/外来语/文法） | 单文件 index.html + GitHub Actions 部署 | 内联数组，含填空（假名输入） | 选类别→答题→判分 | 原生 JS | 填空题的输入比对（去空格/大小写）；Actions 自动部署 Pages |
| **qingxingsai.github.io** | 练习、随机、错题、进度、重置 | 单文件 index.html（GitHub Pages 站点） | 内联数组，全部单选 | 顺序/随机练习→判分→错题 | 原生 JS + localStorage + Pages | 以「站点即仓库根」的方式做比赛题库快闪站 |
| **AnkiWeb**（参考） | 卡片管理、间隔重复调度（SM-2/FSRS）、牌组、统计、同步 | 牌组列表 / 复习 / 浏览 / 统计 / 设置 | 卡片=正面/背面/模板/字段；调度状态=难度、稳定度、到期时间 | 复习→自评（重来/困难/良好/容易）→算法算下次到期 | Web + 同步服务端 | 把「记忆调度」做成数据：到期时间决定今天复习什么；对刷题站的启示是错题本可升级为 SRS 队列 |
| **问卷星 / 考试星类**（参考） | 组卷、发布、作答、自动判分、成绩单、统计报表、防作弊 | 建卷 / 发布 / 作答 / 成绩 / 报表 | 试卷=题目集合+分值+时限；答卷=作答记录+得分明细 | 建卷→发布链接→限时作答→提交→出分与排名 | SaaS（服务端渲染 + 数据库） | 分值体系与成绩单/报表；限时与交卷规则；对「模拟考试」模块的补强方向 |
## 2. 归纳：通用设计要点

### 2.1 数据层

1. **题库必须是数据，不是代码。** 8 个项目里 6 个把题目写死在 `index.html` 的 JS 数组里，结果就是「换题库=改代码」。只有 rtthread-quiz（独立 question_bank.json）和 rugu-quiz（banks/ + 构建产物）做到了数据可迁移——这也是本次能一次性合并 1049 题的前提。
2. **字段命名不稳定是所有合并痛点的根因。** 同样是四选一，出现的形态有：`q`/`question`/`stem`；`options` 里带不带 `A.` 前缀；`answer` 是 `0/1/2/3` 下标还是 `A` 字母还是 `ABCD` 连写；判断题是 `true/false` 还是 `正确/错误`。统一模型 + 别名表 + 构建期归一化，是唯一可持续的做法。
3. **选项数量要按数据驱动。** 写死 A–D 的站在遇到 6 选项题时会静默截断；本项目把选项列扩到 A–H，导出也动态列宽。
4. **答案的严格度要写进判分器，不要写进提示文案。** 「少选不得分」若只写在解析里，判分器仍可能给部分分；rugu-quiz 的做法是 `sameKeySet` 全等，文案只是解释行为。

### 2.2 交互层

5. **即时判分 + 错题本是最小可用闭环。** 8 个项目无一例外都有这两块；考试模式（限时、交卷后统一出分）是第二优先级。
6. **练习配置比题目本身更影响体验。** 顺序/随机、题型筛选、选项乱序、自动下一题、即时/手动看答案——这些参数在 rugu-quiz 里全部是可持久化设置。
7. **错题本要能反哺练习。** 六个小站的错题本只能看；rugu-quiz 支持「错题专项训练」，把错题重新组卷，这是把死数据变活的关键一步。

### 2.3 架构层

8. **纯前端 + 本地存储适合单人使用，账号体系是另一条产品线。** rugu-quiz（IndexedDB）与 rugu-cloud（D1 + 账号）是同一套题型模型的两种部署形态：前者零成本上线，后者支持多端同步与题库 ACL。选哪条取决于「是否要跨设备/是否多人共享」。
9. **多页拆分 vs 单页视图切换。** comm/embed 用 index/exam/collect 三个页面，职责清晰、可各自刷新；单文件站用一个 html 切视图，部署最简单但状态管理容易乱。中型项目建议路由级拆分（rugu-quiz 的 11 个路由）。
10. **构建期把数据「编译」进产物。** rugu-quiz 的 banks → public/generated 让浏览器只加载需要的题库 JSON，不需要后端，也不把 1309 题打进 JS bundle。

## 3. 对本站的取舍

| 借鉴点 | 是否采纳 | 说明 |
| --- | --- | --- |
| 数据与 UI 分离（rugu-quiz 路线） | ✅ 采纳 | 迁移成本最低，也是本次合并的基础 |
| 账号体系 / 多端同步（rugu-cloud 路线） | ⏸ 暂不 | 纯静态更适合「发给同学就能用」；rugu-cloud 保留为可选分支 |
| 间隔重复调度（AnkiWeb 路线） | ⏸ 暂不 | 错题本已够用；若要做，最小改动是在错题记录上加 dueAt + 难度 |
| 限时考试与成绩报表（问卷星路线） | ⏸ 暂不 | 基座明确「不做考试计时」，避免与学校正式考试混淆 |
| 多页拆分（comm/embed 路线） | ➖ 不适用 | 基座已是路由级拆分，粒度更细 |
| 移动端单独样式表 | ✅ 已具备 | 基座用响应式布局 + 移动端适配 |
