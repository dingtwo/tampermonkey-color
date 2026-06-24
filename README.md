# Tampermonkey Color Preview

一个油猴脚本：自动识别网页文本中的颜色值，并在颜色文本旁边追加一个内联色块，方便直接查看颜色效果。

## 功能

- 识别页面普通文本中的颜色值并显示色块。
- 支持动态页面内容，包含 GitHub 这类使用局部刷新或前端渲染的页面。
- 防止重复追加色块；如果页面上已经出现连续重复色块，会自动清理，只保留一个。
- 跳过 `script`、`style`、表单输入、`canvas`、`svg` 等不适合改写的区域。

## 支持的颜色格式

- Hex：`#fff`、`#ffff`、`#112233`、`#112233aa`
- RGB：`rgb(255, 0, 128)`、`rgba(255, 0, 128, 0.5)`
- HSL：`hsl(210, 50%, 40%)`、`hsla(210, 50%, 40%, 0.5)`
- CSS 命名色：`red`、`yellow`、`rebeccapurple`、`transparent`

## 安装

1. 安装浏览器扩展 Tampermonkey。
2. 新建脚本。
3. 将 [color-preview.user.js](./color-preview.user.js) 的内容粘贴进去。
4. 保存并刷新目标网页。

脚本默认匹配：

```js
// @match        *://*/*
// @match        file:///*
```

如只想在特定网站启用，可以把 `@match` 改成更窄的范围，例如：

```js
// @match        https://github.com/*
```

## 本地开发

安装依赖不是必需的，目前只使用 Node.js 内置测试框架。

运行测试：

```bash
npm test
```

检查油猴脚本语法：

```bash
node --check color-preview.user.js
```

## 项目结构

```text
color-preview.user.js     # 可直接安装到 Tampermonkey 的脚本
src/color-utils.js        # 颜色识别和归一化逻辑
src/mutation-utils.js     # 动态页面重扫和重复色块处理逻辑
test/                     # Node.js 单元测试
```

## 注意事项

脚本会改写页面文本节点来插入色块。大多数内容页和代码页面都能正常工作，但在高度依赖虚拟 DOM 的页面中，页面自身重新渲染后可能会短暂覆盖脚本插入的色块；脚本会通过 MutationObserver 和延迟重扫补回。
