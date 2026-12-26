# Greyhaven · The Thirteenth Bell

## Bilingual release · 30-second preview

The short preview is distributed separately as `Greyhaven-EN-ZH-30s.mp4`. To try the same game, launch **English.cmd** or **Chinese.cmd**. Press **F2** on the main menu to switch languages. See [controls](../../QUICKSTART.md) for the three-day investigation and the continuation in the book. The timing tables and test receipts below belong to earlier films.

## Earlier walkthrough · Three days in town and 27 in the book

**Greyhaven-month.mp4** runs **154 seconds** at 1280 × 720, 24 fps, H.264. The silent film has English captions over the Simplified Chinese interface. It ships separately from the source. The production copy is `outputs/demo-month/Greyhaven-month.mp4`. All 3,696 frames were decoded for review.

The film uses offline gameplay captures, editorial camera moves and separately recorded results. The screenshots predate the final Chinese text revisions. The Day 4 errand at 138 seconds came from **本机提议**, the free local option. No live request was made during filming.

| Seconds | On screen |
| --- | --- |
| 0–38 | In the 04 investigation, the archivist examines the seal, spots a signature dated before dispatch and moves delivery forward six hours. Four seconds of consecutive frames show the town in 3D. |
| 38–45 | The optional archive consent screen. The player can return to the manual ledger. |
| 45–53 | A [recorded archive check](archive-receipt.json). A separate call to the game’s `checkArchive` function returned thirteen shares, thirty-nine pence and four references. |
| 53–73 | The 09B council comparison replays two recorded Savant decisions for the same empty house. Nora and Carter send different letters when the request contains the whole town file. |
| 73–96 | The records Savant could cite and the cost of taking both jobs under the same policy. The local simulation charges Otto five pence more in one branch. |
| 96–119 | Back in the 04 case, the archivist checks wages, questions three witnesses and decides whom to invite. |
| 119–130 | A closed hearing, a checkpoint reload and a public hearing. |
| 130–138 | Day 4 in 《未定稿》. The public record opens a route to home visits. The other save offers a hearing with the names sealed. |
| 138–142 | The book offers a meal ticket for unloading cots. The player decides whether to give up the day. |
| 142–150 | A separate sample starts with an unanswered roll call. The player waits through the month. The film visits Days 4, 9, 18 and 27 before showing one Day 30 ending. |
| 150–154 | Closing title over the harbour. |

## Try the three routes

After [Windows setup](../../RUN.md), **Play.cmd** starts the original 04 case. Choose **翻到下一页** after the hearing to carry the result into the book. **Shift.cmd** opens the earlier 09B comparison. Its recorded decisions can be replayed offline with `npm run council`. See the [09 trial notes](../../experiments/long-town/README.md) for the full set of requests, failures and limitations.

**Month.cmd** opens the book selector. Choose **继续我的结案记录** for a completed case or try **闭门点名**, **公开点名** or **余响未止**. These samples save separately. Days 4–30 form nine three-day cycles. Scroll the right page for actions and their costs, check **资源** for supplies, read **旧事** for replies and use **保存与读取** to save, load or undo.

To try a suggestion, choose **另写一句 → 本机提议**. You can leave the question blank or ask about an errand in English or Chinese. The available leads and their order can change with the case. Review the action before selecting it.

## Separate live Day 4 test

In [one live continuation test](../../experiments/continuation/README.md), we asked Savant to find a messenger for an anonymous wage slip after a private hearing. This test used a synthetic case and the earlier Chinese text. The [receipt](../../experiments/continuation/receipt.json) records one request to `subq-savant-latest`, the choice `via-0` and the citation `J3`. The test accepted the errand locally and checked for a reply on Day 5. This result is separate from the filmed errand, the archive check and the 09 council comparison.

Run `node experiments/continuation/probe.mjs --verify` from the source root to check the recorded branch offline. For optional live play, open **SubQ API key** on the main menu and choose **Use for this session**. In the book, **另写一句 → 实时推演** previews the request. **只发送这一次** authorizes one call. SubQ receives the fictional history, character and town records, eligible leads and your question. It may retain the request and charge even on failure. Leave personal information out of the question.

## Earlier cuts

The 134-second council film, `outputs/demo-council/Greyhaven-council.mp4`, ends after the two hearings and the closing title. The 154-second cut keeps its archive and council comparison and inserts 20 seconds of offline book play before the title.

### Earlier archive cut · 114 seconds

The earlier archive film is `outputs/demo-cut/Greyhaven-submission.mp4`. Its master is `Greyhaven-submission-master.mp4` in the same directory. The review sheet `submission-proof.jpg` comes from the encoded submission. The remaining timings and recording notes apply only to this 114-second version.

| Seconds | What the finished edit shows |
| --- | --- |
| 0–38 | Letter, stamp, watch, contradictory records, earlier delivery, four seconds of real-time town rotation, ledger |
| 38–45 | Optional Savant consent screen. No records were submitted during filming. |
| 45–53 | Recorded API response from 19 December. A separate direct call to the game’s `checkArchive` function returned 39 pence, 13 shares and four verified references. |
| 53–76 | Separately recorded December 18 trial, offline scoring, missing citations and withheld-page controls |
| 76–98 | The manual route, the wage calculation, three questions for witnesses and the invitation |
| 98–114 | Hearing choice, private and public outcomes from two branches, closing title |

