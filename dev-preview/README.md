[src/root.tsx](src/root.tsx) is the derived from [StarCitizenTools/mediawiki-skins-Citizen](https://github.com/StarCitizenTools/mediawiki-skins-Citizen). &copy; [alistair3149](https://github.com/alistair3149), [GNU General Public License v3.0](https://github.com/StarCitizenTools/mediawiki-skins-Citizen/blob/main/LICENSE).

Other files are not.

## 组件预览

`render-service` 里注册的每个组件都有一页预览：`/Component:<组件名>`。

- 表单按组件的 props schema 自动生成（AutoForm + zod），另外提供一个 JSON 输入框；
- 通过 Eden Treaty 请求渲染服务，默认 `http://127.0.0.1:3000`，可用环境变量 `RENDER_SERVICE_URL` 覆盖；
- 提交后拿到的是一段 **RSC 岛**（`inPlace` / `head` / `body`），预览页按扩展的方式插入：
  - `inPlace` 用 `dangerouslySetInnerHTML` 插到原位；
  - `head`/`body` 不能走 `innerHTML`（那样 `<script>` 不会执行），由 `island-assets.tsx`
    用 DOM API 重建节点并追加，然后触发 `rsc:islands-updated` 让客户端入口接手注水；
- 注水成功后容器会带上 `data-rsc-hydrated`，所以预览里的按钮是真的能点的。

先启动渲染服务（`pnpm --filter @vocawiki/render-service dev`），再跑本包的 `pnpm dev`。
渲染服务的 dev 服务器默认把片段里的资源地址写成 `http://localhost:3000`，跨源加载已开 CORS。
