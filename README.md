# Greyhaven · The Thirteenth Bell

## Old Friends · 旧交 · 0.15.0

[Old Friends · 旧交](OLD-FRIENDS.md)　·　[Second Voice · 第二声](SECOND-VOICE.md)　·　[First Watch · 第一班轮值](FIRST-WATCH.md)　·　[Footsteps guide · 口信与脚步](FOOTSTEPS.md)　·　[Three Wards guide](THREE-WARDS.md) · [三街灯火试玩指引](THREE-WARDS.md)

Begin a new three-day case. **F** inspects the letter. **R** explains your duties, **J** tracks inquiries and **G** lists requests. **B** shows changes to the book. **M** and **I** locate tasks and doors, **T** finds people, **C** shows deadlines and **N** arranges rest. After the receipt, **G** offers **Who Clears the Last Table?** See **J → People & Promises** to read both accounts. **Z** follows Second Voice. **F8** in the pause menu cycles graphics quality.

新开三日调查。桌边按 **F** 验信。**R** 看值房公务，**J** 查手记，**G** 看民间委托，**B** 看可改的篇章。**M** 查任务地点，**I** 找门牌，**T** 找人，**C** 看时限，**N** 安排休息。拿到投递回执后，按 **G** 接下《谁来收最后一张桌？》，按 **J → 人物往来** 对读原话。按 **Z** 追查第二声。暂停菜单按 **F8** 切换画质。

See [RUN.md](RUN.md) for setup and [THREE-WARDS.md](THREE-WARDS.md) for test commands. 安装与测试见这两份说明。

OpenAI-compatible chat is optional and session-only under **Model settings**. It does not replace SubQ for archive or council requests. **模型与密钥设置** 也提供 OpenAI 兼容交谈，仅本次有效。核档、会商和续篇的联网授权另行处理。

Copyright © 2026 Manflux万象漫流 · [License map](LICENSE.md) · [Third-party credits](THIRD_PARTY.md)

**Two licensing scopes.** The [standalone social simulation database and toolkit](social-core/) and the backend logic identified in the license map are available under [Apache-2.0](LICENSES/Apache-2.0.txt). All rights reserved in the occult systems, art, lore, characters, story and other first-party material outside that scope. You may build, test and play the original demo locally for evaluation.

Before the postman sets out, someone has already signed the return register for the letter he is about to deliver. As the town’s duty archivist, you can change the hour of delivery. You cannot make anyone open the letter, speak on the record or stand beside you at the hearing.

**Spend the first three days in a 3D harbour town, then play the next 27 inside Unfinished Draft (《未定稿》), the archivist’s book.** The hearing changes what you can do the next morning. If someone answers in public, you can take the record on home visits. If the answer stays behind closed doors, you can take a sealed envelope to arrange a private hearing.

**English and Simplified Chinese · English.cmd / Chinese.cmd**  
All 30 days are playable offline. Press **F2** on the main menu to switch languages. Both versions share your progress. On first launch, **Play.cmd** defaults to Simplified Chinese for Chinese system locales and English elsewhere. Generated replies and earlier saved quotations can retain their original language.

使用 **Chinese.cmd** 以简体中文启动，或在主菜单按 **F2** 切换语言。两个版本共用存档。前三日在港镇探索，听证结束后点击「翻到下一页」，继续书中的二十七天。

Start with the [spoiler-free controls](QUICKSTART.md) or use the English walkthrough below.

## Play on Windows x64

Unpack the source release into a writable directory. Install Node.js 24 and place the standard Godot 4.5.1 Windows x64 executable at `tools/godot451/Godot_v4.5.1-stable_win64.exe`. From the project directory, install the dependencies and run the checks.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

| Start here | Command | What opens |
| --- | --- | --- |
| **Play.cmd** | `npm start` | The three-day investigation. Choose **Start in the archives** to begin at the letter. After the hearing, choose **Next Page** to carry your history into Day 4. |
| **Month.cmd** | `npm run month` | The book selector. Start with a sample or continue your own completed case with **Continue My Case Record**. |
| **Shift.cmd** | `npm run shift` | The 09B council comparison, with its own save on the morning of Day 3. |

Use one installation at a time. The local world service listens on loopback port 47847. Keep saves with the installation that wrote them. The source edition uses built-in sound effects. The full-score Windows package includes the soundtrack. See [setup notes](RUN.md).

