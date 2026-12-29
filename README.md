# 中国不眠之夜 · China After Dark

[打开中国不眠之夜，敲窗读故事](https://china-after-dark.pages.dev/) · [杭州的夜](https://china-after-dark.pages.dev/city/330100/) · [上海的夜](https://china-after-dark.pages.dev/city/310100/)

一个使用原生 Canvas 绘制的像素夜景故事网站。访客可以匿名投稿，在相近的时刻遇见另一座城，或把喜欢的夜晚存成明信片。每一扇公开的窗都经过人工审核。

[产品方案与验收标准](docs/product.md) · [数据大盘与统计口径](docs/audience.md)

![上海的不眠之夜](preview.png)

## 玩法与范围

- 点「城市漫游」或「换座城」，按中文、全拼、首字母搜索，也可按地区浏览。城市地址可以直接收藏，例如 `/city/310100/` 进入上海。已收藏的 `#city/310100` 链接仍可使用。
- 在全国夜景中打开一扇窗，点故事里的城市名即可进入当地。选定城市后，随机敲窗、下一扇窗和进度都限定在本城。优先看未读，只有一篇时会明确提示去另一座城或全国页继续。通过故事 ID 记录阅读进度，从全国和本城打开同一篇只计一次。
- 「平行夜晚」会有意切换城市，按一天内的时刻寻找其他城市的故事，考虑跨零点的时差，优先避免来回跳转。这里比较的是作者填写的时间，不表示双方同时在线。
- 没有公开故事的城市会邀请访客点亮第一扇窗。写作时可更换城市或不标注城市。页面不请求设备定位。保存明信片和下载草稿只在本机完成。
- 上海、重庆、杭州、北京、成都、广州有独立的像素地标与配色，其他地点使用共用的夜景画风。地点目录是阅读索引，含地级市、县级市、州、地区等，不是最新行政区划的权威清单。

## 故事互动与回访

- 敲开一扇窗后可以留灯，或读下一扇窗。点「•••」可收藏、保存明信片、遇见平行夜晚。带投票的故事在选定答案后展示票数和比例。每个匿名浏览器标识对同一篇故事各留一次灯、投一次票。
- 写一句话就能预览。地点和时间可以修改，还可以展开换房间、添加投票或后续。
- 投稿可同时提交一篇后续。作者也能在原稿公开后，使用投稿码补写后续。后台分别审核原稿和后续。原稿下架时，后续一起从公开页消失。
- 「我的夜晚」分为「我的投稿」和「收藏」。本机保存最近 30 份投稿码，点开投稿可以查审核进度和留灯数。收藏的故事有新后续时会有提醒。换设备前可复制投稿码，再通过「找回以前的投稿」打开。旧版回访凭证可以当作投稿码继续使用。服务端只保留投稿码的摘要。
- 每日问题按北京时间切换，默认轮换预设题目。管理员可在审核台安排指定日期的问题。已有回答的日期保留原题。公开回答可以按故事城市打开。普通故事与每日问题稿件使用同一条审核队列，并可按类型筛选。

## 数据大盘

- 在 `/admin/#stats` 登录查看当天日活、打开第二篇的人数及比例、完成投稿的人数及比例、次日回访。可以切换近 7 天和 30 天，选择日期查看阅读与投稿路径，并导出汇总 CSV。
- 北京时间每天按匿名浏览器去重。回访人数取所选日期与上一日活跃浏览器的交集。启用前的数据留空。原稿实收篇数单独计算。
- 「我的夜晚 → 匿名统计」可关闭统计。页面遵循 GPC、DNT，存储不可用时不参与统计。同一标签页中未寄出的原稿可在刷新后恢复，清除或送审后移除。

## 两种构建

| 用途 | 命令 | 输出 |
| --- | --- | --- |
| 离线体验 | `node build.mjs` | `demo/index.html`，可直接双击，50 则虚构故事分布在 18 座城 |
| Cloudflare Pages | `node build.mjs --live` | `dist/`，真实投稿通过根目录的 Pages Functions 接入 D1 |

离线样稿不联网，也不能把草稿发到正式站。正式版没有预置故事，首次部署看到空楼是正常的。请勿把用户投稿或任何密钥提交到 GitHub。

## 城市导读与搜索

正式构建会生成全国首页、各城市的独立 HTML、`robots.txt`、`sitemap.xml` 和 404 页。城市导读支持关闭 JavaScript 后阅读，敲窗和投稿仍需开启 JavaScript。修改 `search-pages.mjs` 中的城市导读即可同步更新城市入口、页面标题、摘要与站点地图。暂时没有导读的城市仍可在「城市漫游」中访问。

导读是单独撰写的内容。不要把用户投稿复制到导读里。站点地图只列公开页面，不含投稿码、礼物地址、接口或后台。自行部署时，在生产环境的构建变量和 Functions 运行环境中都设置 `SITE_ORIGIN`，让规范网址和分享图使用自己的域名。默认构建域名为 `https://china-after-dark.pages.dev`。

## 在 Cloudflare 上配置正式站

1. 将仓库根目录连接到 [Cloudflare Pages 的 Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/)。保留 `search-pages.mjs`、`functions/`、`server/`、`src/`、`rooms/`、`cities.js` 和构建文件。使用 Node.js 24，保持安装依赖开启。构建命令填 `node build.mjs --live`，输出目录填 `dist`。单独上传静态目录不会提供投稿接口。参阅 [Pages Functions 路由](https://developers.cloudflare.com/pages/functions/routing/)。
2. 在 Cloudflare 中创建 D1 数据库，在数据库控制台依次执行 `schema.sql`、`migrations/0002-night-interactions.sql` 、`migrations/0003-audience.sql` 、`migrations/0004-gifts-and-support.sql` 和 `migrations/0005-night-shop.sql`。已有数据库只需在发布前执行尚未应用的迁移。迁移新增互动、统计相关表及索引，保留旧故事与审核状态。在 Pages 项目的设置中为生产环境添加名称为 `DB` 的 [D1 绑定](https://developers.cloudflare.com/pages/functions/bindings/)。预览部署应使用单独的库和凭证，或不绑定资源。
3. 配置正式域名，创建 [Turnstile 组件](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)，把正式主机名加入允许列表。在下表对应的运行时变量中填写公开站点密钥和私密的服务端密钥。[服务端验证](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)还会检查主机名和动作。
4. 选择下面的一种管理方式。未配置时，管理接口拒绝所有访问。
   - 单人审核可在本地运行 `node admin-key.mjs ../admin.key.txt`。这个命令把随机密钥写到仓库外的文件，终端只输出 SHA-256 摘要。将摘要设为 `ADMIN_TOKEN_SHA256`，登录时在正式域名的 `/admin/` 输入文件里的原始密钥。请妥善保管文件，任何持有者都有审核权。退出或刷新后需重新登录。要更换密钥，生成新文件，替换线上摘要并重新部署。
   - 多人审核可在 [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) 创建一个自托管应用，保护同一正式域名下的 `/admin` 和所有下级路径（包括 `/admin/` 与 `/admin/api`）。确保使用同一个应用的 AUD。仅允许指定的审核员邮箱登录。管理接口会独立[验证 Access 身份令牌](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)。
5. 在 Pages 的生产环境中设置以下变量并重新部署。设置任何一个 Access 变量均会关闭密钥登录。

| 运行时变量 | 填写内容 |
| --- | --- |
| SITE_ORIGIN | 站点源地址，例如 `https://night.example.com`，结尾不带斜线 |
| TURNSTILE_SITEKEY | 站点公钥 |
| TURNSTILE_SECRET | 服务端密钥，按 Secret 保存 |
| ADMIN_TOKEN_SHA256 | 仅单人密钥模式使用，保存 64 位十六进制摘要，类型为 Secret |
| TEAM_DOMAIN | 仅 Access 模式使用，填写 Access 团队域名，例如 `https://example.cloudflareaccess.com`，结尾不带斜线 |
| POLICY_AUD | 仅 Access 模式使用，填写上述 Access 管理应用的 Audience 标签 |
| REPO_URL | 可选的构建变量，默认指向本仓库。分叉项目可改成自己的 GitHub 链接或设为空字符串隐藏入口 |

## 并行访问入口

`ninewindows.pages.dev` 由独立的 Pages 项目提供，读取原站的页面和公开接口。两个域名共用故事、审核和 Turnstile 配置。小店、订单找回、审核后台和支付宝回调使用 `china-after-dark.pages.dev`。现有页面及分享链接继续有效，浏览器收藏和草稿按域名保存在本机。搜索引擎规范网址仍使用原域名。

主站通过 GitHub 自动部署。只有 `alias/` 或 `server/site-entry.js` 的转发配置变更时，才需要重新部署并行入口。

```sh
pnpm dlx wrangler pages deploy alias --project-name ninewindows --branch main
```

## 上线验收

- 新开无痕窗口确认 `/admin/` 需要管理员身份。进入一座城市，选择「写下今夜」，预览后完成验证，再点「匿名投稿」。
- 另一浏览器刷新首页和城市页。待审稿不能出现在两个页面及其计数里。审核员进入 `/admin/` 通过该故事后，刷新两个页面应各看到一次。下架后再次刷新，确认故事不再显示。
- 选择「不显示城市」投稿，审核通过后只应在全国页看到，不能从平行夜晚或城市入口定位到它。
- 试用前确定审核与数据保留规则。当前下架和拒绝只变更状态，内容仍留在 D1。作者没有自助删除入口。应用表不保存 IP、邮箱或设备指纹，使用第三方验证和网络服务仍涉及网络请求。请告知访客勿在正文中留下可识别信息。
- 正式版首次打开或刷新时按每批 200 条拉取所有公开故事，再在本地切换城市。亮灯数表示公开故事总量。阅读量上升后，可将城市查询和匹配迁移到服务端。从后台切回时，载入已超过三分钟或跨日的页面会更新内容，阅读和写作中的弹窗关闭后才会更新。也可以主动刷新。

## 开发与测试

在 Node.js 24 环境执行以下命令。

```sh
pnpm install --frozen-lockfile
node --test tests/*.test.mjs
node build.mjs
node build.mjs --live
```

测试通过内存 SQLite 运行建表脚本和 SQL，使用模拟的 Turnstile 响应、随机密钥校验和测试身份令牌检查审批、权限、城市字段、下架与分页。没有连接真实的 Cloudflare 账号。

- `src/atlas.js` 管理路由、选城、搜索与跨城匹配。
- `src/art.js`、`src/city.js`、`src/landmarks.js` 绘制房间、楼房和地标。
- `src/app.js`、`src/live.js` 和 `src/interactions.js` 管理读写、明信片、互动和回访。
- `functions/api/stories.js` 仅返回已通过的故事。投稿默认进入待审核队列。用户提交的城市名和审核状态不会直接写入数据库，城市 ID 要经过目录校验。
- `src/admin.html`、`functions/admin/api.js` 提供故事与后续审核、拒绝、下架、恢复及每日问题排期。
- `src/audience.js`、`server/audience.js` 和 `functions/api/activity.js` 负责匿名统计，`src/admin-report.*` 实现数据大盘。
- `rooms/` 仅存放离线示例。

代码和示例采用 [MIT 许可证](LICENSE)。城市索引基于 [Vant Area Data](https://github.com/youzan/vant/tree/main/packages/vant-area-data) 的 `@vant/area-data` 2.2.0，做了地点筛选、简称整理与拼音索引。保留[上游许可](LICENSE-vant)。新增的访客故事不随源代码分发。

### 赠送窗与赞赏

「送你一扇窗」免费生成 24 小时有效的链接。拿到链接的人可以看留言，留言不会出现在全国或城市故事列表中。赠送者可以在生成链接的浏览器里打开链接并提前熄灯。创建赠送窗使用现有 Turnstile 站点，独立验证 `create_gift` 场景。

在审核后台的「赞赏设置」上传自己的收款码并保存，即可开启赞赏入口。移除图片会关闭入口。网站通过图片展示收款方提供的二维码。大盘的「分享效果」统计按日去重的赠送者、分享操作、收件来访和估算的首次来访，支持 7 天、30 天及 CSV 导出。


### 夜晚小店与支付宝

审核后台的「小店与订单」分别设置两种商品的人民币价格，留空可下架单款。每笔订单保存创建时的价格。城市限定数字收藏是一张按城市绘制的 PNG，专属窗可选择九种窗景并留言，生成后 30 天有效。订单在本机保存，换设备用订单找回码查询。

在支付宝开放平台使用与商家签约关联的自研应用，确认应用已开通电脑网站支付或手机网站支付。本店使用普通公钥模式和 RSA2。在 Cloudflare Pages 的**生产环境**配置下列变量，随后重新部署。

| 名称 | 值 |
| --- | --- |
| `ALIPAY_APP_ID` | 自研应用 AppID |
| `ALIPAY_SELLER_ID` | 该应用对应的收款商户 PID |
| `ALIPAY_CHANNELS` | 已开通的渠道。电脑网站支付用 `desktop`，手机网站支付用 `wap`，两项都已开通时填 `desktop,wap` |
| `ALIPAY_APP_PRIVATE_KEY` | 应用 RSA2 私钥，PKCS#8 PEM 或 Base64 DER，保存为 Secret |
| `ALIPAY_PUBLIC_KEY` | 支付宝公钥，SPKI PEM 或 Base64 DER，保存为 Secret |

支付宝支付请求使用当前正式站的 `/api/alipay-notify` 作为异步通知地址。回跳页只查询订单状态。异步通知通过验签并匹配应用、收款商户、商户订单号和金额后才确认付款。重复通知不会生成额外的商品。全额退款或关闭通知会关闭订单，关闭后不能再下载收藏或打开专属窗链接。已下载的图片无法收回。退款操作由商家在支付宝后台处理。

配置完成后，在「小店与订单」保存价格及公开售后联系方式，再开启下单。先在真实收银台验证一笔获授权的付款与发货。申请调整收款额度时，使用正式网站的首页、商品和站内付款页实际截图，并按商户平台要求提供材料。

- [支付宝电脑网站支付快速接入](https://s.apifox.cn/apidoc/docs-site/3618910/doc-3271411)
- [支付宝异步通知说明](https://s.apifox.cn/apidoc/docs-site/3618910/doc-3272011)
