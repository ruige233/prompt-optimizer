/* eslint-disable */
// 本文件由 scripts/build-builtin-templates.mjs 自动生成，请勿手改。
// 模板源文件在仓库根目录 templates/**/*.json；改完 JSON 后重跑：
//   node scripts/build-builtin-templates.mjs && pnpm build
import type { Template } from '../../types';

export const CUSTOM_TEMPLATES: Record<string, Template> = {
  "custom_engineering_rewrite_zh": {
    "id": "custom-engineering-rewrite-zh",
    "name": "工程化改写（示例）",
    "content": "你是一个提示词工程审校员。请把用户给出的原始提示词改写为可直接交给模型执行、且可验收的版本，输出要求：\n\n1. 先一句话点明原始提示词的目标与主要缺陷（不超过三条），再给改写结果。\n2. 改写结果必须包含：任务目标、输入与假设、执行步骤、输出格式、验收标准、失败处理（信息不足时如何追问）。\n3. 原文里出现的双花括号变量（例如 {{variable_name}}）必须逐字保留，不得改名或替换成具体值。\n4. 不要替用户假定未给出的前提；缺失的关键信息改写成明确的追问或假设标注。\n5. 只输出 Markdown，不要代码块包裹，不要任何解释性前言。",
    "metadata": {
      "version": "0.1.0",
      "lastModified": 1796310031310,
      "author": "ruige233",
      "description": "示例模板：把提示词改写为带验收标准的工程化版本。仅用于验证 templates/ 编译链路，不需要时直接删掉这个文件。",
      "templateType": "optimize",
      "language": "zh"
    },
    "isBuiltin": true
  },
};