## Turn the page

**Month.cmd** and **The book** on the main menu both open the selector. The three sample books start after a private hearing (**Behind Closed Doors**), a public hearing (**Open Roll Call**) or an unanswered roll call (**The Lingering Echo**). Each sample keeps its own progress. Your own book inherits the hearing result, delivery history, remaining ink and earlier losses. Playing a continuation leaves the original 3D case intact.

November 1–27 covers Days 4–30 in **nine three-day cycles**. Each opens with a new entry under **Journal**. Scroll the two pages independently. Read the scene on the left, then check the time and cost beside each action on the right. A morning job may earn a meal ticket but cost you the noon post. You can also wait and see what happens without you. Some choices end the story early.

- **Supplies** shows the current cycle, ink, meal tickets and visitors who have arrived. **Journal** records decisions, letters and replies.
- **Ask the book → Local suggestion** finds an available errand offline for free. Leave the line blank or ask a question in English or Chinese using up to 120 characters. Try **Who could pass on an anonymous wage claim?** (匿名补薪条可以托谁转交？) on Day 4. Review the proposed action and its cost. Only selecting the action commits it. A messenger’s reply can arrive the next morning.
- **Save / Load** lets you save the current page, load it or step back repeatedly with **Undo last step**. Undo also covers saves, overwrites and loads. **Esc** returns from a panel or closes the book.

## Optional live request in the book

Open the SubQ tab in **Model settings** on the main menu or pause screen. Paste your key into the masked field. **Test connection** checks the SubQ model list without sending a prompt or saving the key. **Use for this session** keeps it until the local service exits. **Save with Windows encryption** uses Windows DPAPI under your account for this installation. Applying a key checks the model list again. Keep it out of chat, screenshots and the repository.

**Review online play** opens the separate consent screen for conversation and agency. Live requests can incur charges. The council, archive and book each ask before sending a request. You can keep playing offline.

**Clear key** requires confirmation and disables the current connection. It removes the encrypted key from this installation. An external `SUBQ_API_KEY` environment variable remains available on the next start. A session key temporarily takes priority over a saved key, which takes priority over an environment key. The local service and settings are shared by open windows in the same installation. Close all windows before moving the game.

Open **Ask the book → Live deduction** to review what would be sent. Only **Send once only** authorizes a single request. SubQ receives the fictional history of this run, character and town records, available leads and your question. The request excludes the raw save and previous chats. Avoid personal details. The provider may retain the request and charge for it even if it fails. A reply can take several minutes.

Savant can recommend an available errand and cite a record. The game checks the selection and source ID and, for a referral, the messenger’s connections. You still decide whether to act. The free local option remains available.

**What we tested.** In [one separate live Day 4 test](experiments/continuation/README.md), we asked who could carry an anonymous wage claim after a fictional private hearing. The game accepted the proposed messenger. The test then took that action locally and recorded a reply on Day 5. The [receipt](experiments/continuation/receipt.json) records 15,207 input tokens, 1,274 output tokens and 22.252 seconds for that single request. To check the recorded choice and its consequences offline, run `node experiments/continuation/probe.mjs --verify` after installing dependencies.

The bilingual release has a separate 30-second preview. The [guide to the earlier 154-second English demo](docs/submission/Demo-script.md) identifies the source of each scene. The gameplay was captured offline. The Day 4 suggestion on screen came from local matching. Both the captures and the separate Day 4 test predate the final Chinese text revisions. The earlier 09 council data and archive result below come from separate tests.

## Compare two recorded council decisions in 09

Start **Shift.cmd**. In **Open council log**, compare **Combined full-town dossier** and **Combined trio dossier**. Each is a recorded Savant decision. Use **Show sources** to inspect the citations and **Follow all petitions—who pays?** to simulate both bills without advancing the clock. Choose **Adopt this proposal**, open the two letters with **R** and inspect Otto's request with **G**. To switch decisions, leave the menus and use **Esc → Save / Load → Before last key action** before doing another consequential action. Use the 09A or 09C launcher and **Indexed page selection** to discover the optional courier.

For the same empty-house history, the 104,057-token town request and 3,249-token three-person request changed both letters. Under a fixed policy the engine charged residents seven and two pence respectively. The difference was Otto’s. Players can respond differently or decline. The referee can verify a route for anonymous relief, but only the player can take it to the post office.

