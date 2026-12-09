# prompts/ —— 自用的「可直接使用」提示词收藏

这里放**拿来就能粘贴的任务型提示词**（别人验证过的、对我工作流有用的），它们是「成品」，
不是要拿去优化别人输入的元模板。

| 目录 | 放什么 | 谁来读 | 语义 |
|---|---|---|---|
| `prompts/` | 现成可用的提示词（收藏） | 人读 / 导入 App 收藏库 | 「我要用它」 |
| `templates/` | 优化器内置模板（元提示词） | `pnpm build` 编进 core | 「用它去优化用户输入」 |

两者都进 git，但**不要混写**：`templates/optimize/*.json` 会被 `scripts/build-builtin-templates.mjs`
编进 `packages/core` 的内置模板表；`prompts/favorites/*.json` 只在需要时手动导入 App 的收藏库，
构建完全不碰它。

## 目录

```
prompts/
├── README.md
└── favorites/
    └── 土豆姐编码提示词.json      # 8 条，来源：公众号「赛博进化手记2077」整理 @poteto 的高赞提示词
```

## 怎么用（导入 App 的收藏）

`prompts/favorites/*.json` 就是 prompt-optimizer 的收藏导出格式，可以直接导进 App：

1. 打开 http://127.0.0.1:8080
2. 进「收藏」页 → 导入
3. 选 `.json` 文件（面板对非 zip/png/html 的文件会直接按收藏 JSON 解析，
   见 `packages/ui/src/components/FavoriteImportPanel.vue` 的 `importFavorites(payload)` 分支），
   或者把文本粘到底部的 JSON 输入框里导入
4. 合并策略默认 `skip`：同名内容不会重复导入，改动后再导一次即可（想覆盖就选 `overwrite`）

导入后可用的筛选维度：分类「土豆姐提示词」、标签（`土豆姐` / `编码智能体` / `上下文工程` / `AGENTS.md` 等）。

## 格式（收藏导出，version 1.0）

```json
{
  "version": "1.0",
  "exportDate": "2026-12-09T12:00:00.000Z",
  "favorites": [
    {
      "id": "fav-poteto-01",
      "title": "标题",
      "content": "可直接粘贴的提示词正文",
      "description": "说明、出处、注意事项",
      "createdAt": 1796817600000,
      "updatedAt": 1796817600000,
      "tags": ["土豆姐", "提示词"],
      "useCount": 0,
      "functionMode": "basic",
      "optimizationMode": "user"
    }
  ],
  "categories": [{ "id": "cat-poteto", "name": "土豆姐提示词", "createdAt": 1796817600000, "sortOrder": 0 }],
  "tags": ["土豆姐", "提示词"]
}
```

字段约束（`packages/core/src/services/favorite/types.ts` 与 `manager.ts` 的 `prepareImport`）：

- `functionMode` 必填，`basic` / `context` / `image` / `video`；`optimizationMode` 只对 basic/context 有意义（`system` / `user`）
- **顶层 `tags` 必须写成字符串数组**。上游 `exportFavorites()` 写出的是 `{tag, createdAt}` 对象，
  但导入侧校验 `typeof tag !== 'string'` 直接报 `Invalid imported tag` —— 导出的文件再导回去会失败，
  所以本目录的文件一律用字符串数组（上游这处不一致，提 PR 时值得顺手修）
- `categories[].id` 被 favorites 的 `category` 引用时必须存在，否则导入报 `Category not found`
- `createdAt` / `updatedAt` 是毫秒时间戳，缺失会补当前时间

## 新增一条

直接在对应的 `favorites/*.json` 里加一个对象（`id` 保持唯一，用 `fav-<系列>-<两位序号>`），
再导一次即可。**git 是唯一可信副本**，浏览器 IndexedDB 里的收藏只是运行时状态——
清缓存、换浏览器、换机器都会丢，所以正文一律先写进这里。
