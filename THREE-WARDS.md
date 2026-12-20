# 灰港 · 三街灯火 | Greyhaven · Three Wards

**0.11.0 · Windows x64 · 简体中文 / English**

## 第一次走这三条街

完整解压后双击 **Chinese.cmd**。选择三日调查，在案头按 **F** 验信，跟随邮差或按 **C** 等候交接，按 **B** 决定投递时刻。如果改为上午十点，封袋后可按 **M** 到东街三号，**Q** 对准诺亚，**E** 讨论如何送信。投递回执落定后，先听完来访者的来意。轮值官的街区图在 **I**，也可以从 **M** 地图或 **J** 手记打开。

| 你想做的事 | 从哪里开始 |
| --- | --- |
| 弄清三号住了谁 | 先到东街三号正门，绕过街角再叩后巷送煤门。两扇门通同一户。敲门声和他人转述不能直接证明谁在屋里。 |
| 帮邻居挪一次取水时间 | 第一天回执落定后，读洗衣院水柱的便条。接下以后，按 **J** 查还差谁同意。早点去，交件和敲门各用一分钟。 |
| 找到楼上的人 | 梨市钟表铺的两只门铃通向不同住户。旅店在鱼盐铺边。外梯从街面通到二楼平台，走到门前按 **F** 开门。 |
| 留话给网房掌柜 | 到北堤十六号的夹信框留条。头两天中午前投，当天 12:30 后到网房寄宿屋取回条。第一天下午留的便条要到第二天才会送达。 |
| 找下了班的船匠 | 北堤长桌收工后，留意桌上的修船单。人回到东街后可以再去敲门。 |
| 看一次选择的结果 | 留意北堤汤摊的蓝碗。第一天 16:30 前决定谁领汤，傍晚回去问。也可第二天回水柱看新的次序。 |

**I** 选择街区和门牌。按 **标出步行路线** 后回到街面，**Q** 转向，**WASD** 行走，鼠标转头。选 **按时赶路** 会按路线推进时钟。**F** 查门牌、敲门或看便条，**E** 面向近处的居民说话。**N** 可按实际路程回住处。**Esc** 打开暂停和存读档，**F2** 在主菜单或暂停时切换中英文。

三户都要照看自己家里的人。带齐本人同意条，第一天 21:00 前投入梨市钟表铺的蓝匣。缺签交件会被退回，当天不能重办。按 **C** 留意时间，第二天 06:56 后回到水柱或四号家门口查看结果。睡过清晨仍能核对。错过这件事会改变家务安排，调查可继续。换班不消耗余墨，也不会自动补齐主案证据。

## Your first walk

Extract everything and open **English.cmd**. Start the three-day investigation. Inspect the letter with **F**, follow Noah or wait with **C**, then compare the delivery records with **B**. If you chose 10:00, go to East Street after sealing with **M**. Turn to Noah with **Q** and talk with **E**. Once the receipt is in, hear your visitor out. Open the ward directory with **I**, the map with **M** or the journal with **J**.

- **East Street**. Compare the front ring and coal door at No. 3. Listen before deciding who was home. Read the note at the wash yard pump after the delivery. Check the journal for the people who must agree to tomorrow’s swap.
- **Pear Market**. The two watchmaker’s bells reach different households. The guest room is up the outside stairs by the salt shop. Walk to the landing and press **F** to unlock it.
- **Old Quay**. Leave a note at No. 16 before noon on either of the first two days. Check the Net Loft after 12:30. A note left on the first afternoon will go the next day. Ask at the shipwrights’ bench. The repair slip tells you where to find Hurst after work. Visit the soup stall before 16:30 on day one, decide who gets the blue bowl and check again that evening.

Select a door and choose **Show walking route**. Use **Q** to turn, **WASD** to walk and the mouse to look around. **Travel** shows the duration and arrival in advance. Inspect with **F** and face a nearby resident to speak with **E**. **N** lists travel times to lodgings. Use **Esc** to save or load, **F2** on the title and pause menus for language.

Take both signed slips to the blue box below the watchmaker before 21:00 on day one. Knocking and filing each take a minute. Filing with a signature missing ends that day’s application. Check the pump or No. 4 after 06:56 on day two, even if you slept through the rota. This optional errand changes the households’ routines. It costs no ink and awards no automatic hearing evidence.

## 范围与存档 | Scope and saves

三片住区共 393 户、1,684 人的日程用于统计，街上另选 30 名有生活路线的居民，并接入部分关键人物的行程。19 处可选目的地包含门前、摊位和楼梯。多数住户在门前接待。街区交互用于前三日的 3D 调查，后续 27 日在书页里继续。无需联网或密钥。新版本建议解压到单独目录，保留旧目录和存档。请勿把私人存档或密钥上传到仓库。

The three districts use a three-day calendar of 1,684 residents in 393 households for aggregates. Thirty selected residents have individual street routines alongside timed movements for key characters. The directory lists 19 destinations, including stalls, stairs and doorsteps. Most private homes receive visitors at the threshold. This expansion belongs to the first three 3D days. The remaining 27 days continue in the book. Offline play needs no key. Use a fresh folder, retain older saves in their original directory and keep local data private.

## 源码版 | Source edition

See [RUN.md](RUN.md) for setup and [LICENSE.md](LICENSE.md) for the license map. Use Node 24 on Windows x64. Run `npm ci --ignore-scripts --no-audit --no-fund`. For play and client tests, place both official Godot 4.5.1 Windows x64 executables in `tools/godot451/`, retaining their standard names.

- `node --test tests/wards.test.mjs` checks the calendar, route geometry, consequences and save migration.
- `node tools/check-lamplight.mjs wards wards_en quiet errand doors` uses a loopback service on port 47929 and fresh in-memory slots. Add `--render` for screenshots.
- `tools\godot451\Godot_v4.5.1-stable_win64_console.exe --headless --path godot --script res://town09/lane_survey.gd` compares the street grid to the 3D geometry. After deliberately changing the terrain or collision, append `-- --bake` to rebuild the grid, then check again.
- `npm test` runs the offline test suite. No real API calls are required.
