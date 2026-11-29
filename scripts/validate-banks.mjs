/**
 * 题库体检 / 迁移对账
 *
 * 扫描 public/generated/*.json（build-banks.mjs 的产物），逐库核对：
 *   - 题量是否与 manifest 一致
 *   - 是否存在空题干、空答案、选项不足
 *   - 判断题是否恰好 2 个选项、答案是否为 true/false
 *   - 多选答案是否至少 2 个且不重复（少选不得分的前提）
 *   - 选项键是否超出 A-H
 *
 * 用法：node scripts/validate-banks.mjs [--json] [--out docs/bank-report.md]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const genDir = path.join(root, 'public', 'generated')

const args = process.argv.slice(2)
const asJson = args.includes('--json')
const outIdx = args.indexOf('--out')
const outFile = outIdx >= 0 ? path.resolve(root, args[outIdx + 1]) : ''

const manifest = JSON.parse(fs.readFileSync(path.join(genDir, 'manifest.json'), 'utf8'))
const banks = Array.isArray(manifest) ? manifest : manifest.banks || []

const TYPE_LABEL = { single: '单选', multiple: '多选', judge: '判断', blank: '填空', short: '简答' }
const problems = []
const rows = []

for (const meta of banks) {
  const file = path.join(genDir, meta.dataFile || `${meta.id}.json`)
  if (!fs.existsSync(file)) {
    problems.push({ bank: meta.name, id: meta.id, kind: 'missing-file', detail: meta.dataFile || meta.file })
    continue
  }
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'))
  const questions = payload.questions || []
  const stat = { bank: meta.name, id: meta.id, count: questions.length, declared: meta.questionCount ?? null, types: {}, bad: 0 }
  const push = (q, kind, detail) => {
    stat.bad++
    problems.push({ bank: meta.name, id: meta.id, qid: q?.id, kind, detail })
  }

  for (const q of questions) {
    stat.types[TYPE_LABEL[q.type] || q.type] = (stat.types[TYPE_LABEL[q.type] || q.type] || 0) + 1
    if (!String(q.stem || '').trim()) push(q, 'empty-stem', '')

    const opts = q.options || []
    const isChoice = q.type === 'single' || q.type === 'multiple' || q.type === 'judge'

    if (q.type === 'judge') {
      // 判断题约定：选项 key 固定 true/false，答案必须且只能取其一
      const keys = q.answer?.optionKeys || []
      const keyOk = keys.length === 1 && ['true', 'false'].includes(keys[0])
      if (opts.length !== 2) push(q, 'judge-options', `${opts.length} 个选项`)
      if (!keyOk) push(q, 'judge-answer', keys.join(',') || '空')
    } else if (q.type === 'single') {
      if (opts.length < 2) push(q, 'single-options', `${opts.length} 个选项`)
      if ((q.answer?.optionKeys || []).length !== 1) push(q, 'single-answer', JSON.stringify(q.answer?.optionKeys))
    } else if (q.type === 'multiple') {
      const keys = q.answer?.optionKeys || []
      if (opts.length < 2) push(q, 'multiple-options', `${opts.length} 个选项`)
      if (keys.length < 2) push(q, 'multiple-answer', `${keys.length} 个答案`)
      if (new Set(keys).size !== keys.length) push(q, 'multiple-duplicate', keys.join(','))
    } else if (q.type === 'blank' || q.type === 'short') {
      if (!(q.answer?.texts || []).length && q.type === 'blank') push(q, 'blank-answer', '')
    }

    if (isChoice) {
      const allowed = q.type === 'judge' ? /^(true|false)$/ : /^[a-h]$/
      for (const o of opts) {
        if (!allowed.test(String(o.key || ''))) push(q, 'bad-option-key', String(o.key))
        if (!String(o.content || '').trim()) push(q, 'empty-option', o.key)
      }
      const keySet = new Set(opts.map((o) => o.key))
      for (const k of q.answer?.optionKeys || []) {
        if (!keySet.has(k)) push(q, 'answer-not-in-options', k)
      }
    }
  }
  if (stat.declared != null && stat.declared !== stat.count) {
    push(null, 'count-mismatch', `声明 ${stat.declared} / 实际 ${stat.count}`)
  }
  rows.push(stat)
}

const total = rows.reduce((s, r) => s + r.count, 0)
const totalBad = rows.reduce((s, r) => s + r.bad, 0)
const summary = {
  generatedAt: new Date().toISOString().slice(0, 10),
  banks: rows.length,
  questions: total,
  problems: totalBad,
  rows,
  details: problems.slice(0, 200),
}

if (asJson) {
  console.log(JSON.stringify(summary, null, 2))
} else {
  const md = []
  md.push('# 题库体检报告')
  md.push('')
  md.push(`生成日期：${summary.generatedAt}　题库数：${summary.banks}　题目总数：${summary.questions}　问题：${summary.problems}`)
  md.push('')
  md.push('| 题库 | 题量 | 声明 | 单选 | 多选 | 判断 | 填空 | 简答 | 问题数 |')
  md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
  for (const r of rows) {
    md.push(
      `| ${r.bank} | ${r.count} | ${r.declared ?? '-'} | ${r.types['单选'] || 0} | ${r.types['多选'] || 0} | ${r.types['判断'] || 0} | ${r.types['填空'] || 0} | ${r.types['简答'] || 0} | ${r.bad} |`,
    )
  }
  if (problems.length) {
    const kinds = {}
    for (const p of problems) kinds[p.kind] = (kinds[p.kind] || 0) + 1
    md.push('')
    md.push('## 按类型汇总')
    md.push('')
    for (const [k, v] of Object.entries(kinds).sort((a, b) => b[1] - a[1])) md.push(`- ${k}: ${v}`)
    md.push('')
    md.push('## 问题明细（最多 200 条）')
    md.push('')
    for (const p of summary.details) {
      md.push(`- [${p.bank}] ${p.kind} ${p.qid ? `#${p.qid}` : ''} ${p.detail}`)
    }
  }
  const text = md.join('\n')
  console.log(text)
  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true })
    fs.writeFileSync(outFile, text + '\n', 'utf8')
    console.log(`\n报告已写入 ${path.relative(root, outFile)}`)
  }
}
process.exitCode = totalBad ? 1 : 0
