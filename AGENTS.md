# Bookmark 发布约定

适用于 `heropml/Bookmark`。用户要求发布版本时，默认同时发布 GitHub 和 Gitee，两个平台使用同一份安装包和校验文件。**Gitee 直接调用官方 API 创建发行版和上传附件**，无需打开 Chrome 文件访问权限。仅要求提交、推送或本地打包时，不自动发布。

## 版本和构建

1. 确认仓库根目录、分支、工作区及两个远端的 `main` 和标签。下文以 `<tag>` 表示带 `v` 的版本号（如 `v1.1.13`），`<sha>` 表示发布提交的完整 SHA。
2. 同步 `scripts/manage.py` 的 `APP_VERSION` 和 `web/index.html` 的 `appVersion`，编写 `docs/releases/<tag>.md`。按 `.github/workflows/tests.yml` 运行前端、Python 测试及静态检查。Windows 运行 `runtime/python/python.exe -B -X utf8 tests/installer_smoke.py` 验证安装、覆盖升级和卸载。
3. 仅提交本次发布相关文件，创建附注标签。将同一提交和标签推送至 `origin`（GitHub）和 `gitee` 的 `main` 及对应标签引用。核对两端标签解引用后均为 `<sha>`。已有标签先核对，不强推或移动。补传附件时沿用原标签和构建产物。
4. 从发布提交构建，输出目录 `<out>` 使用 `installer/release-<tag>-<短SHA>/`。Windows 运行 `runtime/python/python.exe -B -X utf8 scripts/build_installer.py --output <out>`。macOS 运行 `gh workflow run build-macos.yml --repo heropml/Bookmark --ref <tag>`，核对运行的 `headSha` 和构建、安装包验证结果，再用 `gh run download <run-id> -R heropml/Bookmark -n bookmark-macos-arm64 -D <out>` 获取产物。
5. 校验两个安装包的 SHA-256 与同目录校验文件中的文件名和摘要一致。默认只上传以下四个文件，不上传本地打包清单、日志、个人书签或配置。

   - `Bookmark_Setup_<tag>.exe`
   - `Bookmark_Setup_<tag>.sha256`
   - `Bookmark_<tag>_macos_arm64.dmg`
   - `Bookmark_<tag>_macos_arm64.dmg.sha256`

## 发布与补传

两端标题均为 `Bookmark <tag>`，正文使用 `docs/releases/<tag>.md`。GitHub 使用 `gh release`，先查同名发行版，缺失时用 `--verify-tag` 创建草稿，上传并校验四个附件后发布为正式最新版。

Gitee 使用 HTTPS 请求 `https://gitee.com/api/v5`，下列仓库接口中的 `<releases>` 为 `/repos/heropml/Bookmark/releases`。

1. 优先从环境变量 `GITEE_TOKEN` 读取令牌，也可使用用户已授权的本地令牌文件。其他项目的凭据仅在授权范围内使用，单次授权不自动延续。令牌仅在内存中使用，不写入仓库、命令行参数、URL、日志或回复。
2. 用 `GET /user` 和请求头 `Authorization: token <令牌>` 核验发布账号。遇到 `401` 时查看脱敏错误，若为 `Access token is expired`，提示用户更新有效期，重新验证后继续补传。遇到 `403` 检查仓库写权限和令牌授权范围。不要要求用户在聊天中粘贴令牌。
3. `GET <releases>/tags/<tag>` 查询发行版。已存在时核对仓库、标签和目标提交，复用返回的数字 `id`。确认不存在时才 `POST <releases>`，表单字段为 `access_token`、`tag_name=<tag>`、`target_commitish=<sha>`、`name`、`body`、`prerelease=false`。提交不符时停止写入，保留现有发行版。
4. 按文件名检查 `assets`，对每个缺失文件调用一次 `POST <releases>/<id>/attach_files`。使用 `multipart/form-data`，文本字段为 `access_token`，二进制字段为 `file`，携带原始文件名及 `application/octet-stream`。仅向 Gitee 官方 API 发送令牌，不向重定向地址转发凭据。
5. 上传超时或部分成功时，重新查询发行版，只重试缺失的附件。保留同名附件并校验内容，摘要不一致时报告冲突，不自动删除或覆盖。Gitee 自动生成的源码压缩包和正文中的 GitHub 链接都不算安装附件。

## 发布后验证

- 确认两端版本已公开、标签正确、四个附件齐全。逐一比对 GitHub 附件的 `digest` 与本地 SHA-256，缺少摘要时下载回验。Gitee 使用各附件的 `browser_download_url` **不带令牌公开下载**，逐个计算 SHA-256 并与本地文件比较。
- 汇报提交、标签、双端发行页、安装包下载地址和校验结果。若有未完成的上传、校验或 CI，明确说明，不能仅凭标签推送或发行页创建成功就宣称发布完成。
