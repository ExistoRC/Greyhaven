# 灰港 · SubQ 现场试验工具

参见[开发结论](../../docs/AI推演/SubQ现场实测.md)和[逐项成绩](../../docs/AI推演/现场试验逐项成绩.md)。本目录为独立试验，不是游戏启动项。所有命令都在 Greyhaven 根目录运行，使用本机 Node 24。

## 只读复核

随源码发布的十五道跨卷试验已附[脱敏答卷](evidence-receipts.json)。从 Greyhaven 根目录运行下列命令即可重算，使用 Node 24，无需凭证、网络、数据库或私有试验目录。详见[证据与限制](../../docs/冲刺交付/Savant证据.md)。

```powershell
node experiments/subq-field/replay-public.mjs
node experiments/subq-field/replay-public.mjs --show L04-all
```

## 持有原始记录时复核其余批次

```powershell
node experiments/subq-field/audit.mjs
node experiments/greyhaven-v1/pilot-check.mjs audit data/subq-field-1218/pilot.jsonl
node --test tests/*.test.mjs experiments/subq-field/*.test.mjs
node experiments/greyhaven-v1/engine-check.mjs
```

`audit.mjs` 以现有题库逐题重建正文，比较采集指纹，原始答卷保留在 [data/subq-field-1218](../../data/subq-field-1218/) 中。该目录按工程原约定不进 Git。缺少记录的其他机器可运行上文的十五道题和离线用例测试。显式添加 `--write` 会用完整记录重建逐项成绩 Markdown。复核不调用模型。旧版 P0 的 inputHash 为一题输入的散列，采集器 hash 为整份 HTTP 请求正文的散列，二者口径不同。P0 的原始十二题 ID、输入与顺序均可在 [旧登记表](../greyhaven-v1/lock.json)核对。

## 可重复的试验顺序

下列命令默认离线检查。运行次日分支和证据约束试验前，需要本轮两次合规陪查提议。只有追加 `--live` 时才允许调模型。已采集的同一组同一题自动跳过。不要删除原始记录来重抽首答。修改问题或进行独立新一轮采集时应使用另一个批次目录并保留新的计划。

```powershell
node experiments/subq-field/pilot.mjs
node experiments/subq-field/decisions.mjs main
node experiments/subq-field/router.mjs
node experiments/subq-field/follow.mjs
node experiments/subq-field/guard.mjs
node experiments/subq-field/bound.mjs
node experiments/subq-field/evidence.mjs
node experiments/subq-field/decisions.mjs repeat
```

- **pilot** 使用旧版 P0 公开题及原计分器，文本首答。不修复被拒答案。收到 3A 的空信封引用时，仍依旧版标准判错。校准失败后做的其他实验仅用于定位风险。
- **main、repeat** 每个角色或机构每次只收到一份虚构情境。候选项换成匿名字母，题内顺序由固定种子生成。模型给一个选择和一句对外表述。只有选项参与第一层机器判分。20 题复测使用第二个排序种子，E01、E09、E10 三题恰好保持原顺序。匿名代码还原后再比较。
- **router** 复用 `tests/dialogue-prompts.json`，每种语言一份请求，含 10 条改述与 6 条对照。对照语料从 `tests/intent.test.mjs` 已有例句取出。只含菜单和问句，没有个人记忆或本地评分，既不执行输入也不把整包送给某个角色。
- **follow** 核验 N01、N02 的真实答卷。使用选项代号和本地已核定的动作解释生成提议。玩家确认是模拟干预。调用真实轮值规则，仅在内存中推进到次日。模型回答次晨本人能确认什么。
- **guard、bound** 对同一记录测试凭证约束。第一组仍让模型回答证据编号。第二组按去重后的 6 种视角，在引擎内预绑定凭证，再让模型选择是否表态。两组均为看到初测后增设的诊断。
- **evidence** 为单卷 46 件的合成听议测试。5 个问题每题三种条件，共 15 条独立请求。评价结论、是否引用实存页及预设核心页面覆盖。引用完整度只按编号检查，仍需逐句核对。

## 联网与记录

[传输程序](transport.mjs)只向 `https://api.subq.ai/v1/responses` 提交虚构测试材料，密钥从进程的 SUBQ_API_KEY 取得。握手可重试，已发 HTTP 请求不重试。不续接响应 ID，不传游戏存档、项目源码、评分备注或上一次原始回答。根据[官方端点说明](https://docs.subq.ai/endpoints/responses-api/)，不续接并不表示远端不保存调用，勿将真实玩家日志加入材料。

[批次采集](batch.mjs)在发出前登记散列，每个答卷另存最终文本、服务状态、时间和返回的用量。发现未决发送标记会停下，以免重复计费。超过 180 秒结束当条。模型拒绝、错误、漏答、超时均保留。并发主队列至多 7，次日对照队列至多 3。主批次启动时对已记录用量和任务数设有检查，执行中仍可能有尚未结算的并发请求，不能将检查值当作计费硬上限。每次只分派本文件列出的固定题库。

本批次不包含 4M 压力试验、正式盲评、全镇多日连续执行或玩家授权改动。
