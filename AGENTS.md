在阅读本文档前，请先阅读[README](README.md)。

## Node版本

项目使用Node 26。请检查当前环境的Node版本，若低于26，可检查PATH、`fnm`或`nvm`是否有符合的环境。

## 工具类型/函数

优先使用以下包或项目提供的功能，避免造轮子：

- TypeScript类型：
  - `type-fest`：[文档](https://github.com/sindresorhus/type-fest)。
- 工具函数（utilities/helpers）：
  - `radashi`：无一览文档，可查看模块导出与文档注释。

    虽然`radashi`提供了`isArray`、`isBoolean`等判断类型的函数，不过本项目更倾向于直接使用`Array.isArray`、`typeof value === 'boolean'`等原生方式判断类型，这样更加透明。`isXxx`可用作回调函数，如`array.filter(isBoolean)`，避免重复定义。

  - `ts-extras`：[文档](https://github.com/sindresorhus/ts-extras)。
- 校验库：`zod`。
- Tailwind CSS：
  - `cn`（与shadcn/ui的`cn`完全相同，`import { cn } from 'cn'`）。
- 项目库：`@vocawiki/*`（位于[`packages`](packages)文件夹下，见[README](README.md#目录结构)）；`wiki-contents`内部的、不供其他包使用的代码用`@/lib/xxx`（位于[`wiki-contents/lib`](wiki-contents/lib)文件夹下）。

## 限制

由于MediaWiki的限制，位于`wiki-contents/src/gadgets/`中的每个代码入口（`<gadget名>/index.ts`，或由`<gadget名>/(meta).ts`的`pages`字段所指定的文件），构建后不可包含静态导入，这意味着：

- 不能静态导入第三方包（纯类型除外）；
- 不能有两个入口静态导入同一个文件；
- 可以动态导入（`import()`）。

在这种限制下，不必遵守“优先使用包中提供的功能”指令，一些简易util可就地实现一遍，如`sleep(ms)`。

## Gadget描述

小工具在“Special:参数设置”中显示的描述由各`(meta).ts`的`description`字段定义，部署到“MediaWiki:Gadget-`<gadget名>`”的语言子页面（如`/zh-hans`），不写根页面。这些页面不应直接编辑，修改描述请改源代码。

只部署`zh-hans`、`zh-hant`、`zh-hk`，根页面（等同于`zh`）及`zh-cn`、`zh-tw`等变体会各自fallback到它们，详见[MediaWiki的fallback顺序](https://gerrit.wikimedia.org/r/plugins/gitiles/mediawiki/core/+/HEAD/languages/messages)。

## 网站API

Vocawiki的API端点为<https://voca.wiki/api.php>，使用API之外的方式访问网站可能会受WAF限制。

使用方法与任一基于MediaWiki的站点一致，API文档见<https://voca.wiki/api.php?action=help>。

## 部署

部署脚本是独立的 [`deploy`](deploy) 包：把 `wiki-contents` 的页面部署到MediaWiki、把两个包的静态资源
一起部署到Cloudflare Worker、把渲染服务打成镜像发到GHCR并换容器。详见《[部署](docs/部署.md)》。

## 临时目录

在`temp`目录存放临时文件。

## 准则

- 如果能在类型层面防御，就不要增加运行时代码。
- 能使用Web API时，不使用Node专属API。
