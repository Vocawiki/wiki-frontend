# 组件渲染服务实现指南

这份文档写给**渲染服务的实现者**。它说明 MediaWiki 的 `<component>` 标签会怎样调用你的服务、
你的服务必须返回什么、以及怎样让页面在内容变化后及时刷新。

面向 wiki 编辑者的语法说明在 `README.md`；扩展内部为什么这样设计在 `DEVELOPMENT.md`。

## 1. 它在整体里的位置

```
编辑者写下 <component use="ArticleCard">{ "id": 3 }</component>
        │
        ▼
MediaWiki 解析页面  ──POST 一次（本页所有组件）──▶  你的渲染服务
        │                                          │
        │  ◀──────────── JSON 结果 ─────────────────┘
        ▼
结果进入该页的解析器缓存（ParserCache），页面照常输出
```

要点：

- **解析期请求**。组件的 HTML 是页面解析结果的一部分，所以它只在页面需要重新解析时才会被请求：
  首次访问、编辑保存、`purge`、`RefreshLinks`。缓存命中时不会打扰你的服务。
- **一页一次请求**。页面上所有 `<component>` 会在解析末尾合并成**一个**请求，
  `components` 数组里有几个元素就是几个组件。不要假设一次只有一个。
- **完全相同的组件只发一次**。同一个 `use` 加同一份 `props` 在一页里出现多次时，
  扩展会去重：请求里只出现一次，页面上每个位置都插入同一份 HTML。
- **结果是纯函数**。请求里不含页面标题、作者、用户或任何隐式上下文，
  相同的 `(use, props, contentLanguage)` 就应当得到相同结果。页面相关信息请让编辑者通过 `props` 显式传。
- **你的输出会被原样插入页面**。扩展不做任何清理或转义，它信任你。

## 2. 协议版本

请求头和响应头都带 `X-Component-Protocol-Version`，格式为 `主版本.小版本`，例如 `1.0`。

- 扩展当前发送 `1.0`。
- **主版本必须一致**才能通信：不一致时扩展认定整批失败，不会解析响应体。
- **小版本可以不同**：服务端更高只意味着它支持更多扩展用不上的东西，扩展照常工作。
- 破坏性变更必须升主版本。一个服务可以同时支持多个主版本（按请求头分派）。

## 3. 请求

```
POST {配置里填的 URL}
Accept: application/json
Content-Type: application/json
X-Component-Protocol-Version: 1.0
<管理员配置里额外指定的请求头，例如 Authorization>
```

```json
{
	"contentLanguage": "zh-hans",
	"components": [
		{ "id": "c1", "use": "ArticleCard", "props": { "id": 3 } },
		{ "id": "c2", "use": "Notice", "props": {} }
	]
}
```

| 字段                 | 说明                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `contentLanguage`    | 页面内容语言的代码，如 `zh-hans`、`zh-tw`。整批共用                                                        |
| `components[].id`    | 本次请求内唯一的字符串，仅用于把结果对回去。形如 `c1`、`c2`                                                |
| `components[].use`   | 组件名，即标签的 `use` 参数。一个 XML Name（字母、数字、`_`、`-`、`.`、`:`、非 ASCII 字符），最长 255 字节 |
| `components[].props` | 标签内容是 JSON 对象时原样转来；标签为空时是 `{}`。扩展不解释它的内容                                      |

`props` 来自 wiki 编辑者，**必须当成不可信输入**：不要用它拼接模板路径、文件路径或 SQL，
输出到 HTML 时该转义就转义。

## 4. 响应

状态码 **200**，头：

```
Content-Type: application/json
X-Component-Protocol-Version: 1.0
```

体是一个数组，每个请求里的 `id` 对应一个元素（顺序无关）：

```json
[
	{
		"id": "c1",
		"etag": "sha256:9f2c…",
		"success": true,
		"content": {
			"inPlace": "<article class=\"card\">…</article>",
			"head": "<link rel=\"stylesheet\" href=\"/assets/card.css\">",
			"body": "<script type=\"module\" src=\"/assets/card.js\"></script>"
		},
		"warning": null,
		"associations": {
			"linkedPages": ["Main Page"],
			"externalLinks": ["https://example.org/source"],
			"categories": ["News"],
			"usedFiles": ["Cover.png"]
		},
		"metrics": { "timeCostMs": 12 }
	}
]
```

