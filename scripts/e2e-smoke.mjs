/**
 * 端到端冒烟测试：验证「题库 → 练习 → 判分 → 错题本 → 模拟考试」闭环
 *
 * 用法：
 *   node scripts/e2e-smoke.mjs                                  # 默认 http://127.0.0.1:4173
 *   node scripts/e2e-smoke.mjs --base-url http://127.0.0.1:5173 # 打 dev server
 *   node scripts/e2e-smoke.mjs --headed                         # 看真实浏览器
 *
 * 说明：
 * - 复用本机已安装的 Edge/Chrome（playwright-core + executablePath），不下载浏览器；
 * - 正确答案直接读 public/generated 的干净数据，是独立来源，不靠界面自证；
 * - 每个用例前重置浏览器上下文（IndexedDB 干净），避免上一轮答题记录干扰。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const genDir = path.join(root, 'public', 'generated')

const args = new Map()
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i]
  if (!a.startsWith('--')) continue
  const next = process.argv[i + 1]
  if (next && !next.startsWith('--')) { args.set(a.slice(2), next); i++ } else args.set(a.slice(2), 'true')
}
const baseUrl = args.get('base-url') || process.env.BASE_URL || 'http://127.0.0.1:4173'
const headed = args.has('headed')

const BANK_ID = 'generated-大学生心理健康-2026秋'
const results = []
function check(name, ok, detail) {
  results.push({ name, ok, detail: detail || '' })
  console.log((ok ? '[PASS] ' : '[FAIL] ') + name + (detail ? ' — ' + detail : ''))
}

const manifest = JSON.parse(fs.readFileSync(path.join(genDir, 'manifest.json'), 'utf8'))
const bankEntry = manifest.banks.find((b) => b.id === BANK_ID)
const bankData = JSON.parse(fs.readFileSync(path.join(genDir, bankEntry.dataFile), 'utf8'))
const questions = bankData.questions

const need = {
  judge: questions.find((q) => q.type === 'judge' && q.answer.optionKeys?.length === 1),
  singleWrong: questions.find((q) => q.type === 'single' && q.options.length >= 3),
  multiPartial: questions.find((q) => q.type === 'multiple' && q.answer.optionKeys.length >= 3),
  multiFull: questions.find((q) => q.type === 'multiple' && q.answer.optionKeys.length === 2),
}

const exeCandidates = [
  process.env.BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const exePath = exeCandidates.find((f) => fs.existsSync(f))
if (!exePath) {
  console.error('未找到本机浏览器，请用 BROWSER_PATH 指定 Chrome/Edge 路径')
  process.exit(2)
}

const browser = await chromium.launch({
  executablePath: exePath,
  headless: !headed,
  // 本机若配了系统代理，localhost 走代理会挂住
  args: ['--no-proxy-server'],
})

const consoleErrors = []
let page = null

async function freshPage() {
  // 每个用例独立上下文：IndexedDB / localStorage 都是干净的
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message))
  return page
}

async function ready() {
  await page.waitForFunction(() => !document.body.innerText.includes('正在准备本地题库'), null, { timeout: 20000 })
}

async function openQuestion(q) {
  await page.goto(baseUrl + '/#/practice?bankId=' + BANK_ID + '&questionId=' + q.id, { waitUntil: 'load' })
  await ready()
  await page.waitForSelector('.card__stem')
  const stem = (await page.locator('.card__stem').innerText()).replace(/\s+/g, '')
  const head = q.stem.replace(/\s+/g, '').slice(0, 8)
  if (!stem.includes(head)) throw new Error('题干不匹配：期望含「' + head + '」/ 实际「' + stem.slice(0, 16) + '」')
}

/**
 * 按「选项正文 → json 选项」匹配点选。
 * 不能按 A/B/C 标签匹配：开启选项乱序后标签会重新分配，正文才是稳定身份。
 */
async function pick(q, keys) {
  const want = new Set(keys)
  const norm = (t) => t.replace(/\s+/g, '')
  const opts = page.locator('.opt')
  const n = await opts.count()
  if (n !== q.options.length) throw new Error('选项数量不一致：页面 ' + n + ' / 数据 ' + q.options.length)
  for (let i = 0; i < n; i += 1) {
    const opt = opts.nth(i)
    const body = norm(await opt.locator('.opt__body').innerText())
    const dataOpt = q.options.find((o) => {
      const c = norm(o.content || '')
      return body === c || (c.length > 3 && body.startsWith(c.slice(0, 8)))
    })
    if (!dataOpt) throw new Error('页面选项「' + body.slice(0, 12) + '」在数据中找不到对应项')
    const pressed = (await opt.getAttribute('aria-pressed')) === 'true'
    const should = want.has(dataOpt.key)
    if (should && !pressed) await opt.click()
    if (!should && pressed) await opt.click()
  }
}

async function submitAndRead() {
  await page.locator('.card__foot .btn--primary').click()
  await page.waitForSelector('.result')
  const badge = (await page.locator('.result__badge').innerText()).trim()
  const hasMsg = await page.locator('.result__msg').count()
  const msg = hasMsg ? (await page.locator('.result__msg').innerText()).trim() : ''
  return { badge, msg }
}

