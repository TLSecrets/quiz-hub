import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { db } from '@/db'
import type { AnswerLogEntry } from '@/types/question'

export interface LoggedAnswer extends AnswerLogEntry {
  id: number
}

export interface DayStat {
  key: string
  label: string
  total: number
  correct: number
  accuracy: number
}

export interface TimelineGroup {
  key: string
  label: string
  total: number
  correct: number
  items: LoggedAnswer[]
}

export interface AggregateRow {
  key: string
  label: string
  total: number
  correct: number
  accuracy: number
}

const MAX_CACHE = 4000

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function dayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function dayLabel(key: string): string {
  const today = dayKey(Date.now())
  if (key === today) return '今天'
  const y = new Date()
  y.setDate(y.getDate() - 1)
  if (key === dayKey(y.getTime())) return '昨天'
  const [, m, d] = key.split('-')
  return `${Number(m)} 月 ${Number(d)} 日`
}

function accuracyOf(correct: number, total: number): number {
  return total ? Math.round((correct / total) * 1000) / 10 : 0
}

export const useHistoryStore = defineStore('history', () => {
  const entries = ref<LoggedAnswer[]>([])
  const ready = ref(false)

  async function refresh() {
    const rows = (await db.answerLog.orderBy('ts').reverse().limit(MAX_CACHE).toArray()) as LoggedAnswer[]
    entries.value = rows
    ready.value = true
  }

  /** 写一条作答流水；判分为 ungraded（简答待自评）时不写 */
  async function record(entry: Omit<AnswerLogEntry, 'id' | 'ts'> & { ts?: number }) {
    if (entry.verdict === 'ungraded') return
    const ts = entry.ts ?? Date.now()
    const id = (await db.answerLog.add({ ...entry, ts })) as number
    const logged: LoggedAnswer = { ...entry, ts, id }
    entries.value = [logged, ...entries.value].slice(0, MAX_CACHE)
  }

  async function clearAll() {
    await db.answerLog.clear()
    entries.value = []
  }

  const total = computed(() => entries.value.length)
  const correctCount = computed(() => entries.value.filter((e) => e.verdict === 'correct').length)
  const accuracy = computed(() => accuracyOf(correctCount.value, total.value))
  const todayCount = computed(() => entries.value.filter((e) => dayKey(e.ts) === dayKey(Date.now())).length)

  const activeDays = computed(() => {
    const set = new Set(entries.value.map((e) => dayKey(e.ts)))
    return set
  })

  /** 连续学习天数：从今天（或昨天，若今天还没做题）向前数 */
  const streak = computed(() => {
    const set = activeDays.value
    const cursor = new Date()
    if (!set.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1)
    let days = 0
    while (set.has(dayKey(cursor.getTime()))) {
      days += 1
      cursor.setDate(cursor.getDate() - 1)
    }
    return days
  })

  function recentDays(count: number): DayStat[] {
    const buckets = new Map<string, { total: number; correct: number }>()
    for (const e of entries.value) {
      const k = dayKey(e.ts)
      const cur = buckets.get(k) ?? { total: 0, correct: 0 }
      cur.total += 1
      if (e.verdict === 'correct') cur.correct += 1
      buckets.set(k, cur)
    }
    const out: DayStat[] = []
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i)
      const k = dayKey(d.getTime())
      const cur = buckets.get(k) ?? { total: 0, correct: 0 }
      out.push({
        key: k,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        total: cur.total,
        correct: cur.correct,
        accuracy: accuracyOf(cur.correct, cur.total),
      })
    }
    return out
  }

  function aggregate(by: 'bankId' | 'type', labels?: (key: string) => string): AggregateRow[] {
    const map = new Map<string, { total: number; correct: number }>()
    for (const e of entries.value) {
      const k = String(e[by] ?? 'unknown')
      const cur = map.get(k) ?? { total: 0, correct: 0 }
      cur.total += 1
      if (e.verdict === 'correct') cur.correct += 1
      map.set(k, cur)
    }
    return [...map.entries()]
      .map(([key, v]) => ({
        key,
        label: labels ? labels(key) : key,
        total: v.total,
        correct: v.correct,
        accuracy: accuracyOf(v.correct, v.total),
      }))
      .sort((a, b) => b.total - a.total)
  }

  const byBank = computed(() => aggregate('bankId'))
  const byType = computed(() => aggregate('type'))

  const timeline = computed<TimelineGroup[]>(() => {
    const groups: TimelineGroup[] = []
    let cur: TimelineGroup | null = null
    for (const e of entries.value) {
      const k = dayKey(e.ts)
      if (!cur || cur.key !== k) {
        cur = { key: k, label: dayLabel(k), total: 0, correct: 0, items: [] }
        groups.push(cur)
      }
      cur.items.push(e)
      cur.total += 1
      if (e.verdict === 'correct') cur.correct += 1
    }
    return groups
  })

  return {
    entries,
    ready,
    total,
    correctCount,
    accuracy,
    todayCount,
    streak,
    byBank,
    byType,
    timeline,
    recentDays,
    refresh,
    record,
    clearAll,
  }
})