| 字段                 | 必填 | 说明                                                                    |
| -------------------- | ---- | ----------------------------------------------------------------------- |
| `id`                 | 是   | 原样回传请求里的 `id`                                                   |
| `etag`               | 是   | 这次渲染的版本标识，用于失效。见 §5                                     |
| `success`            | 是   | 布尔。`false` 表示这次渲染失败，但 `content` 仍然照常插入               |
| `content`            | 是   | 对象，三个位置都可选。缺省或空字符串表示该位置不插入任何东西            |
| `content.inPlace`    | 否   | 插入标签所在位置                                                        |
| `content.head`       | 否   | 插入 `</head>` 之前                                                     |
| `content.body`       | 否   | 插入 `</body>` 之前                                                     |
| `warning`            | 否   | 给编辑者的提示，**只在编辑预览里显示**。见 §6                           |
| `associations`       | 否   | 让页面"看起来"链入了哪些页面、外部链接、分类、文件。见 §7               |
| `metrics.timeCostMs` | 否   | 这个组件花了多少毫秒。会进页面的 NewPP 报告，便于区分"服务慢"和"网络慢" |

### 四个位置的关系

- `inPlace` 是唯一出现在正文里的部分。`head` / `body` 用于配套的样式和脚本，
  同一页上多个组件的 `head` 会按组件在源码中的顺序依次拼接。
- 位置之间没有隐含顺序要求，你可以在 `head` 里放 `<style>`、在 `body` 里放 `<script type="module">`。
- 一页上如果有多个组件都往 `head` 里塞同一个 `<link>`，那是你自己的去重问题：
  扩展只保证同一个 `(use, props)` 只请求一次。

### 什么情况下算"整批失败"

以下任何一条不成立，扩展都会放弃**整批**结果，在页面上显示一条通用错误，
并把整页按失败缓存（见 §8）：

1. 状态码不是 200。**非 200 的响应体不会被读取**，所以不要指望用它传错误细节。
2. `Content-Type` 不是 `application/json`（允许带 `; charset=…`）。
3. 没有 `X-Component-Protocol-Version`，或主版本与扩展不一致。
4. 响应体不是 JSON 数组。

单个元素的问题只影响它自己：

- `id` 不是字符串、`success` 不是布尔、`content` 不是对象、`content` 里某个位置不是字符串
  → 这个元素被丢弃，对应组件显示"服务没有返回该组件的结果"。
- `id` 不在请求里出现过 → 整个元素被忽略。
- 请求里有、响应里没有的 `id` → 只有那个组件显示错误，其余组件正常。
- `etag` 不是字符串 → 照常渲染，只是这个组件无法被失效（会记日志）。

## 5. etag 与缓存失效

`etag` 是你给"这次渲染结果"起的版本名。它随页面的解析器缓存一起保存，并被写进一张
`etag → 页面` 的索引表；之后你的服务通知某个 etag 过时，扩展就能凭这张表找到所有相关页面。

规则：

- 内容变了就必须换一个新值。内容没变时可以复用。
- 扩展不解释 `etag` 的内容，只做**字符串比较**（相等，或被请求当成前缀）；长度请控制在 255 字节以内
  （更长的会被丢弃并记日志）。
- 一个页面用到的所有 etag 都会被记住（去重后的组件各一个）。
- etag 不需要全局唯一：两个页面用同一个 etag 完全正常，那正是"共享同一个组件版本"的表达。

### 失效端点

```
POST {wiki}/rest.php/rawhtml-component/v0/invalidate
Authorization: Bearer <与 $wgRawHtmlComponentInvalidateSecret 相同的密钥>
Content-Type: application/json
```

请求体有两件事：**指认哪些 etag 作废**，以及可选的 `mode`（见下）。

#### 指认范围

| 字段     | 值         | 含义                                         |
| -------- | ---------- | -------------------------------------------- |
| `etags`  | 字符串数组 | 精确列出。单次最多 1000 个，超出的部分被截断 |
| `prefix` | 字符串     | 所有以它开头的 etag。非空，最长 255 字节     |
| `all`    | 布尔       | 索引里的所有 etag                            |

三者的范围取**并集**，可以同时给：一个页面被多个条件命中时只排一个作业。如果一条有效的都没给
（`etags` 是空数组、`prefix` 是空串、`all` 是 `false`），请求就是"没说清楚"，返回 400。

