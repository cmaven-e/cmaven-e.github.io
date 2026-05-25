/**
 * setup-giscus.mjs: giscus.app에서 복사한 <script> 스니펫으로 Giscus.vue의 GISCUS_CONFIG 자동 갱신
 * 상세: stdin으로 받은 스니펫의 data-* 속성을 파싱해 docs/.vitepress/theme/components/Giscus.vue 내 GISCUS_CONFIG 객체를 치환
 * 사용: npm run setup:giscus  → 스크립트 태그를 통째로 붙여넣고 Ctrl+D
 * 생성일: 2026-05-25 | 수정일: 2026-05-25
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const giscusVuePath = path.resolve(
  __dirname,
  '..',
  'docs',
  '.vitepress',
  'theme',
  'components',
  'Giscus.vue'
)

// giscus.app 스니펫의 data-* 속성 → GISCUS_CONFIG 키 매핑
const DATA_ATTR_TO_KEY = {
  'data-repo': 'repo',
  'data-repo-id': 'repoId',
  'data-category': 'category',
  'data-category-id': 'categoryId',
  'data-mapping': 'mapping',
  'data-reactions-enabled': 'reactionsEnabled',
  'data-emit-metadata': 'emitMetadata',
  'data-input-position': 'inputPosition',
  'data-lang': 'lang',
}

// 스니펫에 누락돼도 안전한 기본값 (giscus.app의 일반적 디폴트)
const DEFAULTS = {
  category: 'Announcements',
  mapping: 'pathname',
  reactionsEnabled: '1',
  emitMetadata: '0',
  inputPosition: 'bottom',
  lang: 'ko',
}

function readStdin() {
  if (process.stdin.isTTY) {
    process.stderr.write(
      'giscus.app에서 복사한 <script ...></script> 전체를 붙여넣고 Ctrl+D를 누르세요.\n'
    )
  }
  return new Promise((resolve, reject) => {
    let data = ''
    process.stdin.setEncoding('utf-8')
    process.stdin.on('data', (chunk) => {
      data += chunk
    })
    process.stdin.on('end', () => resolve(data))
    process.stdin.on('error', reject)
  })
}

function parseSnippet(input) {
  const parsed = { ...DEFAULTS }
  for (const [attr, key] of Object.entries(DATA_ATTR_TO_KEY)) {
    const re = new RegExp(`${attr}\\s*=\\s*"([^"]*)"`, 'i')
    const m = input.match(re)
    if (m) parsed[key] = m[1]
  }
  return parsed
}

function validate(config) {
  const missing = []
  if (!config.repo || /^YOUR_/i.test(config.repo)) missing.push('data-repo')
  if (!config.repoId || /^YOUR_/i.test(config.repoId)) missing.push('data-repo-id')
  if (!config.categoryId || /^YOUR_/i.test(config.categoryId)) missing.push('data-category-id')
  return missing
}

function buildConfigBlock(config) {
  return `const GISCUS_CONFIG = {
  repo: '${config.repo}',
  repoId: '${config.repoId}',
  category: '${config.category}',
  categoryId: '${config.categoryId}',
  mapping: '${config.mapping}',
  reactionsEnabled: '${config.reactionsEnabled}',
  emitMetadata: '${config.emitMetadata}',
  inputPosition: '${config.inputPosition}',
  lang: '${config.lang}',
}`
}

async function main() {
  const input = (await readStdin()).trim()
  if (!input) {
    console.error('[setup-giscus] 입력이 비어 있습니다.')
    process.exit(1)
  }

  const config = parseSnippet(input)
  const missing = validate(config)
  if (missing.length) {
    console.error('[setup-giscus] 필수 속성이 누락되었거나 placeholder입니다:', missing.join(', '))
    console.error('  → giscus.app에서 발급된 실제 스니펫인지 확인하세요.')
    process.exit(1)
  }

  let file
  try {
    file = await fs.readFile(giscusVuePath, 'utf-8')
  } catch (err) {
    console.error(`[setup-giscus] Giscus.vue를 찾을 수 없습니다: ${giscusVuePath}`)
    process.exit(1)
  }

  const blockRe = /const GISCUS_CONFIG = \{[\s\S]*?\n\}/
  if (!blockRe.test(file)) {
    console.error('[setup-giscus] Giscus.vue에서 GISCUS_CONFIG 블록을 찾지 못했습니다.')
    process.exit(1)
  }

  const next = file.replace(blockRe, buildConfigBlock(config))
  if (next === file) {
    console.log('[setup-giscus] 변경 사항 없음 (값이 동일).')
    return
  }

  await fs.writeFile(giscusVuePath, next, 'utf-8')

  console.log('[setup-giscus] Giscus.vue 갱신 완료:')
  console.log(`  repo:        ${config.repo}`)
  console.log(`  repoId:      ${config.repoId}`)
  console.log(`  category:    ${config.category}`)
  console.log(`  categoryId:  ${config.categoryId}`)
  console.log(`  mapping:     ${config.mapping}`)
  console.log(`  lang:        ${config.lang}`)
}

main().catch((err) => {
  console.error('[setup-giscus] 에러:', err.message)
  process.exit(1)
})
