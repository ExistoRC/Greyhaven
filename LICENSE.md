# Greyhaven · Copyright and licensing

Copyright © 2026 Manflux万象漫流

This is a mixed-license repository. The two parts cover different material. There is no option to apply Apache-2.0 to the entire game. Paths below are relative to this release. The English text of the [Apache License, Version 2.0](LICENSES/Apache-2.0.txt) governs the open part.

## 1. Social simulation database and backend logic · Apache-2.0

Manflux万象漫流 licenses its rights in the following Work under the Apache License, Version 2.0. See [NOTICE](NOTICE). This grant covers the first-party software and the identified social data, including their compilation, to the extent the licensor controls those rights. No restriction in part 2 applies to this Work.

**Entire files** included in the Work

- All first-party code, documentation, tests and data in [social-core/](social-core/), including the reusable SQLite schema, 200 fictional resident rows and 397 directed contacts. That directory runs independently.
- `world/activity.mjs`, `world/clock.mjs`, `world/release-memory.mjs`, `world/session.mjs`, `world/volume.mjs`, `world/continuation/store.mjs`.
- `docs/chronicles/emotions/model.mjs` and `docs/chronicles/daily-life/daily.mjs`.

**Backend code in mixed files** included in the Work

The following table grants Apache-2.0 for the listed computational portions, including their control flow, data structures, equations, field names, technical IDs, SQL, validation, input/output interfaces and implementation comments. An entry covers the described operations only. Use the portable [social core](social-core/) for a copy with no mixed files.

| Release paths | Included operations |
| --- | --- |
| `world/wards/routine.mjs`, `world/wards/service.mjs` | Time and distance calculations, the generic selection of active shifts and household availability, and validation of social state. The anonymous calendar and routing toolkit are in `social-core/`. |
| `world/citizens.mjs`, `world/evolution.mjs`, `world/social.mjs`, `world/worldbook.mjs` | Population generation, traits, household or occupation assignments, contact selection, co-location, activity matching, rank changes, memory indexing, knowledge visibility, information propagation and context filtering |
| `world/agency.mjs`, `world/desk-effects.mjs`, `world/consequences.mjs`, `world/council.mjs`, `world/deliberation.mjs`, `world/intent.mjs`, `world/duty-packet.mjs`, `world/schedule.mjs` | Duty queues, time windows, eligibility, pay and relief accounts, seat allocation, generic action selection and vote or evidence validation |
| `world/service.mjs`, `world/town-service.mjs`, `world/bookmarks.mjs`, `world/simulation.mjs`, `world/town.mjs`, `world/continuation/service.mjs`, `world/continuation/bridge.mjs` | Database schema and queries, transactions, revisions, save and restore, branch isolation, handling of social state and transfer of the social ledger |
| `world/continuation/director.mjs`, `world/continuation/neighbours.mjs`, `world/continuation/mail.mjs`, `world/continuation/rounds.mjs`, `world/continuation/business.mjs`, `world/continuation/engine.mjs` | Social context assembly, checks of directed referral paths, actor availability, evidence and dispatch schedules, appointment conflicts and resource accounting |
| `docs/chronicles/daily-life/households.mjs`, `docs/chronicles/event-model/ballot.mjs`, `docs/chronicles/mutual-aid/paydays.mjs`, `docs/chronicles/police/night-log.mjs` | Household allocation, generic quorum and vote counting, pay calculations and shift scheduling |

In those **mixed** files the grant excludes authored story and dialogue strings, narrative prompts, cast and setting tables, authored incidents, quests, routes, clues, ending conditions and occult mechanics, even where embedded inside a function. Replace those inputs and scenarios with your own when reusing that logic. An import, reference, serialized field or database column does not change the license of its payload or dependency. A save containing game text is not part of the open database. The standalone release memory adapter is covered as specified above. No external writing engine is included.

## 2. Creative material and remaining first-party material · All rights reserved

Copyright © 2026 Manflux万象漫流. All rights reserved.

This includes the occult systems and their specific implementation, mythology, entities, abilities, rituals, artifacts, lore, setting guides, history, characters, biographies, dialogue, story events, puzzles, quests, endings, translations, illustrations, animation, models, visual and audio assets, and code that renders or generates those creative assets. It covers `godot/`, `localization/`, `zh-Hans.json`, `server/`, `world/continuation/approved.json`, all other first-party content and any first-party portions not expressly listed in part 1. Only files actually supplied in this release are available.

For evaluation of this submission you may download the repository, make the local copies needed to build and test it, and run the original demo locally. No other permission is granted for reuse, adaptation, republication, distribution, sale or incorporation of the reserved material into other projects. Separate permission is required for those uses except as allowed by law or an applicable agreement. This notice does not limit rights under GitHub's applicable terms, the organizer's rights under the competition rules, or any statutory exceptions. It does not grant trademark rights.

## Third-party material

Third-party works retain their own licenses. See [third-party credits](THIRD_PARTY.md). This notice only covers rights held by Manflux万象漫流.

## 中文说明

版权所有 © 2026 Manflux万象漫流。仓库分区授权。上文第 1 部分列出的独立社会推演数据库、完整文件和混合文件中指明的社会推演后端逻辑按 Apache-2.0 开放。可以在遵守该协议的条件下修改、商用、再发布开放部分。独立复用可直接取用 `social-core/`，其中包含许可与声明。

第 2 部分保留神秘学体系及其专用实现、美术和视听资产、设定集、人物、剧情、任务、对白、结局、翻译以及其余未明确开放的自有内容的全部权利。即使相关内容嵌在后端代码或存档中，仍适用此范围。允许为评审和体验在本地下载、构建、测试并运行原版演示。其他利用须获得单独授权，法律允许或适用协议已授权的情形除外。GitHub 平台条款、赛事规则和第三方原有许可继续适用。
