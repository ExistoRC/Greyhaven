# 灰港 · 第一班轮值　0.13.0

## 维尔的第一件公务

早上九点二十一分。有人给十三年前就已经去世的托马斯寄了信。你亲手替他扶过棺。现在退件 413 就在你的案头。

选三日调查，先在桌边按 **F**。轮值官可以检查外封、对照邮局的副联、记录谁接过信。拆信要经过家属同意。**R → 职责与签字** 随时能重读林的交班簿。

- **不知该做什么**时，R 看谁在等你，J 看自己答应了什么。选中一项后点「为我指路」，回街上按 **Q**。追踪随时能取消，承诺仍然有效。
- **等人**可以用 C。看看接下来谁会收班，算上走路和办理的时间。有人会等你，没人会一直等。拨表前可以先在 Esc 菜单手动存一份。
- **想改一个事实**时，等副联送到，辨认有问题的那一联。按 B 看维尔有什么依据、要花多少墨和时间。让投递提早，仍由玛莎自己决定是否开门。
- **来不及见面**时，离馆前在 R 或 N 安排接待。林能接待来查公账的家属，露丝只能收下封件。错过约见可以回 R 看补查办法。自行申请用三分钟，十分钟后再花三分钟取件，得在柜台开门时办。补查只能取公开记录。
- **听见传闻**时，按 E 当面问。点人物小传看行迹，追问那人亲眼见了什么。离线提问能识别的说法有限，优先选已有话题。对话不会自动调用付费服务。

| 按键 | 可以解决的问题 |
| --- | --- |
| J 调查手记 | 哪件事是我主动追查的？待办、完成、错过或失败分开记。口信、交接回条和人物记录也能从这里找。 |
| R 值房公务 | 谁来办事、为什么来？签字确认只记经手人。共同签名申请正式复查会用掉全日一个名额。请证人核工资和替林对卷号另算。 |
| G 民间委托 | 街坊有什么难处？答应后转入 J。没答应的请求到期撤下。直接帮人递交材料也可能留下一条调查记录。 |
| B 撰写篇章 | 哪个事实还可以动？已封笔的条目保留结果。黄印代表有人察觉偏移，红印代表有人可能锁定你，灰印代表后果难辨。研究后可能多看出一点。 |
| M 灰港地图 | 要去哪里、还可找谁？岗位、约见、传闻和亲眼见到的地点各有标记。按 I 找具体门牌。赶路按距离计时。 |
| T 俯瞰灰港 | 谁知道这件事？按名字、别名或关联任务找人。回执只能说明纸送到了。没有亲眼看见的行程保留空白。 |
| C 怀表 | 现在出发赶得上吗？翻「约见与往返」看目的地、路程、办事时间和错过的影响。 |
| N 住处与休息 | 何处可以安心研究？先看接待安排和折返余量。闩门做私密研究要选旅店楼上。 |

## 保存与试验

建议保留旧版目录，在这个版本开新一卷。每个独立解压目录各用自己的 data 文件夹。同一目录中英共用存档。换版本前请完全退出游戏。不要将 data 放进公开源码。教学和八个模块适用于本版新开的三日调查。第 4 至 30 日为文字续篇，另有操作方式。

想比较两条路线，可以在第一次落笔前保存。一次按原时投递，一次改早，回到 R 看来的人和能问的事有什么不同。街坊调查和续篇带入见 [口信与脚步](FOOTSTEPS.md)。

---

# Greyhaven · First Watch

At 09:21 a letter for Thomas lies on your desk. You helped carry his coffin thirteen years ago. Why is the post asking you to check return 413 today?

Start a new three-day investigation. Press **F** at the desk. You can inspect the outside, check the postal copies and record who handled the letter. You need the family's permission to break the seal. Use **R → Duties & signatures** to reread Lin's handover.

| Key | When to use it |
| --- | --- |
| J · Case notes | Find your own inquiries and promises, including completed and missed cases. Check messages and receipts. Track a case and use Q on the street. Removing directions leaves your promise intact. |
| R · Office duties | Check who is waiting and why. Signing for a handover confirms custody. Co-signing a formal review uses the day's single place. A wage witness and a routine file check are separate. |
| G · Requests | Accept a local request to move it into J. Unaccepted offers lapse quietly. Handing over evidence in person can also start a record. |
| B · Write a chapter | Compare the postal copies first. Check the evidence, cost and possible effects of an edit. You can change the delivery time. Martha decides whether to answer. Yellow means someone noticed a change, red suggests you could be identified and grey means consequences are obscured. |
| M · Map | Compare appointments, posts, rumours and sightings. I opens the door directory. Travel takes time. |
| T · Overlook | Search by name, alias or related case. A receipt tells you where a document went. A gap in a person's movements stays blank. |
| C · Watch | Check travel, work and deadlines before advancing time. Save from Esc before a choice you want to revisit. |
| N · Lodgings | Check the return trip and desk cover. For private research choose the upstairs room at the inn. |

**Before you leave**, arrange cover in R or N. Lin can take a public inquiry. Ruth can accept a sealed item. If you miss a visitor, check R for a public record search. Allow three minutes to request it, ten for retrieval and three to collect it during office hours. A record cannot recreate a private conversation.

**When you meet someone**, press E. Check their profile and ask how they know what they told you. Suggested topics work offline. Free text has limited offline recognition. Live chat requires separate setup and consent.

**Try two routes.** Save before the first edit. Compare who comes to the office after the original delivery and after an earlier one. For further leads see [Footsteps](FOOTSTEPS.md). Days 4–30 continue in the text edition with separate controls.

Keep older versions in separate folders. Close one copy before opening another. Languages share saves within one folder. Start a new file here and keep the data folder private.

## Local checks

With the Windows runtime and dependencies installed, run `node tools/check-lamplight.mjs first first_en` for the two introductory routes. Add `--render` for screenshots. The check uses a separate local service, temporary saves and offline dialogue. Run `node --test tests/first-watch.test.mjs` in an installed source copy for the case logic.