The cut uses real game screenshots with editorial camera moves, four seconds of consecutive game frames, and results recomputed from saved choices. All commentary is in English on screen. No narration, licensed music or developer desktop appears. The script below is an alternative voice-over plan with slightly different timing.

To reproduce the cut on the original Windows production machine, keep the named captures and `competition-archive-receipt.json` in `outputs`. Use its local Python installation with OpenCV, NumPy and Pillow, Node.js 24 and the Windows SDK. These commands run offline from the Greyhaven directory. Rendering replaces the corresponding local output files. The last command decodes every frame of the upload copy and refreshes the review sheet.

```powershell
python -B outputs/demo-cut/cut.py --preview
python -B outputs/demo-cut/cut.py
python -B outputs/demo-cut/cut.py --web
python -B outputs/demo-cut/cut.py --web --verify
```

### Optional narration for the 114-second archive cut

**English recording script · 1 minute 54 seconds**  
Use footage of the fourth edition with English captions over the Chinese interface. The cut combines local gameplay, one separately recorded live backend result and a replay of previously collected SubQ results. Keep the source label visible when the footage changes.

| Seconds | Picture and action | Voice-over |
| --- | --- | --- |
| 0–10 | **Local gameplay** · Start on the envelope. Show the address, turn it over and lower the lamp. Hold on the wave beneath the wax. | “Thomas died thirteen years ago. This morning, someone sent him a letter. Under the wax, a wave curls backwards.” |
| 10–22 | Cut to the four handover records. Select the second inference about the return signature. Show the two delivery times. | “Someone signed for the letter’s return before it even left the post office. My book lets me change one fact. I can move the delivery from four to ten.” |
| 22–32 | Spend the ink, travel to East Street and show the door or the delivery report. Use the actual result of the run. | “At ten, his widow might still be home. I can give her the chance to answer. Whether she takes the letter is up to her.” |
| 32–46 | **Optional online feature · consent screen only** · At the archive desk open B and choose `查档 · Savant（可选）`. Show the privacy notice. Return via `返回手动核账`. | “How many night wages were paid? With permission, Greyhaven can send Savant nine fictional records to cross-check the place, rate, bill and receipt. This request may cost money.” |
| 46–58 | **Recorded API response · 19 Dec 2026** · Show the four accepted document IDs, 39 pence, 13 shares, 428 input tokens, 471 output tokens and 11.939 seconds. | “We filmed the game offline. In a separate live test, we called the same backend function directly. Savant returned thirteen shares and all four references passed.” |
| 58–73 | **Recorded SubQ trial · 18 Dec 2026 · offline replay** · Show the three summary lines. Highlight the full-volume input range, then the strict scores. | “Here are earlier Savant responses from a separate experiment. Five questions, forty-six pages, around five thousand input tokens. Full and curated records both gave five correct choices, with complete citations on three.” |
| 73–87 | Keep the replay label. Highlight `L04-all` and its two omitted page IDs. Cut to the corresponding `[Required but omitted]` lines. | “Watch the newspaper case. Savant picked the right answer, but its citations missed pages twenty-eight and thirty-five. They show which notice circulated and why the extra courier never left.” |
| 87–98 | Highlight `drop 5/5` and `L01-drop` with choice X. Add the caption **Five questions · no retrieval benchmark · 4M untested**. | “When we removed a crucial page, Savant abstained every time. This small trial leaves retrieval comparisons and million-token performance open.” |
| 98–110 | **Local gameplay · manual route** · Enter 13, show the ledger report, then cut to a prepared save at the invitation. Hold on the two choices. | “Thirteen shares. Twelve names on the memorial. I still need a witness. And even if I send the invitation, I can’t make the survivor speak.” |
| 110–114 | Hold on the invitation and the title **Greyhaven**. Let the scene audio breathe. | *No narration.* |

### Capture notes for the 114-second archive cut

- Launch `rehearsals/04-who-speaks.cmd`. Leave character AI off. Use F at the desk, C to wait for copies, B to compare them and M to travel. Use `Esc → 保存与读档` to keep a separate recording save before submitting the ledger. Prepare the invitation shot from the same playthrough. Translation captions should follow the recorded result.
- Keep the terminal off camera. Use these offline checks to verify the figures from the Greyhaven directory with Node.js 24. The test suite uses mock responses and needs project dependencies installed. Both replay commands work with the published fixtures alone.

```powershell
node --test tests/archive-v4.test.mjs tests/session.test.mjs tests/subq.test.mjs
node experiments/subq-field/replay-public.mjs
node experiments/subq-field/replay-public.mjs --show L04-all
```

- The December 19 request used `subq-savant-1.4` with nine fictional records. Its elapsed time is one measurement. The December 18 trial used `subq-savant-latest`. The offline replay rebuilds the requests, checks their fingerprints and grades the saved choices and references. It cannot authenticate the provider or measure current latency.
- Keep the separate direct call and the offline consent screen clearly labelled. The filmed UI never issued a paid request. Keep credentials, personal information and private logs out of frame.