`prefix` 和 `all` 能覆盖多少 etag 由索引里的内容决定，不受 1000 这个上限约束。

- 知道具体是哪个 etag 时用 `etags`，这是常规路径。
- 想让"一次失效一组"变得省事，就把命名空间编进 etag：`article:1:v7`、`comment:9:v2`
  这种写法，一条 `"prefix": "article:"` 就够，不用先从自己的记录里把 id 列出来。
- `all` 只在"我发出去的所有结果都作废了"时用：服务改版、主题换色、数据整体迁移。
  它会让索引里的**每一个**页面重渲染，代价见下面的注意事项。

常规：精确列出（`mode` 可省，省略即 `refresh`）：

```json
{ "etags": ["sha256:9f2c…", "sha256:41ab…"], "mode": "refresh" }
```

按前缀让一组 etag 一起作废：

```json
{ "prefix": "article:", "mode": "stale" }
```

全部作废：

```json
{ "all": true, "mode": "stale" }
```

#### `mode`

`mode` 决定这次失效要不要**现在**就付渲染成本，由你按组件的重要性选：

| `mode`            | 含义                                         | 什么时候用                        |
| ----------------- | -------------------------------------------- | --------------------------------- |
| `refresh`（默认） | 标记失效，**并立刻重新渲染**、把结果写回缓存 | 重要组件：下一位读者不该等        |
| `stale`           | **只**标记失效；下一位读者访问时触发重新渲染 | 冷门页面/次要组件：没人看就不渲染 |

省略 `mode` 等同于 `refresh`，所以不认识这个字段的旧调用行为不变。

#### 返回

```json
{ "etags": 2, "prefix": null, "all": false, "pages": 37, "queued": 37, "mode": "refresh" }
```

| 字段     | 含义                                                           |
| -------- | -------------------------------------------------------------- |
| `etags`  | 精确列出的 etag 中被接受的数量（用 `prefix` / `all` 时为 `0`） |
| `prefix` | 请求里的前缀，没给时为 `null`                                  |
| `all`    | 请求是否要求全量                                               |
| `pages`  | 索引里有记录的、命中范围的页面数                               |
| `queued` | 因此排队的作业数（通常等于 `pages`）                           |
| `mode`   | 实际生效的模式                                                 |

| 状态码 | 含义                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------- |
| 200    | 已排队。返回时刷新**尚未开始**                                                                        |
| 400    | 没给出有效范围（三个字段都没给，或给的全是空值）；`prefix` 为空或超过 255 字节；`mode` 不是上面两个值 |
| 401    | 没带 `Authorization`，或密钥不匹配                                                                    |
| 403    | wiki 没有配置 `$wgRawHtmlComponentInvalidateSecret`，端点关闭                                         |

页面数不设上限：一个组件被一千个页面使用时，一个请求会排一千个作业——这正是这个端点的用途。
`all` 只是把上限换成"索引里的全部页面"，别在高流量站点上随手调它，也别在重试循环里重复调。

### 失效之后会发生什么

两个模式的第一步相同，都是**标记**：把页面的 `page_touched` 抬到当前时间。MediaWiki 的解析器
缓存是时间戳式的被动失效（`cacheTime < page_touched` 即视为过期），所以这一步就够了；
它同时会清掉该页的 HTML 缓存与 CDN 副本。**旧条目不会被删除**——重渲染期间它还能继续
服务并发请求，这也是 MediaWiki 自己处理"渲染跟不上访问"的方式。

- `stale` 到此为止。冷门页面不会被白渲染一次；代价是第一位读者要等一次渲染（含一次对你的请求）。
- `refresh` 接着重新渲染并写回。作业会先向你请求新内容，**如果你这次请求失败**
  （超时、连不上、非 200、协议不符、少返回组件），它**不会写回**：旧渲染继续留在缓存里，
  页面保持"过期"状态，下一位读者会再试一次。服务恢复后，任何一次失效都能把它修好。

由此而来的注意事项：

- **作业队列必须真的在跑**，`stale` 也一样（标记本身是作业做的）。站点靠 `$wgJobRunRate`
  或 cron 的 `runJobs.php` 消费队列；队列积压时，失效的效果会被推迟。
