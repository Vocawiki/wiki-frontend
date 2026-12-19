# GitHub组织更名迁移指南

本仓库所在的GitHub组织已由`Vocawiki`更名为全小写的`vocawiki`，仓库地址变为<https://github.com/vocawiki/wiki-frontend>。站点的品牌名称仍为Vocawiki，代码中的包名（`@vocawiki/*`）与站点相关的名称均不受影响。

以下操作只需在曾于更名前克隆过本仓库的本地副本中执行，新克隆的仓库无需处理。

1. 查看当前远程地址：

   ```sh
   git remote -v
   ```

2. 更新`origin`的地址。HTTPS：

   ```sh
   git remote set-url origin https://github.com/vocawiki/wiki-frontend.git
   ```

   若使用SSH：

   ```sh
   git remote set-url origin git@github.com:vocawiki/wiki-frontend.git
   ```

3. 如果你使用Fork工作流（`origin`是你自己的Fork，`upstream`指向原仓库），则更新`upstream`：

   ```sh
   git remote set-url upstream https://github.com/vocawiki/wiki-frontend.git
   ```

4. 验证地址并清理已失效的远程引用：

   ```sh
   git remote -v
   git fetch --prune
   ```

> [!NOTE]
>
> - GitHub会对旧地址自动重定向，但不保证一直有效，建议主动更新。
> - 使用GitHub Desktop、VS Code等图形化工具时，也请在对应工具的仓库设置中将远程地址改为新地址。
> - 本地分支、提交、暂存区以及依赖项均无需重新生成；若在本地手动部署渲染服务，请将`GITHUB_REPOSITORY`设为`vocawiki/wiki-frontend`。
