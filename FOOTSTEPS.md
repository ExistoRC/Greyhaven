# 灰港 0.12.1 口信与脚步 / Greyhaven · Footsteps

## 这一班，试着把事交给别人

把 Windows 包完整解压到新目录，运行 **Chinese.cmd**。先关上其它版本。每份安装独立存档。旧版目录可以保留，建议从新的三日调查开始。无需联网。按 Esc 可保存、读取和返回。

- **从一封信开始。** 用 F 验外封，等副联到后按 B 选择投递时刻。到东街找诺亚。把一件好心事交给他之前，想想谁会先听见名字。想比较两种走法，可以在开口前存档。按 J 选「口信」看自己实际听见的事。
- **去看另一件怪事。** 在梨市找奈莉，或去圣维尔堂找守钟人。先问近来有什么怪事，也可以从自己发现的线索问起。谈过小钟再决定怎么查。公开打听、私下查各有代价。一次只能托一个人。受托人可能找不到人，也可能有人不愿作证。
- **等一个答复。** 看 C 的回话时刻。中间会经过其他事件，可以先忙公事。回到档案馆，在 J 的「口信」页拆便条，也可以当面问本人。守钟人的亲见、街坊的转述和工资账各有用途。
- **把街坊的日子带去下一卷。** 在首日回执后，按 I 找洗衣院水柱。照护、两家的同意、蓝匣封存各有时限。留汤和捎信有各自的回音。点名后从自己的三日卷翻页。若四号一家能腾出手，第四至六日的清晨有一次托人代送求助条的机会。次晨才有陪护。

## 交谈模型

主菜单或暂停页打开「模型与密钥设置」。SubQ 可选本次使用或 Windows 加密保存。OpenAI 兼容服务在第二页，填写 API 根地址（包含版本路径，例如 /v1）、模型名、单独的密钥。远程地址用 HTTPS，本机可用 HTTP 并允许密钥留空。需支持 Chat Completions 及 JSON 文本回复。测试会向该地址发一条固定的短消息，可能计费。先核对地址，勿把密钥写进地址、模型名或对话。

「测试并使用」成功后还需在「查看联网授权」单独同意。兼容设置只在本机服务本次运行中有效。更换服务会撤销实时授权。兼容接口只处理人物交谈、请托与交班。查档、会商和文字续篇仍走各自的 SubQ 授权。没有可用回复时保留本地处理。请勿公开存档或密钥。

## 范围与复测

200 人主案名册中 168 名普通居民有三日班次，另有 18 名街区角色及部分主角行程。室内、远处和不在岗的人未必可见。主线保留部分定岗人物，全镇人口统计不等于场上模型数。前三日为 3D，第四至三十日用文字继续。测试过本地规则和模拟模型响应，真人服务的速度、计费与输出取决于供应商。

源码版安装见 RUN.md。新增离线测试用 `node --test tests/streets.test.mjs tests/compatible.test.mjs`。安装 Godot 后可用 `node tools/check-lamplight.mjs footsteps footsteps_en` 运行中英文实机输入流程。

## First walk

Extract the entire Windows archive to a new writable folder and launch **English.cmd**. Close other copies first. Start a new three-day investigation. Each installation has its own saves. Use Esc to save and reload. You can play offline.

1. Inspect the envelope with F. After the carbon arrives, choose a delivery time in B. Speak to Noah on East Street. Save before asking him for a favour and compare who heard the name in time. Check Messages in J.
2. Ask Nelly at Pear Market or the keeper at St. Vale's about recent oddities. Once you hear about the bell, choose one person to investigate. Discretion depends on trust. A witness can decline. Use C to check the expected return. Collect the sealed reply at the Archives via Messages in J, or ask the writer in person.
3. After the first receipt use I to visit the wash yard pump. Two households must agree to a change before the box closes. Try the soup counter and the Net Loft message as well. Turn the page after roll call in your own save. If the rota worked, on mornings four through six you may ask Grandmother to carry a plea to the parish once. An escort arrives the following morning.

### Optional live play

Open **Model settings** on the title or pause menu. The second page accepts an OpenAI-compatible Chat Completions base URL including its version path, a model ID and an independent key. Use HTTPS for remote hosts. Localhost also accepts HTTP and a blank key. Check the destination first. Each test sends a fixed, short JSON request and may cost money. Keep secrets out of URLs, model IDs and conversations.

Use **Test and use**, then **Review online play** to consent separately. Custom settings last until the local service exits. Switching resets consent. Only role dialogue, requests and handovers use the custom provider. Archive work, council and later chapters retain their own SubQ controls. Invalid replies fall back locally. Keep your data folder private.

The three-day case uses public shifts, with some fixed story posts. The 200-person case register includes 168 ordinary residents with schedules. Eighteen additional street characters have local routines. Population figures include unseen households. Days four through thirty use text. Tests use local fixtures and simulated provider responses. See RUN.md for source setup.