- 不需要（也没有）回调确认。发完请求就可以忘掉它。
- **同一个 etag 重复失效是安全的**：`refresh` 会把页面渲染成最新结果，`stale` 只是再标记一次。
- **`all` 的代价就是"索引里有多少页面，就排多少个作业"**。想让全站慢慢跟上，配 `stale`；
  配 `refresh` 会把这些页面一次性推给你的服务。它只覆盖索引里的页面，也就是"保存过、
  且缓存里有组件 HTML"的那些——按需渲染（`action=parse`）过的页面不在其中。
- `prefix` 是普通的字符串前缀，不是模式：`%`、`_` 都不当通配符。想让前缀真正有用，
  把 etag 设计成"命名空间 + 标识 + 版本"这种从左到右变细的形状。
- 失效只覆盖 MediaWiki 的解析器缓存和页面自身的 HTML 缓存。**CDN、反向代理、浏览器缓存
  仍按站点常规的清理策略处理**（标记里的 `doPurge()` 会顺带清该页的 HTML 缓存与 CDN 条目）。
- **页面必须先被保存过一次**才在索引里。只通过 `action=parse` 渲染过的页面没有记录，
  失效找不到它——但那种页面本来也没有长期缓存值得失效。
- 索引记录的是"**缓存里那份 HTML 是用哪些 etag 渲染的**"，所以每次解析器缓存被写入它都会更新：
  保存、`refresh` 作业、以及读者访问触发的重渲染都算。`stale` 之后页面换了新 etag，索引会跟着换，
  后续对**新** etag 的失效仍然找得到它。
- 失败渲染（就是上面"不会写回"的那种）**也不动索引**：旧行留着，等服务恢复后失效才能救回这一页。

## 6. 给编辑者的提示（`warning`）

`warning` 是给**正在预览的编辑者**看的短句，只在编辑预览里出现，读者看不到，也不进缓存内容。
适用于"这个组件在草稿状态下缺数据"之类的提示。

- 纯文本。扩展会转义后放进一条系统消息，不要在里面写 HTML 或 wikitext。
- `success: false` 时，即使不传 `warning`，扩展也会自己加一条"组件渲染失败"的警告；
  传了 `warning` 就用你的，不会再额外加一条。
- 一页多个组件时，每个组件的警告各占一行。

## 7. `associations`：让页面"关联"到别的东西

组件渲染出的 HTML 里即使有链接，MediaWiki 也看不见（它不会二次解析你的输出）。
如果希望页面的 Special:WhatLinksHere、Special:Linksearch、分类页、文件用途里
出现应有的条目，就在这里声明：

| 字段            | 值                                           | 效果                                               |
| --------------- | -------------------------------------------- | -------------------------------------------------- |
| `linkedPages`   | 页面标题，如 `"Main Page"`、`"Template:Bar"` | 该页出现在这些页面的"链入页面"里                   |
| `externalLinks` | 完整 URL                                     | 该页出现在这些 URL 的 Linksearch 结果里            |
| `categories`    | 分类**名**（见下）                           | 该页归入这些分类                                   |
| `usedFiles`     | 文件名，如 `"Cover.png"`                     | 该文件页（`File:Cover.png`）的"文件用途"里出现该页 |

**`categories` 和 `usedFiles` 的命名空间是固定的，不是"缺省"**：

- `categories: ["News"]` → 归入 `Category:News`
- `categories: ["Template:XXX"]` → 归入 `Category:Template:XXX`（分类名就叫 `Template:XXX`）
- `usedFiles: ["Cover.png"]` → 用到了 `File:Cover.png`
- `usedFiles: ["File:Cover.png"]` → 用到了 `File:File:Cover.png`（文件名叫 `File:Cover.png`）

换句话说，分类值永远被当作"Category: 后面的那一段"，文件值永远被当作"File: 后面的那一段"。
`usedFiles` 的这两个写法**不是**同一个文件：`File:Cover.png` 里那个 `File:` 是名字的一部分，
不是前缀。不要给分类加 `Category:`、给文件加 `File:` 前缀，除非你确实想要 `Category:Category:…` /
`File:File:…`。前缀不会被识别、也不会被去掉。

数组元素类型不对、标题为空或非法时，该条被跳过并记日志，不影响组件本身的渲染。
只有页面**被保存**时这些关联才会写进数据库的链接表——和模板、分类的更新方式一样。

## 8. 失败时读者看到什么

