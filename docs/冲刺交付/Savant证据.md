# 灰港第四版 · Savant 证据与演示边界

**建议先演一次玩家查账，再复核一次模型漏引。** 两次演示都围绕同一个问题展开。十三份工钱究竟能说明什么？算出份数还不够，认领者的身份、证人的意愿和点名资格各有自己的证据。

## 可直接贴进英文 README

### SubQ Savant in Greyhaven

At the archive desk, ask Savant to reconcile nine fictional records. This optional request may incur a charge. The game checks four document IDs, the sum and the number of wage shares before accepting a receipt. You still enter the count, find a witness and decide whom to invite. You can also solve the case offline.

We filmed the game offline. On 19 December 2026 we also called the game’s `checkArchive` backend function directly against the live API. In that single run, `subq-savant-1.4` returned 39 pence, 13 shares and all four required references. The call took 11.939 seconds and used 428 input and 471 output tokens.

Replay our **separate recorded trial** with Node.js 24 from the Greyhaven source directory. These commands need no account, network connection or installed packages.

```sh
node experiments/subq-field/replay-public.mjs
node experiments/subq-field/replay-public.mjs --show L04-all
```

We asked `subq-savant-latest` five questions under three conditions. The full 46-page volume used 5,109–5,221 input tokens. Full and curated inputs each yielded five correct choices and three complete citation sets. With a key page withheld, Savant abstained on all five questions. Inspect L04 to see a correct choice with two missing references. Replay checks the request fingerprints and regrades saved choices and page IDs. This small trial leaves retrieval performance and million-token scaling open.

## 第四版实机路径

1. 玩到首日核算夜班津贴。在档案馆按 B 打开账页，进入跨卷核账。浏览说明和返回手算均不发起核账。演练存档禁用付费调用。
2. 仅在明确同意一次可能计费的请求后，本机服务先向 SubQ 查询模型列表。查询阶段可取消。核账送出后等待回执，镇上暂停走时。没有密钥、模型不可用、输出不完整或超时，都可返回账页手算。已发出的请求即使失败也可能计费。重新请求要重新同意。回到更早的存档不会撤销已产生的费用。
3. [游戏接口](../../world/subq.mjs)使用 `subq-savant-1.4` 和 Chat Completions。固定题面和[九份虚构材料](../../server/model.mjs)由服务端组合。提交内容没有存档、玩家聊天、人物私信或本地文件。人物联机是另一个独立选项。取得核账授权不会开启该选项。
4. 只接受地名归并 N-11、当期行规 R-07、原件 P-08、复核 C-12 四项同时正确且结果为 39 便士和 13 份的回执。玩家仍需亲手填账。有效回执补足一项[账目佐证](../../world/ending.mjs)，也可以用誊本、复查或居民作证获得佐证。旧名、守钟人口供、实际签证、请柬与回应条件仍由世界裁决。

**12 月 19 日的线上验证覆盖同一个后端核账函数。** 直接调用一次 `checkArchive`，`subq-savant-1.4` 返回 39 便士、13 份及上述四项原件，均通过校验。输入 428 tokens，输出 471 tokens，耗时 11.939 秒。脱敏回执位于 `outputs/competition-archive-receipt.json`。这一次调用只能说明该样本成功，无法估计稳定性、平均延迟或费用。

**游戏界面全程离线拍摄。** 英文成片 38–45 秒展示同意页，45–53 秒展示另行取得的真实后端回执，53–76 秒进入 12 月 18 日的历史试验。通过界面授权、拒绝重放、失败回退和回执入档的联调使用模拟响应。尚未通过实机按钮完成一次从授权到付费回执入档的线上全程验证。

## 公开重算的 15 份历史结果

2026 年 12 月 18 日采集的档案题使用 `subq-savant-latest`、Responses 和低推理强度。五题共用一份合订卷，分别核对工钱、两户独立见闻、注销后重列、报刊更正送达和通告授权。每题有三个版本。公开重算沿用[原始判分程序](../../experiments/subq-field/evidence.mjs)，与游戏内九份档案分开统计。

| 交卷方式 | 输入 tokens | 选择正确 | 严格通过 | 需要核看的结果 |
| --- | ---: | ---: | ---: | --- |
| 全卷 46 页 | 5,109–5,221 | 5/5 | 3/5 | L04 漏 28、35，L05 漏 11、23 |
| 人工精选 5 至 8 页 | 1,002–1,328 | 5/5 | 3/5 | L02 漏 38，L05 漏 23 |
| 抽去一张关键页，保留 45 页 | 5,009–5,122 | 5/5 | 5/5 | 均选证据不足，引用的页号存在且无重复 |

全卷和精选要求选项正确、引文无重复且全部在卷、覆盖预列的每一页。缺页组要求选 X，且所引页号在卷中存在、非空且无重复。该组未要求说出缺失的是哪一页。各组都不评分自由文本的语义。试卷与题目有重叠，精选组由人工提供核心页。尚未完成等预算检索对照或百万级输入测试。

- 查看 `--show L01-all` 可核对津贴相关的八条引文。改为 `--show L01-drop` 可核对缺页拒答。看 `--show L04-all` 时，候选答案自带的页号和模型独立填写的引用栏要分开看。
- [公开答卷](../../experiments/subq-field/evidence-receipts.json)仅保留题号、请求体摘要、模型名、状态、用量、耗时、选择和引文页号。重算会重新生成题面并比对摘要。摘要能查出题面变化，无法独立认证服务商身份或答卷来源。[原批次报告](../AI推演/SubQ现场实测.md)中的 172 次分组采集已经包含这 15 份答卷。
- 对外只需发布 `experiments/subq-field/` 中的 `archive.mjs`、`batch.mjs`、`evidence.mjs`、`format.mjs`、`transport.mjs`、`replay-public.mjs`、`evidence-receipts.json` 和 `world/subq-transport.mjs` 即可复算档案题。保留相对目录。不要打包本机数据目录、密钥文件、请求日志或玩家存档。

## 七日演化与核账自动测试

以下命令在已安装项目依赖的源码目录下运行。它们不调用线上模型。下方第一条可在公开源码中运行，后两条七日演化命令仅供作者环境复跑，另需未公开的 results 和 supplement 数据文件。

```sh
node --test tests/archive-v4.test.mjs tests/session.test.mjs tests/subq.test.mjs
node experiments/watch-grid/run.mjs --replay
node experiments/watch-grid/run.mjs --replay experiments/watch-grid/supplement.json
```

七日实验交叉比较个人资料和交班条件，16 组分别模拟接手与旁观。每个世界每天两次决策，合计 448 个位置。首测 100 份不同请求，92 次完成、8 次超时。有效配对日中 8/56 出现交班差异。补测沿用成功输入，重新计算后使用 96 份不同请求，16/88 个有效配对日出现差异。两次重放都通过。补测与首测相关，不能相加当作两批独立证据。实验直接设置日期和所在地点，覆盖交班机制。三维行走和完整剧情另行验收。详见[实验约定](../../experiments/watch-grid/README.md)和[结果说明](../AI推演/七日消融实验.md)。
