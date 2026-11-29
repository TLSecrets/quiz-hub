<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/common/PageHeader.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { useBanksStore } from '@/stores/banks'
import { useQuizStore } from '@/stores/quiz'
import { useWrongsStore } from '@/stores/wrongs'
import type { Question } from '@/types/question'

const router = useRouter()
const banks = useBanksStore()
const wrongs = useWrongsStore()
const quiz = useQuizStore()

const DAY = 24 * 60 * 60 * 1000

/** 复习间隔（天）：按答错次数递增，答对后不再出现在错题本 */
const INTERVALS = [1, 2, 4, 7, 15, 30]

function intervalOf(wrongCount: number): number {
  const idx = Math.min(Math.max(wrongCount, 1), INTERVALS.length) - 1
  return INTERVALS[idx]
}

function startOfToday(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

interface PlanItem {
  questionId: string
  bankId: string
  wrongCount: number
  lastWrongAt: number
  dueAt: number
  interval: number
  overdue: boolean
  dueToday: boolean
  stem: string
  bankName: string
  missing: boolean
}

function questionOf(bankId: string, questionId: string): Question | undefined {
  return banks.getQuestions(bankId).find((q) => q.id === questionId)
}

function preview(q: Question | undefined): string {
  if (!q) return '（原题已不在题库中）'
  const plain = q.stem.replace(/[#*_`$]/g, '').replace(/\s+/g, ' ').trim()
  return plain.length > 70 ? `${plain.slice(0, 70)}…` : plain
}

const plan = computed<PlanItem[]>(() => {
  const t0 = startOfToday()
  const t1 = t0 + DAY - 1
  return wrongs.activeItems
    .map((rec) => {
      const interval = intervalOf(rec.wrongCount)
      const dueAt = rec.lastWrongAt + interval * DAY
      const q = questionOf(rec.bankId, rec.questionId)
      return {
        questionId: rec.questionId,
        bankId: rec.bankId,
        wrongCount: rec.wrongCount,
        lastWrongAt: rec.lastWrongAt,
        dueAt,
        interval,
        overdue: dueAt < t0,
        dueToday: dueAt >= t0 && dueAt <= t1,
        stem: preview(q),
        bankName: banks.getBank(rec.bankId)?.name ?? rec.bankId,
        missing: !q,
      }
    })
    .sort((a, b) => a.dueAt - b.dueAt)
})

const dueNow = computed(() => plan.value.filter((p) => p.overdue || p.dueToday))
const upcoming = computed(() => plan.value.filter((p) => !p.overdue && !p.dueToday && p.dueAt <= startOfToday() + 8 * DAY))
const later = computed(() => plan.value.filter((p) => p.dueAt > startOfToday() + 8 * DAY))
const overdueCount = computed(() => plan.value.filter((p) => p.overdue).length)

function fmtDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

function startIds(title: string, ids: string[]) {
  if (!ids.length) return
  quiz.startCustom(ids, title)
  void router.push({ name: 'practice' })
}

function practiceDueNow() {
  startIds('今日重练', dueNow.value.map((p) => p.questionId))
}

function practiceAll() {
  startIds('错题重练', plan.value.filter((p) => !p.missing).map((p) => p.questionId))
}

function practiceOne(item: PlanItem) {
  startIds('单题重练', [item.questionId])
}
</script>

<template>
  <PageHeader title="重练计划" subtitle="按答错次数排间隔（1/2/4/7/15/30 天）：到期就该重做，做对即移出错题本。">
    <p class="rule">
      规则：第 1 次答错 → 次日重练；第 2 次 → 隔 2 天；第 3 次 → 4 天；之后 7 / 15 / 30 天。
      重练时答对，这道题会自动离开错题本与计划。
    </p>

    <EmptyState
      v-if="!plan.length"
      title="计划是空的"
      description="练习或考试里答错、半对的题会进入错题本，并自动排进这里的复习计划。"
    >
      <RouterLink class="link" to="/practice">去练习</RouterLink>
    </EmptyState>

    <template v-else>
      <section class="cards">
        <article class="card">
          <p class="card__label">今日到期</p>
          <p class="card__value">{{ dueNow.length }}</p>
          <p class="card__hint">含逾期 {{ overdueCount }} 题</p>
        </article>
        <article class="card">
          <p class="card__label">未来 7 天</p>
          <p class="card__value">{{ upcoming.length }}</p>
          <p class="card__hint">即将到期</p>
        </article>
        <article class="card">
          <p class="card__label">计划总量</p>
          <p class="card__value">{{ plan.length }}</p>
          <p class="card__hint">错题本在册</p>
        </article>
      </section>

      <div class="actions">
        <button type="button" class="btn btn--primary" :disabled="!dueNow.length" @click="practiceDueNow">
          开始今日重练（{{ dueNow.length }}）
        </button>
        <button type="button" class="btn" @click="practiceAll">全部错题重练</button>
      </div>

      <section v-if="dueNow.length" class="group">
        <h2 class="group__title">今天该练</h2>
        <ul class="list">
          <li v-for="item in dueNow" :key="item.questionId" class="row">
            <span class="row__badge" :class="item.overdue ? 'row__badge--overdue' : ''">
              {{ item.overdue ? '逾期' : '今天' }}
            </span>
            <button type="button" class="row__main" @click="practiceOne(item)">
              <span class="row__stem">{{ item.stem }}</span>
              <span class="row__meta">
                {{ item.bankName }} · 答错 {{ item.wrongCount }} 次 · 间隔 {{ item.interval }} 天 · 上次 {{ fmtDate(item.lastWrongAt) }}
              </span>
            </button>
          </li>
        </ul>
      </section>

      <section v-if="upcoming.length" class="group">
        <h2 class="group__title">未来 7 天</h2>
        <ul class="list">
          <li v-for="item in upcoming" :key="item.questionId" class="row">
            <span class="row__badge">{{ fmtDate(item.dueAt) }}</span>
            <button type="button" class="row__main" @click="practiceOne(item)">
              <span class="row__stem">{{ item.stem }}</span>
              <span class="row__meta">
                {{ item.bankName }} · 答错 {{ item.wrongCount }} 次 · 间隔 {{ item.interval }} 天
              </span>
            </button>
          </li>
        </ul>
      </section>

      <section v-if="later.length" class="group">
        <h2 class="group__title">更晚</h2>
        <ul class="list">
          <li v-for="item in later" :key="item.questionId" class="row">
            <span class="row__badge">{{ fmtDate(item.dueAt) }}</span>
            <button type="button" class="row__main" @click="practiceOne(item)">
              <span class="row__stem">{{ item.stem }}</span>
              <span class="row__meta">
                {{ item.bankName }} · 答错 {{ item.wrongCount }} 次 · 间隔 {{ item.interval }} 天
              </span>
            </button>
          </li>
        </ul>
      </section>
    </template>
  </PageHeader>
</template>

<style scoped>
.rule {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  max-width: 62ch;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-3);
  margin-top: var(--space-4);
}

.card {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.card__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.card__value {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.2;
}

.card__hint {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-muted);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-4);
}

.group {
  margin-top: var(--space-5);
}

.group__title {
  font-size: var(--font-size-md);
  margin-bottom: var(--space-2);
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

.row__badge {
  flex: none;
  font-size: var(--font-size-xs, 12px);
  padding: 2px var(--space-2);
  border-radius: 999px;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  min-width: 3.4em;
  text-align: center;
}

.row__badge--overdue {
  color: var(--color-danger, #b42318);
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
