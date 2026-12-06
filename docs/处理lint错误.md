# 处理lint错误

## 当规则阻碍你做正确的事，忽略它

lint也可能犯错，不要为了通过lint而劣化代码，**如果你知道你在干什么**，请忽略特定规则并附上原因。如：

```ts
// oxlint-disable-next-line unicorn/numeric-separators-style -- ID不是数量
const UID = 188873
```

而不是为了过lint而将ID改为`188_873`——ID不是数量，不应每三位分隔。

## 寻找根因，而非机械地遵循lint的建议

假设有如下代码：

```ts
parentElement.insertBefore(newChild, parentElement.firstChild)
```

lint会报错：

> unicorn(prefer-modern-dom-apis): Prefer using `before` over `insertBefore`.

与其死板地根据错误消息，在不改变运行结果的情况下将`Node#insertBefore()`换为`Element#before()`：

```ts
if (parentElement.firstChild) {
	parentElement.firstChild.before(newChild)
} else {
	parentElement.append(newChild)
}
```

不如思考一下，是否从一开始就设计错了？本可以使用更直观、简洁的写法：

```ts
parentElement.prepend(newChild)
```
