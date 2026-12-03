#!/usr/bin/env node
/**
 * 把 templates/ 下的 JSON 模板编译成「内置模板」源码。
 *
 *   node scripts/build-builtin-templates.mjs
 *
 * 输入：templates/**\/*.json（一个文件可以是一个模板对象，也可以是模板数组）
 * 输出：packages/core/src/services/template/default-templates/generated/custom-templates.ts
 *
 * 设计意图：模板的「真身」是 templates/ 里的 JSON（可读、可 diff、进 git），
 * 生成的 .ts 只是编译产物；以后新增模板只需丢 JSON + 重跑本脚本 + 重新 build，
 * 不必再改任何源码。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const SRC_DIR = path.join(ROOT, 'templates')
const OUT_DIR = path.join(
  ROOT,
  'packages/core/src/services/template/default-templates/generated',
)
const OUT_FILE = path.join(OUT_DIR, 'custom-templates.ts')

/** metadata.templateType 的合法值，与 packages/core/src/services/template/types.ts 保持一致 */
const TEMPLATE_TYPES = new Set([
  'optimize',
  'userOptimize',
  'text2imageOptimize',
  'image2imageOptimize',
  'multiimageOptimize',
  'videoOptimize',
  'videoIterate',
  'imageIterate',
  'iterate',
  'conversationMessageOptimize',
  'contextUserOptimize',
  'contextIterate',
  'contextSystemOptimize',
  'evaluation',
  'variable-extraction',
  'variable-value-generation',
  'image-prompt-composition',
  'video-prompt-composition',
  'image-prompt-migration',
])

const errors = []

function fail(where, message) {
  errors.push(`${where}: ${message}`)
}

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) out.push(full)
  }
  return out.sort()
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0
}

/** 校验并规范化一个模板对象 */
function normalize(raw, file, index) {
  const where = `${path.relative(ROOT, file)}${index === undefined ? '' : `[${index}]`}`

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    fail(where, '不是模板对象')
    return null
  }
  if (!isNonEmptyString(raw.id)) fail(where, '缺少 id')
  if (!isNonEmptyString(raw.name)) fail(where, '缺少 name')

  const content = raw.content
  const contentOk =
    isNonEmptyString(content) ||
    (Array.isArray(content) &&
      content.length > 0 &&
      content.every(
        (m) => m && typeof m === 'object' && isNonEmptyString(m.role) && isNonEmptyString(m.content),
      ))
  if (!contentOk) fail(where, 'content 必须是非空字符串，或 [{role, content}] 非空数组')

  const meta = raw.metadata
  if (!meta || typeof meta !== 'object') {
    fail(where, '缺少 metadata')
    return null
  }
  if (!TEMPLATE_TYPES.has(meta.templateType)) {
    fail(where, `metadata.templateType 非法：${JSON.stringify(meta.templateType)}`)
  }
  if (meta.language !== 'zh' && meta.language !== 'en') {
    fail(where, `metadata.language 必须是 'zh' 或 'en'（当前 ${JSON.stringify(meta.language)}）`)
  }

  let lastModified = meta.lastModified
  if (lastModified === undefined) {
    lastModified = Math.round(fs.statSync(file).mtimeMs)
  } else if (typeof lastModified !== 'number' || !Number.isFinite(lastModified)) {
    fail(where, 'metadata.lastModified 必须是毫秒时间戳数字')
    lastModified = Math.round(fs.statSync(file).mtimeMs)
  }

  if (errors.length && !isNonEmptyString(raw.id)) return null

  return {
    id: raw.id,
    name: raw.name,
    content: raw.content,
    metadata: {
      version: isNonEmptyString(meta.version) ? meta.version : '1.0.0',
      lastModified,
      ...(isNonEmptyString(meta.author) ? { author: meta.author } : {}),
      ...(isNonEmptyString(meta.description) ? { description: meta.description } : {}),
      templateType: meta.templateType,
      language: meta.language,
    },
    isBuiltin: true,
  }
}

function collect() {
  if (!fs.existsSync(SRC_DIR)) {
    console.error(`找不到模板目录：${SRC_DIR}`)
    process.exit(1)
  }

  const files = walk(SRC_DIR)
  const templates = []

  for (const file of files) {
    let parsed
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (e) {
      fail(path.relative(ROOT, file), `JSON 解析失败：${e.message}`)
      continue
    }
    const list = Array.isArray(parsed) ? parsed : [parsed]
    list.forEach((item, i) => {
      const t = normalize(item, file, Array.isArray(parsed) ? i : undefined)
      if (t) templates.push({ template: t, file })
    })
  }

  // id 唯一（自身去重）
  const seen = new Map()
  for (const { template, file } of templates) {
    const prev = seen.get(template.id)
    if (prev) {
      fail(
        path.relative(ROOT, file),
        `id 重复：${template.id}（已出现在 ${path.relative(ROOT, prev)}）`,
      )
    } else {
      seen.set(template.id, file)
    }
  }

  // 与上游内置模板的 id 冲突检查
  const builtinDir = path.join(ROOT, 'packages/core/src/services/template/default-templates')
  const builtinIds = new Set()
  for (const file of walkTs(builtinDir)) {
    const text = fs.readFileSync(file, 'utf8')
    for (const m of text.matchAll(/\bid:\s*'([^']+)'/g)) builtinIds.add(m[1])
    for (const m of text.matchAll(/\bid:\s*"([^"]+)"/g)) builtinIds.add(m[1])
  }
  for (const { template, file } of templates) {
    if (builtinIds.has(template.id)) {
      fail(
        path.relative(ROOT, file),
        `id 与上游内置模板冲突：${template.id}，换一个 id`,
      )
    }
  }

  return templates
}

function walkTs(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'generated') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkTs(full))
    else if (entry.isFile() && full.endsWith('.ts')) out.push(full)
  }
  return out
}

const collected = collect()

if (errors.length) {
  console.error(`模板校验失败（${errors.length} 处）：`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}

/** 对象键名：id 里非字母数字换成 _（只用于 ALL_TEMPLATES 的键，不影响模板自身 id） */
function keyOf(id) {
  const k = id.replace(/[^A-Za-z0-9]+/g, '_')
  return /^[0-9]/.test(k) ? `t_${k}` : k
}

const body = collected
  .map(({ template }) => `  ${JSON.stringify(keyOf(template.id))}: ${JSON.stringify(template, null, 2).replace(/\n/g, '\n  ')},`)
  .join('\n')

const generated = `/* eslint-disable */
// 本文件由 scripts/build-builtin-templates.mjs 自动生成，请勿手改。
// 模板源文件在仓库根目录 templates/**/*.json；改完 JSON 后重跑：
//   node scripts/build-builtin-templates.mjs && pnpm build
import type { Template } from '../../types';

export const CUSTOM_TEMPLATES: Record<string, Template> = {
${body}
};
`

fs.mkdirSync(OUT_DIR, { recursive: true })
fs.writeFileSync(OUT_FILE, generated, 'utf8')

const summary = collected
  .map(({ template }) => `  ${template.id}  [${template.metadata.templateType}/${template.metadata.language}]  ${template.name}`)
  .join('\n')

console.log(`已生成 ${path.relative(ROOT, OUT_FILE)}`)
console.log(`共 ${collected.length} 个自定义内置模板：`)
console.log(summary || '  （空）')
