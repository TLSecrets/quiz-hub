<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/common/PageHeader.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { useBanksStore } from '@/stores/banks'
import { useHistoryStore, type LoggedAnswer } from '@/stores/history'
import { useQuizStore } from '@/stores/quiz'
import { QUESTION_TYPE_LABELS, type Question } from '@/types/question'

const router = useRouter()
const banks = useBanksStore()
const history = useHistoryStore()
const quiz = useQuizStore()

const range = ref<'all' | '7' | '30'>('7')
const bankFilter = ref('')
const verdictFilter = ref<'' | 'correct' | 'wrong' | 'partial'>('')

const VERDICT_LABELS: Record<string, string> = {
  correct: '答对',
  wrong: '答错',
  partial: '半对',
}

function withinRange(ts: number): boolean {
  if (range.value === 'all') return true
  const days = Number(range.value)
  const from = Date.now() - days * 24 * 60 * 60 * 1000
  return ts >= from
}

const filtered = computed(() =>
  history.entries.filter((e) => {
    if (!withinRange(e.ts)) return false
    if (bankFilter.value && e.bankId !== bankFilter.value) return false
    if (verdictFilter.value && e.verdict !== verdictFilter.value) return false
    return true
  }),
)

interface Group {
  key: string
  label: string
  items: LoggedAnswer[]
  correct: number
}

const groups = computed<Group[]>(() => {
  const out: Group[] = []
  let cur: Group | null = null
  for (const e of filtered.value) {
    const d = new Date(e.ts)
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    if (!cur || cur.key !== key) {
      cur = { key, label: `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, items: [], correct: 0 }
      out.push(cur)
    }
    cur.items.push(e)
    if (e.verdict === 'correct') cur.correct += 1
  }
  const today = new Date()
  for (const g of out) {
    if (g.label.startsWith(`${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日`)) {
      g.label = '今天'
    }
  }
  return out
})

const accuracy = computed(() => {
  if (!filtered.value.length) return 0
  const ok = filtered.value.filter((e) => e.verdict === 'correct').length
  return Math.round((ok / filtered.value.length) * 100)
})

const bankOptions = computed(() =>
  history.byBank
    .map((row) => ({ id: row.key, name: banks.getBank(row.key)?.name ?? row.key }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
)

function questionOf(entry: LoggedAnswer): Question | undefined {
  return banks.getQuestions(entry.bankId).find((q) => q.id === entry.questionId)
}

function stemOf(entry: LoggedAnswer): string {
  const q = questionOf(entry)
  if (!q) return '（原题已不在题库中）'
  const plain = q.stem.replace(/[#*_`$]/g, '').replace(/\s+/g, ' ').trim()
  return plain.length > 60 ? `${plain.slice(0, 60)}…` : plain
}

function timeOf(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function reopen(entry: LoggedAnswer) {
  quiz.startCustom([entry.questionId], '单题回看')
  void router.push({ name: 'practice' })
}

function resetFilters() {
  range.value = '7'
  bankFilter.value = ''
  verdictFilter.value = ''
}
</script>

<template>
  <PageHeader title="做题记录" subtitle="每次判分都会留痕：按天回看，点一条即可重做这道题。">
    <div class="filters">
      <select v-model="range" class="filters__select">
        <option value="7">最近 7 天</option>
        <option value="30">最近 30 天</option>
        <option value="all">全部记录</option>
      </select>
      <select v-model="bankFilter" class="filters__select">
        <option value="">全部题库</option>
        <option v-for="b in bankOptions" :key="b.id" :value="b.id">{{ b.name }}</option>
      </select>
      <select v-model="verdictFilter" class="filters__select">
        <option value="">全部结果</option>
        <option value="correct">答对</option>
        <option value="wrong">答错</option>
        <option value="partial">半对</option>
      </select>
      <button v-if="bankFilter || verdictFilter || range !== '7'" type="button" class="btn" @click="resetFilters">重置</button>
    </div>

    <p v-if="filtered.length" class="summary">
      共 <strong>{{ filtered.length }}</strong> 条作答记录 · 正确率 <strong>{{ accuracy }}%</strong>
    </p>

    <EmptyState
      v-if="!filtered.length"
      title="还没有作答记录"
      description="完成几道练习或一次模拟考试后，这里会按天列出每一道题的结果。"
    >
      <RouterLink class="link" to="/practice">去练习</RouterLink>
    </EmptyState>

    <template v-else>
      <section v-for="group in groups" :key="group.key" class="group">
      <header class="group__head">
        <h2 class="group__title">{{ group.label }}</h2>
        <span class="group__meta">{{ group.items.length }} 题 · 对 {{ group.correct }}</span>
      </header>
      <ul class="list">
        <li v-for="entry in group.items" :key="entry.id" class="row">
          <span class="row__time">{{ timeOf(entry.ts) }}</span>
          <span class="row__verdict" :class="'row__verdict--' + entry.verdict">
            {{ VERDICT_LABELS[entry.verdict] ?? entry.verdict }}
          </span>
          <button type="button" class="row__main" @click="reopen(entry)">
            <span class="row__stem">{{ stemOf(entry) }}</span>
            <span class="row__meta">
              {{ QUESTION_TYPE_LABELS[entry.type] }} ·
              {{ banks.getBank(entry.bankId)?.name ?? entry.bankId }}
              <template v-if="entry.mode === 'exam'"> · 模拟考试</template>
            </span>
          </button>
        </li>
      </ul>
      </section>
    </template>
  </PageHeader>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.filters__select {
  min-height: var(--touch-min);
  padding: 0 var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: var(--font-size-sm);
}

.summary {
  margin-top: var(--space-3);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.group {
  margin-top: var(--space-6);
}

.group__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-2);
}

.group__title {
  font-size: var(--font-size-md);
}

.group__meta {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-2);
}

.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.row__time {
  font-variant-numeric: tabular-nums;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  min-width: 3.2em;
}

.row__verdict {
  flex: none;
  font-size: var(--font-size-sm);
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--color-border);
}

.row__verdict--correct {
  color: var(--color-success, #197b42);
  border-color: currentColor;
}

.row__verdict--wrong {
  color: var(--color-danger, #b42318);
  border-color: currentColor;
}

.row__verdict--partial {
  color: var(--color-warning, #a15c00);
  border-color: currentColor;
}

.row__main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
  text-align: left;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-md);
}

.row__main:hover {
  background: var(--color-surface-muted);
}

.row__stem {
  font-size: var(--font-size-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__meta {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-muted);
}
</style>
