[src/root.tsx](src/root.tsx) is the derived from [StarCitizenTools/mediawiki-skins-Citizen](https://github.com/StarCitizenTools/mediawiki-skins-Citizen). &copy; [alistair3149](https://github.com/alistair3149), [GNU General Public License v3.0](https://github.com/StarCitizenTools/mediawiki-skins-Citizen/blob/main/LICENSE).

Other files are not.

## 组件预览

`render-service` 里注册的每个组件都有一页预览：`/Component:<组件名>`。

- 表单按组件的 props schema 自动生成（AutoForm + zod），另外提供一个 JSON 输入框；
- 通过 Eden Treaty 请求渲染服务，默认 `http://127.0.0.1:3000`，可用环境变量 `RENDER_SERVICE_URL` 覆盖；
- 渲染结果用 `dangerouslySetInnerHTML` 插入，`head`/`body` 也会插进 DOM，样式与站内一致。

先启动渲染服务（`pnpm --filter @vocawiki/render-service dev`），再跑本包的 `pnpm dev`。
