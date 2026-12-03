# 自建提示词模板（内置模板源）

这个目录是本机自建提示词模板的**唯一源文件位置**。放这里的 JSON 会被编译成 App 的「内置模板」，出现在模板下拉里，
和上游自带的模板一样用；数据在仓库里、跟 git 走，不依赖浏览器存储。

## 一条命令的日常流程

```bash
cd /Users/hgr/Documents/deepseek-harness/Repositories/prompt-optimizer
node scripts/build-builtin-templates.mjs   # templates/**.json → generated/custom-templates.ts
pnpm build                                 # 重新构建 core/ui/web（+extension）
# 然后刷新 http://127.0.0.1:8080 页面（Ctrl/Cmd+Shift+R，PWA 有缓存）
```

运行态是 `pnpm -F @prompt-optimizer/web preview` 起的静态服务，构建完刷新页面即可，不用重启服务。

## 新增一个模板

在任意子目录建一个 `.json`（一个文件一个模板，也可以一个文件放数组）：

```json
{
  "id": "custom-my-template-zh",
  "name": "我的模板",
  "content": "你是……（提示词正文；双花括号变量 {{var}} 会被运行时识别为变量）",
  "metadata": {
    "version": "0.1.0",
    "author": "ruige233",
    "description": "一句话说明这个模板干什么",
    "templateType": "optimize",
    "language": "zh"
  }
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 全局唯一。**不要复用上游内置模板的 id**（脚本会检查并报错）。建议加 `custom-` 前缀 |
| `name` | 是 | 下拉里显示的名字 |
| `content` | 是 | 提示词正文。字符串，或 `[{role, content}, …]` 消息数组（`role` ∈ system/user/assistant/tool） |
| `metadata.templateType` | 是 | 决定出现在哪个模式的下拉里，见下表 |
| `metadata.language` | 是 | `zh` 或 `en`（内置模板**必须**有，缺了构建期会抛 `TemplateValidationError`） |
| `metadata.version` | 否 | 默认 `1.0.0` |
| `metadata.lastModified` | 否 | 毫秒时间戳，默认取该 JSON 文件的 mtime |
| `metadata.author` / `description` | 否 | 展示用 |

`isBuiltin: true` 由生成脚本自动补，不用手写。

### templateType 可选值

`optimize`（通用优化）、`userOptimize`（用户提示词优化）、`iterate`（迭代优化）、`contextSystemOptimize` /
`contextUserOptimize` / `contextIterate`（上下文模式）、`conversationMessageOptimize`（多轮消息优化）、
`text2imageOptimize` / `image2imageOptimize` / `multiimageOptimize` / `imageIterate`（图像）、
`videoOptimize` / `videoIterate`（视频）、`evaluation`（评估）、`image-prompt-composition` /
`video-prompt-composition` / `image-prompt-migration`（内部用）、`variable-extraction` / `variable-value-generation`。

## 中英双版

内置模板按 `metadata.language` 分两套：`zh` 只在中文界面出现，`en` 只在英文界面出现。要双语就写两个文件、
两个 id（惯例是 `xxx-zh.json` / `xxx-en.json`，id 分别为 `custom-xxx-zh`、`custom-xxx-en`）。

## 删除

删掉对应 JSON，重跑生成脚本 + `pnpm build` 即可。

## 生成物

- `packages/core/src/services/template/default-templates/generated/custom-templates.ts` —— 自动生成，**勿手改**
- 注册点在 `packages/core/src/services/template/default-templates/index.ts`：`ALL_TEMPLATES` 里展开 `...CUSTOM_TEMPLATES`，
  这是一次性改动，之后新增模板不用再动源码

## 和「用户模板」的区别

- 这里 = 内置模板：编译进构建产物，跟着仓库版本走，换机器/换浏览器都在
- 用户模板 = 浏览器 IndexedDB（`PromptOptimizerDB` → `storage` → `user-templates`），在 UI 里建/导入的那些，
  清站点数据就没了。批量、要备份的模板都放这个目录，别放浏览器。

## 当前内容

- `optimize/custom-engineering-rewrite-zh.json` —— 示例模板（工程化改写），用来验证链路；不需要时直接删