| 情形                                                         | 页面上的内容                  | 缓存时长                 |
| ------------------------------------------------------------ | ----------------------------- | ------------------------ |
| 标签本身写错（`use` 非法、props 不是 JSON 对象、props 过大） | 一条错误提示                  | 正常缓存（改页面即失效） |
| 请求超时                                                     | `<strong class="error">` 提示 | 失败时长                 |
| 连接失败、非 200                                             | 同上                          | 失败时长                 |
| Content-Type / 协议版本 / JSON / 结构不合规                  | 同上                          | 失败时长                 |
| `success: false`                                             | 你给的 `content`（可能为空）  | **正常缓存**             |

- 失败时长默认 `min(3600, $wgParserCacheExpireTime)` 秒，可由管理员调整。
- 失败时长作用于**整页**：一页只要有一个组件请求失败，整页都按这个更短的时长缓存。
- 每种失败都会把页面加进一个追踪分类（Special:TrackingCategories），方便管理员发现。
- 超时默认 **1 秒**（总时长），连接超时最多 1 秒。超时就中断，不会再补一次请求。
- 响应体默认最大 **4 MiB**，超过会被截断并按协议错误处理。

给实现者的建议：**永远快速失败**。宁可返回 `success: false` 加一句错误说明，
也不要让请求悬着——超时那 1 秒是直接从读者的页面加载时间里扣的。

## 9. 性能

在正常运行的 wiki 上，你的服务只在页面解析时被调用。但有几件事值得注意：

1. **缓存未命中是集中的**。首次访问某页、编辑保存、批量 `purge`、大规模回滚、
   `RefreshLinks` 回填，都会在短时间内集中请求。请让服务能承受突发。
2. **一页一次请求**，所以最坏情况是"一页等一个超时"，不是"一页等 N 个超时"。
3. **不要回调 wiki 的 `api.php` 取数据**。解析正占着一个 PHP worker，
   如果这个 worker 又在等你的服务、而你的服务在等同一个 wiki 的另一个 worker，
   在 worker 打满时就会互等。要数据就直连数据库/只读副本，或者在服务侧缓存。
4. **服务侧请自己做缓存**。相同的 `(use, props, contentLanguage)` 结果稳定，
   很适合按这个键缓存；把真实耗时如实填进 `metrics.timeCostMs`，
   这样页面 NewPP 报告里的"组件服务耗时"才有意义。
5. 失效之后会有一小段时间的集中重渲染。wiki 侧可以配 `$wgPoolCounterConf['ArticleView']`
   限制并发解析，服务侧最好也能扛住同一页面被并发请求几次。

## 10. 调试

### 扩展侧的日志

管理员在 `LocalSettings.php` 里配置 `$wgDebugLogGroups` 后可打开四个互不相干的日志组：

| 日志组                       | 内容                                                                |
| ---------------------------- | ------------------------------------------------------------------- |
| `RawHtmlComponent`           | 标签生命周期：路径校验、批量请求发起、每页耗时的汇总、缓存拒绝      |
| `RawHtmlComponentHttp`       | 请求本身：URL、状态码、Content-Type、协议版本、响应字节数           |
| `RawHtmlComponentResponse`   | 响应体是怎么被理解的：被丢弃的元素、被忽略的关联条目、缺失的 id     |
| `RawHtmlComponentInvalidate` | 失效端点的调用：来源 IP、etag/页面/作业数量；每个作业刷新了哪个页面 |

```php
// 每个组写一个文件：MediaWiki 不会在日志行里标出组名，
// 四个组写同一个文件就没法区分来源了。
$wgDebugLogGroups['RawHtmlComponent'] = '/var/log/mediawiki/component.log';
$wgDebugLogGroups['RawHtmlComponentHttp'] = '/var/log/mediawiki/component-http.log';
$wgDebugLogGroups['RawHtmlComponentResponse'] = '/var/log/mediawiki/component-response.log';
$wgDebugLogGroups['RawHtmlComponentInvalidate'] = '/var/log/mediawiki/component-invalidate.log';
```

### 页面上的 NewPP 报告

每个用了组件的页面，其解析器报告（预览时的"解析器分析数据"表格、或 HTML 注释里的
"NewPP limit report"）会多出四项：

```
Components rendered: 6
Component render time: 61 ms
Component service time: 18 ms
Components that failed to render: 2
```

"render time"是扩展这边的墙钟时间，"service time"是你自报的 `timeCostMs` 之和。
两个差得远就说明瓶颈在网络或排队，而不是在你的渲染上。

### 手工验证

