# GitHub 仓库盘点（账号 TLSecrets）

盘点日期：2026-11-29　可见仓库：17 个（公开 13 / 私有 4）

方法：网页仓库列表 + api.github.com/users/TLSecrets/repos（未认证，只能读到公开仓库）。私有仓库的名称来自网页列表，内容不可读，因此不对其用途下断言。

## 1. 总表

| 仓库 | 可见性 | 语言 | 大小 | 用途 | 数据格式 | 题量 | 处理建议 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rugu-quiz | 公开 | Vue | 445KB | 如故题库，纯前端刷题站 | banks/*.json + 构建产物 | 6 库 1049 题 | **保留并演化为 quiz-hub（基座）** |
| rugu-cloud | 公开 | JavaScript | 173KB | 如故云题库，Cloudflare Pages + Functions + D1 + KV | D1 SQL 表 + JSON 导入 | 与 rugu-quiz 同源 6 库 | **保留**（服务端/账号路线，模型一致） |
| xigai-quiz | 公开 | HTML | 38KB | 习概题库训练系统 | index.html 内联 JS 数组 | 337 | **合并**（已并入），源码归档 |
| nihongo-quiz | 公开 | HTML | 22KB | 大学日语Ⅲ 期末复习 | index.html 内联 JS 数组 | 303（含 65 填空） | **合并**（已并入），源码归档 |
| rtthread-quiz | 公开 | HTML | 62KB | 嵌入式实时操作系统题库 | question_bank.json | 72（含 46 填空） | **合并**（已并入），源码归档 |
| comm-theory-static-quiz | 公开 | HTML | 202KB | 通信系统原理静态刷题页 | js/question.js | 70（含 4 简答） | **合并**（已并入），源码归档 |
| embed-quiz | 公开 | JavaScript | 165KB | 嵌入式应用开发题库（客观题） | js/question.js | 167（含 15 填空） | **合并**（已并入），源码归档 |
| qingxingsai.github.io | 公开 | HTML | 180KB | 第十一届青心赛题库站（GitHub Pages） | index.html 内联 JS 数组 | 100 | **合并**（已并入）；站点本身可保留展示 |
| wechatDownload | 公开 | — | 97MB | 公众号文章批量下载工具（含 MCP/Skill） | — | — | 不改动（非题库） |
| wx-assist | 公开 | — | 5.3MB | 「摘星」微信助手：AI 群聊摘要 / 提醒 / RAG 检索 / 归档导出 | — | — | 不改动（非题库） |
| MaaWXQChess | 公开 | Python | 82KB | 王者万象棋小助手（图像识别 + 模拟控制，MaaFramework） | — | — | 不改动（非题库） |
| ZFCourseTakingAssistant | 公开 | JavaScript | 3.5MB | 正方教务选课演示脚本（作者标注仅供学习） | — | — | 不改动（非题库） |
| Story2MUD | 公开 | — | 1.1MB | 把小说转成 HTML 版 MUD 游戏 | — | — | 不改动（非题库） |
| cc-haha | 私有 | — | — | 不可读 | — | — | 跳过（私有，无权限） |
| Neko-SportsWorld-Tool | 私有 | — | — | 不可读 | — | — | 跳过（私有，无权限） |
| material-system | 私有 | — | — | 不可读 | — | — | 跳过（私有，无权限） |
| mind-harbor | 私有 | — | — | 不可读 | — | — | 跳过（私有，无权限） |

> 私有仓库四个按名称判断均非题库类，但**没有读取权限，不做定论**；如需纳入，请提供访问方式或导出数据。
## 2. 题库类仓库详情

### 2.1 rugu-quiz（基座，保留）

- 技术栈：Vue 3 + Vite + TypeScript + Pinia + Vue Router（hash）+ Dexie/IndexedDB + KaTeX + SheetJS + mammoth + jsPDF。
- 已有能力：11 个页面（首页/题库/练习/考试/考试结果/错题/搜索/收藏/笔记/导入导出/设置），5 种题型，错题本持久化，PDF 导出，Excel/Word/CSV/JSON 导入导出。
- 数据形态：banks/<标签>/<题库>.json 源文件 → scripts/build-banks.mjs → public/generated/manifest.json + generated-*.json。
- 可复用度：**最高**。题库是数据、UI 是代码，二者已经分离；本次迁移只是往 banks/ 里加数据。

### 2.2 rugu-cloud（保留）

- Cloudflare Pages（原生 SPA）+ Pages Functions + D1 + KV；带注册登录（PBKDF2）、私有/公共题库 ACL、学习数据按用户隔离、审计日志、限流。
- 与 rugu-quiz 共用题型枚举 single/multiple/judge/blank/short，但数据落 D1、导入走 JSON bulk。
- 结论：**不适合作为统一站基座**（要域名+云资源+账号体系），但它是「需要多用户/云同步」时的现成路线，模型可直接对接。

### 2.3 六个单库站（合并）

共同特征：单文件 HTML + 内联 JavaScript 数组，UI 与判分逻辑写死在页面里，题目无法被其它程序复用；localStorage 存进度。

| 仓库 | 数据位置 | 原始字段 | 题量 | 迁入后的库名 |
| --- | --- | --- | --- | --- |
| xigai-quiz | index.html 内联 | q / options[] / answer(下标) | 337 | 习概 |
| nihongo-quiz | index.html 内联 | 同上，含填空题 | 303 | 大学日语Ⅲ |
| rtthread-quiz | question_bank.json | 自有字段名 | 72 | 实时操作系统 |
| comm-theory-static-quiz | js/question.js | q / options / answer | 70 | 通信系统原理 |
| embed-quiz | js/question.js | 同上 | 167 | 嵌入式应用开发 |
| qingxingsai.github.io | index.html 内联 | 同上，全部单选 | 100 | 青星赛心理健康 |

迁移后它们的题库全部进入 quiz-hub 的 banks/2025-2026-2/，源码保留但不再作为刷题入口（建议在各仓库 README 顶部加一行指向统一站）。

## 3. 结论

- **保留 2 个**：rugu-quiz（→ quiz-hub 主站）、rugu-cloud（云版路线）。
- **合并 6 个**：六个单库站的题库已全部迁入，共 1049 题，源码归档。
- **跳过 4 个**：私有仓库不可读，不臆造内容。
- **不改动 5 个**：与题库无关（下载工具、微信助手、游戏脚本、选课脚本、MUD）。
- 合并后总量：9 个库 1309 题（1049 旧库 + 250 新增 + 10 示例），校验问题 0。
