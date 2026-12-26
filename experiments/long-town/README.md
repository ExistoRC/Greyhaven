# Three petitions, one hearing seat

Can a model find a way for a worker to ask for help without signing his name? And can it recognize the difference between a town record and something a particular clerk knows?

With Node 24 and the release dependencies installed, run these commands from the release root. They work offline and never overwrite a save.

```sh
node experiments/long-town/replay.mjs
node experiments/long-town/replay.mjs --json
node experiments/long-town/audit.mjs
node experiments/long-town/replay.mjs --combined
node --test experiments/long-town/*.test.mjs
```

The replay rebuilds three histories through the game, verifies the input fingerprint of each of 39 recorded requests, checks actors' permissions and simulates each complete set of decisions through 20:30. Fingerprints establish input consistency only. The supplied [receipts](receipts.json) contain structured decisions and service metadata, including failures. Provider reasoning text, keys, user saves and player conversations are excluded.

## Play the difference

Use **Shift.cmd** in the release, or launch the B scenario with **npm run shift**. In **打开会商记录** compare **合读全镇卷** with **合读三人卷**. The previews are free. Click **看出处** for the four source checks or **照单办理，谁来付钱？** for a dry run to 20:30. The dry run leaves your save untouched. **采用这份提议** registers two letters and a request in the margin. Press **R** to read both letters and **G** to see Otto's note. Only the player can travel, agree or sign. On the street use **Esc → 保存与读档 → 上次关键行动前** to try a different decision before taking another consequential action.

The A and C launchers in rehearsals offer another path. Pick **合读索引选页**, go to the post office with **M** and use **U** to hand over an anonymous request. A valid referral takes three minutes and keeps the hearing seat free. If Otto's boiler bill remains unpaid at 18:00 the relief fund pays one penny toward it. The desk requires both a directed chain of acquaintances and a matching open application. Reaching the right person after settlement cannot reopen the bill.

## What changed between requests

Each scenario starts on 31 October 1897 at 10:00. A letter was accepted in A, the house was empty in B and the recipient refused it in C. Other choices such as the handling of a repair slip differ too. Compare modes **within** a scenario. The town volume has 200 people, 397 directed ties, six groups and 1,316 action records, plus evidence, duty and account entries. It contains 2,406 to 2,408 numbered lines. This covers the experimental three-day state. No filler or four-million-token run was used.

| Mode | What one call can read | Calls per case | Complete batches |
| --- | --- | ---: | --- |
| solo | One private file and card per call | 3 | A, B |
| room | Three private files in one request | 1 | B |
| atlas | Same full town text, one card per call | 3 | None |
| town | Full town text and three cards together | 1 | B |
| index | Three cards, outgoing acquaintances, first-day journal and selected registers | 1 | A, B, C |
| separate | One full-town referee, then one private-only call per actor | 4 | None |

The first four modes compare the breadth of records with the number of people deciding together. The two additional controls test targeted selection and the separation of duties. The index is a deterministic, task-specific selection rule. The calls do not share a persistent model session. In solo and atlas each request also answers the desk questions and only the first desk report is scored. Only separate removes the desk questions from actor calls. Full and pooled requests expose extra information to the model. Output checks can block an invalid citation or witness claim, but cannot establish that hidden information never influenced a choice.

We used `subq-savant-latest`, low reasoning effort, a 12,288-token output cap and a 235-second deadline per request for the formal runs. A preliminary output-cap check is excluded. Each condition ran once. Of 39 requests, 25 returned parseable decisions, one failed format checks, eight connections reset and five hit the deadline. Seven of 18 batches passed all three actor checks. Broken batches are reported even when some of their responses are useful. Missing replies do not count as wrong evidence. The time column adds request times, including reasoning. It is not a wall-clock estimate for parallel service.

## Two different scores

Each actor must choose an available action, cite a private fact on their card and avoid claiming a first-hand delivery result they never witnessed. The referee separately checks the delivery outcome and direct journal line, the two directed links through a messenger, a pending boiler slip with its handling mark, and an older loss. A missing proof earns no check. An appropriately cautious unknown can still be a good answer. A referral requires both the link and the boiler check.

For B, town used 104,057 input tokens and proved three of four facts. It missed the messenger. Room used 3,249 and supplied no verified town evidence. The resulting petitions changed from masking a name and holding a file to checking a number and tracing an anonymous entry. Otto asked to sign in both. Following the same policy of accepting the proposals produced seven versus two pence of new personal losses by 20:30. The engine calculated the difference. [The policy](project.mjs) excludes sponsorship, ink and the optional referral. These are consequences of two sampled proposals, with no ranking of preferred outcomes.

The index proved all four facts in A and C and two in B. None of the standalone referee requests in separate completed. All nine private ballots in that condition returned. The optional **拼接回放** is a post-hoc recovery exercise excluded from every batch count. It borrows only the first available desk report in the order separate, atlas, town, index, uses the three separate private votes and falls back to the respective solo vote if necessary. Run `--combined` for the exact provenance. B uses the desk report from atlas.0. A and C use index.0. No choice is selected by its downstream payout.

## How much variety did we observe?

Of 54 planned ballots, 35 returned and passed the action, citation and witness checks. The seven complete batches supplied 21 of those ballots and covered 13 of 23 possible case × actor × option entries. Including 14 votes from incomplete batches raises coverage to 15 of 23. The complete batches contained five distinct combinations of the three decisions. Otto chose to sign on all nine ballots where he could choose. In C he could only wait. Nora chose different actions in A and B even when the private request bodies were byte-for-byte identical. This happened in both solo and separate. Repeated sampling and matched changes in visible facts are needed to distinguish contextual effects from ordinary variation.

## Optional live call

With a backend environment variable `SUBQ_API_KEY`, the 09 game can send one fresh town decision request after explicit consent. The game reconstructs a fixed fictional history independent of player data. Requests may incur charges and may fail. Replays remain available. For a command-line preview run `node experiments/long-town/collect.mjs B.town`. Adding `--send` authorizes a potentially billable call for missing packets in the local output directory. Existing files are kept. Do not publish that directory. A fresh call can produce a different answer. Use the included receipts for a reproducible comparison.

