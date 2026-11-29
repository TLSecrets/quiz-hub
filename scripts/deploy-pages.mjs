#!/usr/bin/env node
/**
 * 把 dist/ 发布到 GitHub Pages（gh-pages 分支）。
 *
 * 用法：
 *   npm run build            # 或 npm run deploy（会先 build）
 *   GH_TOKEN=ghp_xxx npm run deploy
 *
 * 说明：
 * - 只推送构建产物，主分支历史保持干净；
 * - 产物是纯静态文件，index.html 用相对路径 + hash 路由，可直接放在项目子路径下；
 * - 若网络需要代理，请先设置 http_proxy / https_proxy 环境变量。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const REPO = process.env.GH_REPO || 'TLSecrets/quiz-hub'
const BRANCH = process.env.GH_PAGES_BRANCH || 'gh-pages'
const TOKEN = process.env.GH_TOKEN || ''

const distDir = path.resolve('dist')
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('未找到 dist/index.html，请先执行 npm run build')
  process.exit(1)
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-hub-pages-'))
fs.cpSync(distDir, work, { recursive: true })
fs.writeFileSync(path.join(work, '.nojekyll'), '')

const remote = TOKEN
  ? `https://x-access-token:${TOKEN}@github.com/${REPO}.git`
  : `https://github.com/${REPO}.git`

const git = (args) =>
  execFileSync('git', [
    '-c', 'user.name=quiz-hub',
    '-c', 'user.email=quiz-hub@users.noreply.github.com',
    ...args,
  ], {
    cwd: work,
    stdio: 'inherit',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'quiz-hub',
      GIT_AUTHOR_EMAIL: 'quiz-hub@users.noreply.github.com',
      GIT_COMMITTER_NAME: 'quiz-hub',
      GIT_COMMITTER_EMAIL: 'quiz-hub@users.noreply.github.com',
    },
  })

git(['init', '-q', '-b', BRANCH])
git(['add', '-A'])
git(['commit', '-q', '-m', `deploy: ${new Date().toISOString()}`])
git(['push', '-q', '-f', remote, `${BRANCH}:${BRANCH}`])

fs.rmSync(work, { recursive: true, force: true })
console.log(`已发布到 https://${REPO.split('/')[0].toLowerCase()}.github.io/${REPO.split('/')[1]}/`)