try {
  // 1) 首页
  await freshPage()
  await page.goto(baseUrl + '/#/', { waitUntil: 'load' })
  await ready()
  const homeText = await page.locator('body').innerText()
  check('首页可加载', homeText.includes('题库'), homeText.split('\n').filter(Boolean).slice(0, 2).join(' / '))

  // 2) 题库列表
  await page.goto(baseUrl + '/#/banks', { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(400)
  const banksText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  check('题库列表含心理健康题库', banksText.includes('大学生心理健康'))
  check('题库列表题量与数据一致（250）', banksText.includes('250'))

  // 3) 判断题选对
  await freshPage()
  await openQuestion(need.judge)
  await pick(need.judge, need.judge.answer.optionKeys)
  let r = await submitAndRead()
  check('判断题选对判「正确」', r.badge.includes('正确'), 'badge=' + r.badge)

  // 4) 单选题选错（同时为错题本准备一条记录）
  await openQuestion(need.singleWrong)
  const wrongKey = need.singleWrong.options.map((o) => o.key).find((k) => !need.singleWrong.answer.optionKeys.includes(k))
  await pick(need.singleWrong, [wrongKey])
  r = await submitAndRead()
  check('单选题选错判「错误」', r.badge.includes('错误'), 'badge=' + r.badge)

  // 5) 多选题少选：必须判错（少选不得分）
  await openQuestion(need.multiPartial)
  await pick(need.multiPartial, need.multiPartial.answer.optionKeys.slice(0, -1))
  r = await submitAndRead()
  check('多选题少选判「错误」', r.badge.includes('错误'), 'badge=' + r.badge)
  check('多选题少选提示需完全一致', r.msg.includes('完全一致'), 'msg=' + r.msg)

  // 6) 多选题全选对
  await openQuestion(need.multiFull)
  await pick(need.multiFull, need.multiFull.answer.optionKeys)
  r = await submitAndRead()
  check('多选题全选判「正确」', r.badge.includes('正确'), 'badge=' + r.badge)

  // 7) 错题本收录
  await page.goto(baseUrl + '/#/wrong', { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(600)
  const wrongText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  const wrongFlat = wrongText.replace(/\s+/g, '')
  check('错题本已收录（共 2 题）', wrongText.includes('共 2 题'), wrongText.slice(0, 60))
  check('错题本不含答对的判断题', !wrongFlat.includes(need.judge.stem.replace(/\s+/g, '').slice(0, 8)), need.judge.stem.slice(0, 10))
  check('错题本含答错的单选题', wrongFlat.includes(need.singleWrong.stem.replace(/\s+/g, '').slice(0, 8)), need.singleWrong.stem.slice(0, 10))
  check('错题本含少选的多选题', wrongFlat.includes(need.multiPartial.stem.replace(/\s+/g, '').slice(0, 8)), need.multiPartial.stem.slice(0, 10))

  // 7.5) 复盘三页：记录时间线 / 成绩统计 / 重练计划
  await page.goto(baseUrl + '/#/history', { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(500)
  const historyText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  check('做题记录页可打开', historyText.includes('做题记录'), historyText.slice(0, 40))
  check('做题记录已落库', /正确|错误/.test(historyText) && historyText.includes('大学生心理健康'), historyText.slice(0, 80))

  await page.goto(baseUrl + '/#/stats', { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(500)
  const statsText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  check('成绩统计页可打开', statsText.includes('成绩统计') && statsText.includes('累计作答'), statsText.slice(0, 60))
  check('成绩统计正确率不为空', /\d+(\.\d+)?%/.test(statsText), (statsText.match(/\d+(\.\d+)?%/g) || []).slice(0, 3).join(','))

  await page.goto(baseUrl + '/#/plan', { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(500)
  const planText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  check('重练计划页可打开', planText.includes('重练计划'), planText.slice(0, 40))
  // 刚答错的题按 1 天间隔排期，应落在“未来 7 天”而不是“今天该练”
  check('错题进入重练计划', planText.includes('未来 7 天') || planText.includes('今天该练'), planText.slice(0, 80))

  // 8) 模拟考试
  await page.goto(baseUrl + '/#/exam?bankId=' + BANK_ID, { waitUntil: 'load' })
  await ready()
  await page.waitForTimeout(800)
  const examText = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
  check('模拟考试页可打开', examText.includes('考试') || examText.includes('模拟'), examText.slice(0, 40))

  check('无控制台报错', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '))
} catch (err) {
  check('流程异常中断', false, String((err && err.message) || err).slice(0, 300))
} finally {
  if (page) await page.screenshot({ path: path.join(root, 'docs', 'e2e-last.png') }).catch(() => {})
  await browser.close()
}

const failed = results.filter((x) => !x.ok)
console.log('');
console.log('合计 ' + results.length + ' 项，通过 ' + (results.length - failed.length) + '，失败 ' + failed.length)
if (failed.length) {
  console.log('失败项：' + failed.map((f) => f.name).join('、'))
  process.exit(1)
}