After installing dependencies run **npm run council** to verify all 39 request fingerprints and reproduce the judgments and balances offline. Seven of 18 batches passed. Each variant ran once. Many large requests timed out or disconnected. The test leaves open whether giving every character the same long context helps. [Methods, failures, optional live trial and recovery replays](experiments/long-town/README.md).

## Earlier archive experiment

From the root of the source release, use Node.js 24. These two commands work offline with no packages, server, credentials or paid requests.

```sh
node experiments/subq-field/replay-public.mjs
node experiments/subq-field/replay-public.mjs --show L04-all
```

The replay reconstructs the recorded inputs, checks their fingerprints and regrades 15 saved responses. Try L04 to see how a plausible answer can miss two citations. This is a replay of a separate December 18 experiment with `subq-savant-latest`. We asked five questions under three conditions. The complete 46-page volume used 5,109–5,221 input tokens. Both the full and curated inputs gave five correct choices with three complete citation sets. With a key page withheld the model abstained five times. These results leave retrieval comparisons and million-token scaling open.

## The separate archive check in the 3D investigation

When the delivery report arrives, return to the archive desk. Open the ledger with **B** and choose **Archives**. Inspect the consent screen for free or go back to the manual ledger. For an optional live check, use the SubQ tab in **Model settings** on the main menu and approve one potentially billable request. Keep keys out of chat, recordings and repositories.

The backend checks model availability, then sends nine fictional records and the reconciliation question. The archive request excludes player conversations and saves. The game checks the four supporting document IDs, total and share count before showing a verified result. A failed check leaves the manual route available. You still enter the count, obtain testimony, invite a claimant and choose who can hear the case. Live character conversations, where enabled, have separate consent and may send dialogue and relevant character context.

On December 19 we called the game’s `checkArchive` function directly against the live API. In one run `subq-savant-1.4` returned 39 pence, 13 shares and all four required references in 11.939 seconds, with 428 input and 471 output tokens. [Inspect the recorded result](docs/submission/archive-receipt.json). Gameplay footage was captured offline. This single live check and the recorded 46-page experiment exercise different paths.

## Through the first hearing

**Controls** — WASD to walk, mouse to look, **F** to inspect the letter, **B** for the book, **C** for the watch, **M** for the map, **Q** to orient toward a lead, **E** to talk, **G** for new requests, **J** for notes, **R** for duties, **Esc** to close a panel or pause in the street.

<details>
<summary>Walkthrough with puzzle answers and ending choices</summary>

1. Press **F**. Identify the wax seal (**辨认火漆**), dim the light (**压低灯光**), trace the pattern (**拓记蜡**), turn to the address (**翻到地址**) and read the perforation (**查读市政**).
2. Wait for the copies with the watch (**拨表静候 → 原地等副联**). Identify the return signature dated before dispatch (**签上了退回**). Move delivery to **10:00 AM**. Close each report with **Esc** to return to the street. Repeat **B → Turn Watch & Await Delivery** for the next three events. Following the postman on foot is optional.
3. At the archive desk open **B**. You can inspect the Savant consent page and select **Audit by hand**. Press **Esc** to return to the street and **Q** to face Lin (**林**). Walk into range and press **E**. Ask about verifying the wages (**核实工钱**). Press **Esc** and reopen the ledger with **B**. Enter **13** and submit (**提交账目**).
4. Use the map and the suggested questions to speak to Hermann about roll call and Grace about the soup. Their evidence gives you a way to establish the name without spending the ink on it.
5. In the book recheck the old ledger (**再查一次旧账**), wait for the parish (**等教区**), keep the papers with the witness (**只把材料**), then send Edward a handwritten invitation (**把手写请柬**).
6. Return to the archive desk. Choose a closed hearing (**关上门**) or open it to the town (**敞开大门**). From the ending choose **Load Checkpoint → Before taking roll call → Load → Confirm load** to try the other door. An incomplete investigation can leave the case unresolved.

</details>

From the street press **Esc → Save / Load**. You have three manual slots, decision checkpoints and a return point created before loading. The game also records progress as you act. Save before experimenting. Loading cancels pending proposals and returns online conversation to local mode. Each successful manual save also attempts a separate database backup in the same data directory. If the original SQLite file is unreadable at startup, the game can open a recovery copy while retaining the original. Keep another copy on a separate drive to guard against disk loss.