```bash
# 一次带两个组件的请求
curl -i http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json' \
  -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hans","components":[
        {"id":"c1","use":"ArticleCard","props":{"id":3}},
        {"id":"c2","use":"Notice","props":{}}]}'

# 失效（重要组件：立刻重渲染）
curl -i -X POST http://127.0.0.1:8080/rest.php/rawhtml-component/v0/invalidate \
  -H 'Authorization: Bearer s3cret' \
  -H 'Content-Type: application/json' \
  -d '{"etags":["sha256:9f2c"],"mode":"refresh"}'

# 失效（次要组件：只标记，等读者来看）
curl -i -X POST http://127.0.0.1:8080/rest.php/rawhtml-component/v0/invalidate \
  -H 'Authorization: Bearer s3cret' \
  -H 'Content-Type: application/json' \
  -d '{"etags":["sha256:41ab"],"mode":"stale"}'

# 失效（按前缀：所有 article: 开头的 etag）
curl -i -X POST http://127.0.0.1:8080/rest.php/rawhtml-component/v0/invalidate \
  -H 'Authorization: Bearer s3cret' \
  -H 'Content-Type: application/json' \
  -d '{"prefix":"article:","mode":"stale"}'

# 失效（全量：索引里的每一页）
curl -i -X POST http://127.0.0.1:8080/rest.php/rawhtml-component/v0/invalidate \
  -H 'Authorization: Bearer s3cret' \
  -H 'Content-Type: application/json' \
  -d '{"all":true,"mode":"stale"}'
```

## 11. 最小实现（Node.js）

下面的骨架覆盖了协议要求的最低限度；错误处理、缓存、样式注入按需补。

```ts
import express from 'express'

type RenderRequest = {
	id: string
	use: string
	props: Record<string, unknown>
}

const app = express()
app.use(express.json())

app.post('/api/v0/render', async (req, res) => {
	if (req.header('X-Component-Protocol-Version')?.split('.')[0] !== '1') {
		res.status(400).type('text/plain').send('unsupported protocol version')
		return
	}

	const { contentLanguage, components } = req.body as {
		contentLanguage: string
		components: RenderRequest[]
	}

	const results = await Promise.all(
		components.map(async (c) => {
			const started = Date.now()
			try {
				const { html, head, body } = await renderComponent(c.use, c.props, contentLanguage)
				return {
					id: c.id,
					// 内容变了就要变；这里用渲染结果的哈希演示
					etag: `sha256:${hash(html + (head ?? '') + (body ?? ''))}`,
					success: true,
					content: { inPlace: html, ...(head ? { head } : {}), ...(body ? { body } : {}) },
					associations: { linkedPages: [], externalLinks: [], categories: [], usedFiles: [] },
					metrics: { timeCostMs: Date.now() - started },
				}
			} catch (e) {
				// 失败也要有 content：读者看到的错误文案由你决定
				return {
					id: c.id,
					etag: `sha256:error-${hash(String(e))}`,
					success: false,
					content: { inPlace: '<span class="component-error">内容暂时不可用</span>' },
					warning: String(e),
					associations: { linkedPages: [], externalLinks: [], categories: [], usedFiles: [] },
					metrics: { timeCostMs: Date.now() - started },
				}
			}
		}),
	)

	res
		.type('application/json')
		.set('X-Component-Protocol-Version', '1.0')
		.send(JSON.stringify(results))
})

app.listen(3000)
```

## 12. 上线前的检查清单

- [ ] 请求头里 `X-Component-Protocol-Version`、`Accept`、`Content-Type` 都按 §3 收下并校验
- [ ] 响应带 `Content-Type: application/json` 和 `X-Component-Protocol-Version: 1.0`
- [ ] 每个请求的 `id` 都有对应元素；`success` 是布尔；`content` 里的值都是字符串
- [ ] `success: false` 时也给 `content` 和 `warning`，而不是只返回错误码
- [ ] 内容变化时 `etag` 会变，并且会用失效端点通知 wiki
- [ ] 知道两种失效模式的区别，并按组件的重要性选了 `stale` 还是 `refresh`（§5）
- [ ] 失效时用最小的范围：具体的用 `etags`，成组的用 `prefix`，只有"全部作废"才用 `all`
- [ ] 最慢的渲染路径也在 1 秒以内，或能接受被超时截断
- [ ] 没有在渲染过程中回调 wiki 的 `api.php`
- [ ] `props` 被当作不可信输入处理
