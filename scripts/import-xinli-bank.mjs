/**
 * 从「大学生心理健康(2026秋)」题库 JSON 生成如故题库源文件
 *
 * 用法：
 *   node scripts/import-xinli-bank.mjs
 *   node scripts/import-xinli-bank.mjs --src "D:/path/bank.json" --tag 2026-2027-1
 *
 * 输入 schema（对话中抓取生成的题库）：
 *   { course, school, source, totalQuestions, totalPoints,
 *     questions: [{ id, chapter, section, no, type, points, stem,
 *                   options: [{ key, text }], answer, analysis, scoringNote }] }
 * 输出 schema：build-banks.mjs 约定的「题型 / 题干 / 选项A-H / 答案 / 解析 / 图片 / 标签 / 领域」
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

const DEFAULTS = {
  src: 'D:/学校/工作/辅导员助理/图书馆同伴共学打卡活动/大学生心理健康课程题库/大学生心理健康(2026秋)_习题题库.json',
  tag: '2026-2027-1',
  outDir: path.join(root, 'banks'),
  fileName: '大学生心理健康(2026秋).json',
}

function parseArgs(argv) {
  const out = { ...DEFAULTS }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--src') out.src = argv[++i]
    else if (a === '--tag') out.tag = argv[++i]
    else if (a === '--out-dir') out.outDir = argv[++i]
    else if (a === '--file') out.fileName = argv[++i]
  }
  return out
}

const LETTERS = 'ABCDEFGH'
const EMPTY_OPTIONS = Object.fromEntries([...LETTERS].map((l) => [`选项${l}`, '']))

/** 判断题统一成 A=正确 / B=错误，与 build-banks.mjs 的 judge 约定一致 */
const JUDGE_TRUE = ['正确', '对', '是', 'true', '√', 'T']

function judgeAnswer(raw) {
  return JUDGE_TRUE.includes(String(raw).trim()) ? '正确' : '错误'
}

function convert(bank) {
  const rows = []
  for (const q of bank.questions || []) {
    const type = String(q.type || '').trim()
    const base = {
      题型: type,
      题干: String(q.stem || '').trim(),
      ...EMPTY_OPTIONS,
      答案: '',
      解析: [...new Set([q.analysis, q.scoringNote].filter(Boolean))].join('；'),
      图片: '',
      // 标签放小节号，便于按节筛选
      标签: [q.section, q.no ? `第${q.no}题` : ''].filter(Boolean).join(' '),
      领域: q.chapter || '',
    }

    if (type === '判断题') {
      rows.push({ ...base, 选项A: '正确', 选项B: '错误', 答案: judgeAnswer(q.answer) })
      continue
    }

    const options = Array.isArray(q.options) ? q.options : []
    options.forEach((opt, i) => {
      if (i >= LETTERS.length) return
      base[`选项${LETTERS[i]}`] = String(opt.text || opt.content || '').trim()
    })

    const keys = options.map((o) => String(o.key || '').toUpperCase()).filter(Boolean)
    const answer = Array.isArray(q.answer) ? q.answer.join('') : String(q.answer || '')
    // 答案统一成无分隔的大写字母串（多选 ABCD），build-banks 会切成 optionKeys
    const normalized = answer.toUpperCase().replace(/[^A-H]/g, '')
    if (type === '多选题' && !normalized) {
      base.答案 = ''
    } else {
      base.答案 = keys.length ? normalized.split('').sort().join('') : normalized
    }
    rows.push(base)
  }
  return rows.filter((r) => r.题干)
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const bank = JSON.parse(fs.readFileSync(args.src, 'utf8'))
  const questions = convert(bank)
  const payload = {
    name: bank.course || '大学生心理健康',
    description: `${bank.school || ''} ${bank.course || ''}｜16 小节 ${bank.totalQuestions || questions.length} 题 / ${bank.totalPoints || ''} 分`.trim(),
    tags: [args.tag, '心理健康'],
    questions,
  }
  const outDir = path.join(args.outDir, args.tag)
  fs.mkdirSync(outDir, { recursive: true })
  const outPath = path.join(outDir, args.fileName)
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8')

  const byType = questions.reduce((acc, q) => ((acc[q.题型] = (acc[q.题型] || 0) + 1), acc), {})
  console.log(`[ok] ${path.relative(root, outPath)} · ${questions.length} 题 ${JSON.stringify(byType)}`)
  if (questions.length !== (bank.totalQuestions || questions.length)) {
    console.warn(`[warn] 题量不一致：源 ${bank.totalQuestions} / 输出 ${questions.length}`)
    process.exitCode = 1
  }
}

main()
