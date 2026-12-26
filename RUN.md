# Greyhaven · Old Friends · 旧交 · 0.15.0

[Old Friends · 旧交](OLD-FRIENDS.md)　·　[Second Voice · 第二声](SECOND-VOICE.md)　·　[First Watch · 第一班轮值](FIRST-WATCH.md)　·　[Footsteps guide · 口信与脚步](FOOTSTEPS.md)　·　[Three Wards guide](THREE-WARDS.md) · [三街灯火试玩指引](THREE-WARDS.md)

Begin a new three-day case. **F** inspects the letter. **R** explains your duties, **J** tracks inquiries and **G** lists requests. **B** shows changes to the book. **M** and **I** locate tasks and doors, **T** finds people, **C** shows deadlines and **N** arranges rest. After the receipt, **G** offers **Who Clears the Last Table?** See **J → People & Promises** to read both accounts. **Z** follows Second Voice. **F8** in the pause menu cycles graphics quality.

新开三日调查。桌边按 **F** 验信。**R** 看值房公务，**J** 查手记，**G** 看民间委托，**B** 看可改的篇章。**M** 查任务地点，**I** 找门牌，**T** 找人，**C** 看时限，**N** 安排休息。拿到投递回执后，按 **G** 接下《谁来收最后一张桌？》，按 **J → 人物往来** 对读原话。按 **Z** 追查第二声。暂停菜单按 **F8** 切换画质。

Read [Lamplight](LAMPLIGHT.md) for the new lodgings, sleep, private studies and sorting yard controls. 灯下手记版新增操作见 [双语试玩说明](LAMPLIGHT.md)。

Launch English.cmd for English or Chinese.cmd for Simplified Chinese. Press F2 on the main menu to change the saved language. Play.cmd starts in your system language on first use (Chinese for zh locales, English otherwise). Both languages use the same saves. To launch the book or council directly in English, run npm run month -- --en or npm run shift -- --en. Use --zh for Chinese.

Run npm run cast after installing Godot to prepare 220 models for rapid travel. GODOT_BIN can point to a local Godot 4.5.1 executable. Without the cache, models are generated on demand. See SECOND-VOICE.md.
For optional live play, choose Model settings from the title or pause menu. Select SubQ or an OpenAI-compatible service for dialogue. Test the connection or choose a storage option. Review online play opens the separate consent screen. See QUICKSTART.md for details.

Month.cmd or npm run month opens the sequel selector. Choose a sample to start on November 1. You can also open the book from the final hearing in Play.cmd. Sample saves and the player’s own history remain separate.

Play.cmd or npm start opens the full three-day case (04). Shift.cmd or npm run shift opens the day-three shift experiment in case B (09). Use the 09A, 09B and 09C launchers in rehearsals for alternate histories. After installing dependencies, npm run council regrades the recorded decisions offline.

Source edition for Windows x64. Install Node 24, then run npm ci --ignore-scripts --no-audit --no-fund. Place the official Godot 4.5.1 binary at tools/godot451/Godot_v4.5.1-stable_win64.exe and double-click Play.cmd. This edition uses the in-engine sound effects with no external soundtrack.

Use a writable directory. The launcher opens a local service at 127.0.0.1:47847. Close any other Greyhaven 04 service before switching folders. It creates its own data directory on launch. Start with a new save in this copy.

The standalone game uses world/release-memory.mjs for the three-day story. It checks known recipients, confirmed records, direct quotations, chronology and branch identity. Its offstage priorities are specific to the demo. The authoring environment is excluded. Do not transfer saves between the two engines.

Node 24 can replay the redacted evidence exercise without a server, API key, npm installation or model request. Run node experiments/subq-field/replay-public.mjs. The package does not include live request logs, watch-grid result sets or private databases. Grid analysis tools require your own runs. Tests use local fixtures.

See the upstream Godot and Node.js projects for third-party license notices. This source bundle does not grant rights to original recordings or to unrelated private projects.
