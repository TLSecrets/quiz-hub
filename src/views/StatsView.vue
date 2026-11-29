<script setup lang="ts">
import { computed } from 'vue'
import PageHeader from '@/components/common/PageHeader.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { useBanksStore } from '@/stores/banks'
import { useHistoryStore } from '@/stores/history'
import { QUESTION_TYPE_LABELS, type QuestionType } from '@/types/question'

const banks = useBanksStore()
const history = useHistoryStore()

const days = computed(() => history.recentDays(14))
const maxTotal = computed(() => Math.max(1, ...days.value.map((d) => d.total)))

const CHART_W = 660
const CHART_H = 180
const PAD_L = 32
const PAD_B = 22

const plotW = CHART_W - PAD_L - 12
const plotH = CHART_H - PAD_B - 12

const accuracyPoints = computed(() => {
  const n = days.value.length
  const step = n > 1 ? plotW / (n - 1) : plotW
  return days.value
    .map((d, i) => {
      if (!d.total) return null
      const x = PAD_L + i * step
      const y = 12 + plotH * (1 - d.accuracy / 100)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .filter((p): p is string => p !== null)
    .join(' ')
})

const barWidth = computed(() => plotW / Math.max(days.value.length, 1))

const bankRows = computed(() =>
  history.byBank
    .map((row) => ({
      key: row.key,
      label: banks.getBank(row.key)?.name ?? row.key,
      total: row.total,
      correct: row.correct,
      accuracy: row.accuracy,
    }))
    .slice(0, 8),
)

const typeRows = computed(() =>
  history.byType.map((row) => ({
    key: row.key,
    label: QUESTION_TYPE_LABELS[row.key as QuestionType] ?? row.key,
    total: row.total,
    correct: row.correct,
    accuracy: row.accuracy,
  })),
)

const monthTitle = computed(() => {
  const d = new Date()
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`
})

async function clearHistory() {
  if (!confirm('将清空全部做题记录与统计（错题本不受影响）。确定？')) return
  await history.clearAll()
}
</script>

<template>
  <PageHeader title="成绩统计" subtitle="按天看趋势，按题库和题型看薄弱环节。数据来自每次判分，只存本机。">
    <div v-if="history.total" class="toolbar">
      <button type="button" class="btn btn--danger" @click="clearHistory">清空记录</button>
    </div>

    <EmptyState
      v-if="!history.total"
      title="还没有可统计的数据"
      description="做几道题之后，这里会出现正确率曲线、题库与题型维度对比。"
    >
      <RouterLink class="link" to="/practice">去练习</RouterLink>
    </EmptyState>

    <template v-else>
      <section class="cards">
        <article class="card">
          <p class="card__label">累计作答</p>
          <p class="card__value">{{ history.total }}</p>
          <p class="card__hint">题次</p>
        </article>
        <article class="card">
          <p class="card__label">总正确率</p>
          <p class="card__value">{{ history.accuracy }}%</p>
          <p class="card__hint">答对 {{ history.correctCount }} 题</p>
        </article>
        <article class="card">
          <p class="card__label">今日作答</p>
          <p class="card__value">{{ history.todayCount }}</p>
          <p class="card__hint">{{ monthTitle }}</p>
        </article>
        <article class="card">
          <p class="card__label">连续学习</p>
          <p class="card__value">{{ history.streak }}</p>
          <p class="card__hint">天</p>
        </article>
      </section>

      <section class="panel">
        <header class="panel__head">
          <h2 class="panel__title">近 14 天</h2>
          <p class="panel__legend"><span class="dot dot--bar" />作答量<span class="dot dot--line" />正确率</p>
        </header>
        <svg class="chart" :viewBox="`0 0 ${CHART_W} ${CHART_H}`" role="img" aria-label="近 14 天作答量与正确率">
          <line :x1="PAD_L" :y1="12 + plotH" :x2="CHART_W - 12" :y2="12 + plotH" class="axis" />
          <line :x1="PAD_L" :y1="12" :x2="PAD_L" :y2="12 + plotH" class="axis" />
          <text :x="PAD_L - 6" :y="16" class="axis-label" text-anchor="end">100%</text>
          <text :x="PAD_L - 6" :y="12 + plotH" class="axis-label" text-anchor="end">0%</text>
          <g v-for="(d, i) in days" :key="d.key">
            <rect
              :x="PAD_L + i * barWidth + barWidth * 0.22"
              :y="12 + plotH * (1 - d.total / maxTotal)"
              :width="barWidth * 0.56"
              :height="plotH * (d.total / maxTotal)"
              class="bar"
            />
            <text
              v-if="d.total"
              :x="PAD_L + i * barWidth + barWidth / 2"
              :y="12 + plotH * (1 - d.total / maxTotal) - 4"
              class="bar-label"
              text-anchor="middle"
            >{{ d.total }}</text>
          </g>
          <polyline v-if="accuracyPoints" :points="accuracyPoints" class="line" />
          <g v-for="(d, i) in days" :key="'x' + d.key">
            <text
              v-if="i % 2 === 0"
              :x="PAD_L + i * barWidth + barWidth / 2"
              :y="CHART_H - 6"
              class="axis-label"
              text-anchor="middle"
            >{{ d.label }}</text>
          </g>
        </svg>
      </section>

      <section class="panel">
        <header class="panel__head">
          <h2 class="panel__title">题库维度</h2>
          <p class="panel__hint">按作答量排序，正确率越低越值得回头练</p>
        </header>
        <ul class="bars">
          <li v-for="row in bankRows" :key="row.key" class="bars__row">
            <span class="bars__label">{{ row.label }}</span>
            <span class="bars__track">
              <span class="bars__fill" :style="{ width: row.accuracy + '%' }" />
            </span>
            <span class="bars__value">{{ row.accuracy }}%</span>
            <span class="bars__meta">{{ row.correct }}/{{ row.total }}</span>
          </li>
        </ul>
      </section>

      <section class="panel">
        <header class="panel__head">
          <h2 class="panel__title">题型维度</h2>
        </header>
        <ul class="bars">
          <li v-for="row in typeRows" :key="row.key" class="bars__row">
            <span class="bars__label">{{ row.label }}</span>
            <span class="bars__track">
              <span class="bars__fill" :style="{ width: row.accuracy + '%' }" />
            </span>
            <span class="bars__value">{{ row.accuracy }}%</span>
            <span class="bars__meta">{{ row.correct }}/{{ row.total }}</span>
          </li>
        </ul>
      </section>
    </template>
  </PageHeader>
</template>

<style scoped>
.toolbar {
  display: flex;
  gap: var(--space-3);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-3);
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
  font-size: 32px;
  font-weight: 700;
  line-height: 1.2;
}

.card__hint {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-muted);
}

.panel {
  margin-top: var(--space-5);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.panel__title {
  font-size: var(--font-size-md);
}

.panel__hint,
.panel__legend {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-left: var(--space-2);
}

.dot--bar {
  background: var(--color-accent);
  opacity: 0.35;
}

.dot--line {
  background: var(--color-accent);
}

.chart {
  width: 100%;
  height: auto;
  overflow: visible;
}

.axis {
  stroke: var(--color-border);
  stroke-width: 1;
}

.axis-label {
  fill: var(--color-text-muted);
  font-size: 10px;
}

.bar {
  fill: var(--color-accent);
  opacity: 0.35;
}

.bar-label {
  fill: var(--color-text-muted);
  font-size: 9px;
}

.line {
  fill: none;
  stroke: var(--color-accent);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.bars {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-2);
}

.bars__row {
  display: grid;
  grid-template-columns: minmax(90px, 1.4fr) minmax(80px, 3fr) 48px 56px;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
}

.bars__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bars__track {
  height: 8px;
  border-radius: 999px;
  background: var(--color-surface-muted);
  overflow: hidden;
}

.bars__fill {
  display: block;
  height: 100%;
  background: var(--color-accent);
  border-radius: 999px;
}

.bars__value {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.bars__meta {
  text-align: right;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
