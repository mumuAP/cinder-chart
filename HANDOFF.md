# HANDOFF · Cinder Chart（best-space-exploration-game-20261204-1200）

## 0. 先说结论

**作品已经做完，本地能验的都验过了，`check` 全过；剩下只有提交，而提交必须由你来做。**

- 仓库：`C:\Users\NickL_0tlgg0g\Desktop\makefun\cinder-chart`，游戏本体提交 `d1e07da54c82d1398b56beab5ff123d9ea557d8c`。
  仓库 HEAD 在它之后**只多一个只含本文件的提交**（`game/`、`screenshots/`、`main.ts`、`vendor/` 一字节未变）。
  **提交时请用 `git rev-parse HEAD` 取当前 HEAD**，不要写死 `d1e07da`。
- 本机没有 `gh`、也没有登录 make.fun，所以**没有建 GitHub 仓库、没有推送、没有 submit**。按你的规则我只做到 `check` 为止。
- **README 里的三个 make.fun 徽章已经加好**（`repo_readme` 是 GitHub 仓库参赛的**硬要求**，交接说明里没提，我按 RULES.txt 第 270 行补的，仓库名按你给的 `mumuAP/cinder-chart` 填实）。
  但 `repo_about`（GitHub 仓库的 About 描述、主页、topic）**只能在 GitHub 上设置**，我做不到，见第 7 节第 2 步。
- `check` 结果：**14 passed, 0 failed, 6 skipped, 5 checked at submission**。
  5 项"at submission"全是 GitHub 相关（仓库公开、仓库归属、仓库创建时间、提交在仓库里、不与他人作品重复），只能在提交时由站点判定。
- 这次的比赛**奖金在开赛时就锁进了 escrow**（`competition.yaml` 里 `escrow: at_open`），所以提交时**必须用 Solana 钱包签名**（`--keypair` 或 `--signer-cmd`）。这一点我没法替你做。

## 1. 游戏是什么

**Cinder Chart** —— 一艘勘测船从 Cinder Station 出发，在一张固定星图上飞、停、扫描、记账，赶在勘测窗口关闭前抵达 The Lattice。纯静态 ES modules + Canvas 2D，无构建、无网络、无第三方库。

**两条预算：燃料和天数。**

- 燃料只花在"改变速度"上：加速到巡航速度 v 再停下，正好花 `2 × 0.4 × v`，**与距离无关**。所以飞得快是拿燃料换天数，飞得慢是拿天数换燃料。三档巡航速度：DRIFT 16 / CRUISE 28 / BURN 44。
- 天数只在飞船飞行或扫描时流逝，停下来想多久都不花。窗口 **120 天**，油箱 **120**。
- 航线卡在出发前就把每一段的燃料和天数算出来，而且算的是**整条计划**：沿途每个停靠点的发现会按到达顺序生效，所以"先扫 Rust Shoal 再去 Bellwether"这条线，卡上显示的就是已经吃到洋流的价格。油箱不够时红字写明 `TANK SHORT BY N FUEL`；窗口不够时写明 `Window closes on leg N`。

**十四个地点，越远数据越高**（60 → 500），窗口内做不完全部，必须取舍。

| 地点 | 扫描后得到什么 |
|---|---|
| Cinder Station | 起点，自带补给（可加油） |
| Rust Shoal | 洋流：Rust Shoal → Bellwether 这一段燃料 ×0.55、速度 ×1.18 |
| Bellwether | 扫描范围 +45 |
| Tallow | 引擎调校：之后每一段燃料 ×0.85 |
| Kiln | 变成补给点（可加油） |
| Saltmarsh | 之后每次勘测数据 ×1.25 |
| Vespers | 天数 +14 |
| The Anvil | 洋流：The Anvil → Orrery Wreck |
| The Gantry | 油箱 +30 |
| Harrow | 揭示隐藏地点 Pale Choir |
| Orrery Wreck | 第一把钥匙 |
| Pale Choir（隐藏） | 第二把钥匙 |
| Quiet Array | 第三把钥匙 |
| The Lattice（隐藏） | 三把钥匙齐了才应答；应答即通关 |

**手感**：牛顿漂移（松开推进继续滑行，HUD 显示速度矢量）、可见尾焰、扫描时的收拢脉冲 + 进度弧 + 读数框、发现落地的横幅与高亮日志。

**结束条件**：The Lattice 应答（通关）、天数耗尽、或按 ENTER 主动提交报告。报告页给出数据、发现数、剩余天数与评级，R 重开。

**兜底**：油箱见底时可以 CALL TUG —— 花 12 天，把船拖回补给点，油量补到至少油箱的 45%。

## 2. 四张截图（`shots.json` 里记录了各自的 `?shot=` 参数）

| 文件 | 尺寸 / 大小 | 画面 |
|---|---|---|
| `screenshots/1-cover.jpg`（**封面**） | 1280×720 / 162 KiB | 飞船带尾焰减速进入带环气态巨行星 Tallow，航线与成本标签在画面上 |
| `screenshots/2-route.jpg` | 1280×720 / 177 KiB | 拉远的星图 + 6 段航线，路线卡总成本，红字警告"Window closes on leg 5" |
| `screenshots/3-scan.jpg` | 1280×720 / 172 KiB | 正在扫描 The Anvil：脉冲环、进度弧、读数框 |
| `screenshots/4-lattice.jpg` | 1280×720 / 154 KiB | The Lattice 点亮、发现卡、10 条发现日志 |

四张都是游戏自己的代码在无头 Chrome 里渲染的（1280×720 JPEG，均 ≤ 256 KiB），没有拼图或后期。

## 3. 操作

| 动作 | 键盘 | 鼠标 |
|---|---|---|
| 把地点加进航线 / 撤掉最后一站 | — | 点击地点 |
| 执行航线（加速、滑行、制动、停在停靠点） | `ENTER` | 点 `ENGAGE` |
| 扫描（按住） | `SPACE` | 按住 `SURVEY` 按钮 |
| 手动飞行 | `W A S D` | — |
| 制动 | `X` | — |
| 巡航速度 DRIFT / CRUISE / BURN | `1` `2` `3` | 点速度按钮 |
| 拖动星图 / 缩放 / 回中 | `C` 回中 | 拖动 / 滚轮 |
| 暂停 / 重开 | `P` / `R` | — |

## 4. 源码结构（`game/src/`，一个文件一件事）

```
config.js            所有可调数值（规则、航线卡、平衡工具读同一份）
seeded-random.js     确定性 PRNG 与周期值噪声
chart-data.js        14 个地点与各自的发现
voyage.js            燃料/天数/数据/钥匙的状态与扣费
logbook.js           发现日志
discovery-effects.js 每种发现的具体效果
route-planner.js     航线定价（与飞行同一套公式）
flight-physics.js    推力、滑行、制动
autopilot.js         按航线飞：加速 → 滑行 → 制动
survey-scanner.js    扫描范围与进度
simulate.js          一步模拟：输入 → 状态
planet-painter.js    程序化星球/环/空间站/残骸纹理（逐像素着色）
starfield.js         视差星空与星云
ship-painter.js      飞船、尾焰、尾迹、速度矢量
scan-overlay.js      扫描动画
chart-view.js        相机、投影、星图绘制、命中测试
hud.js               顶栏、发现日志、航线卡、按钮、提示
minimap.js           右上角星图小图
report-view.js       开场说明与结算报告
input.js             键鼠事件
shot-poses.js        四个截图姿态（用真实规则把游戏推到那一帧）
main.js              固定步长主循环（1/120 s）
```

`main.ts` 只在 starter 原样保留的复制/dossier 行为之后加了自己写的一段（统计并打印 `game/` 与 `screenshots/` 的文件数和字节数）；`vendor/makefun-game.ts` 一字节未改。

## 5. 验证了什么

**P0 · 真实键鼠试玩 40 项断言全过**（无头 Chrome + DevTools 协议发真实键盘/鼠标事件，不是调函数）：
开场卡 → 滚轮缩放 → 拖动平移 → `C` 回中 → 点击加两站 → 退格撤站 → 航线卡报价 → `ENTER` 执行 →
飞行中加速 → 巡航速度滑行 → 抵达停死 → **这一段实际花的燃料与卡上完全一致（22.40）、天数误差 <0.1%** →
按住 SPACE 扫描 → 数据入账 → 日志写入 → 发现改变下一步（洋流 +1）→ 手动 WASD 推 → 关引擎继续漂移 →
`X` 停住 → 切三档速度 → 暂停/继续 → CALL TUG → `R` 重开 → **完整通关（扫满 10 处、The Lattice 应答、
数据 1860、三把钥匙、剩 9.9 天）** → 报告页 → **外部请求 0** → **控制台报错与警告 0**。

**P0 · 两次运行 `main.ts` 逐字节相同**：28 个文件、1,816,266 字节，sha256 均为
`de4a4193aced6d0a2809041a07f74fd4eef65c6098e3b2163646256fcfa7798c`。

**P0 · `check` 14 项全过**，关键几项：

| 项 | 结果 |
|---|---|
| `thinking_reproduces` | 计入的 2907 行里 **99% 以上是本会话自己写的**（门槛 30%）。分母含本 HANDOFF.md；只算游戏源码时是 2741/2747（99.7%）。**最终数值以 `cinder-check-final.txt` 为准** |
| `thinking_own_work` | 同样 99% 以上；0 行来自其他作品或下载 |
| `thinking_revised` | `autopilot.js` 的最终内容来自 7 次写入/编辑（门槛 2） |
| `thinking_turns` | 104 条带文字或思考的助手回复（门槛 5） |
| `thinking_in_window` | 全部时间戳落在开赛与收据之间 |
| `transcripts_run_record` | 运行记录与上传一致；声明了一处 gap（系统提示） |
| `thinking_priced` | **warning 不是拒绝**：169 条用量记录全部没有价格（0.0%），因为 `minimax-m4` 在站点价格表里没有行 |

**P1 · 平衡性**（自写工具 `cinder-tools/balance.mjs`，直接跑游戏的规则模块）：

- 设计路线：1860 数据通关，剩 9.5 天 / 12.4 燃料。
- "就近优先"玩家：三种速度下**都拿不到 The Lattice**（最多 1038 数据、1 把钥匙）。
- 2 万条随机计划：1491 条能通关（7.5%）—— 即乱走基本走不通，路线要算。

**P1 · 静态合规**：`game/` 里没有 `http(s):`、`fetch`、`Worker`、`eval`、`document.cookie`、`localStorage`、
`XMLHttpRequest`、`WebSocket`、`new Function`、裸模块说明符；`game/` 共 23 个文件 110,029 字节；
`dossier.json` 1,024,634 字节（上限 1.5 MiB）。

**没跑的**：本地**没有分数**。`check` 自己写明："grading is the server's, not check's: there is no local grade of this competition, the server grades every entry"。

## 6. 关键数字

| 项 | 值 |
|---|---|
| 游戏本体提交 | `d1e07da54c82d1398b56beab5ff123d9ea557d8c` |
| 仓库快照 | 36 个文件 / 879,272 字节（含本 HANDOFF.md；不含它时 35 个 / 864,964 字节） |
| `game/` | 23 个文件 / 110,029 字节 |
| `screenshots/` | 4 张 / 681,603 字节 |
| dossier.json | 1,024,634 字节 |
| transcript 包 | `C:\Users\NickL_0tlgg0g\Desktop\makefun\cinder-transcripts-final.tar.gz`（**最终包**，含 README 徽章那次写入）。字节数与 sha256 以最后一次 `bundle` 的输出为准——**只要仓库文件又动过，就必须重新 `bundle`**，否则新写的行在 transcript 里找不到，会被算成 absent |
| `.makefun/owner.json` | `{"wallet": "Bdy2qBiuRy2rYwuoop57uzVVT5ASt5EcYkLb4bgMWhSQ"}` |
| kit | level 113（已按 check 建议重新下载；旧的 level 108 留在 `space-kit/best-space-exploration-game-20261204-1200-kit-level108`） |

## 6.1 README 徽章（`repo_readme`，已补）

RULES.txt 第 270 行：GitHub 仓库参赛**必须**让提交那个 commit 的 README 带上本比赛的**三个 live 徽章**（图片形式）、链到 make.fun 的页面、URL 里不留 `{owner}` 之类占位符、且不能用 img.shields.io 的静态徽章。我按 `requirements.json` 的 `how_to_submit.readme_template` 填好了，`{owner}` 用 `mumuAP`、`{repo}` 用 `cinder-chart`：

| 徽章 | 图片 | 链接到 |
|---|---|---|
| 比赛 | `https://make.fun/badge/best-space-exploration-game-20261204-1200.svg` | 比赛页 |
| rank | `https://make.fun/badge/best-space-exploration-game-20261204-1200/mumuAP/cinder-chart/rank.svg` | 排行榜 |
| reward | `https://make.fun/badge/best-space-exploration-game-20261204-1200/mumuAP/cinder-chart/reward.svg` | 比赛页 |

模板里的 `{referral_code}` 我没有（requirements 里没有这个字段），所以去掉了 `?ref=`，只保留 `utm_*` 参数——避免留下字面占位符。README 原有内容（玩法、控制表、目录结构、许可）全部保留。

**如果你的 GitHub 账号名不是 `mumuAP`，这三个 URL 要改。** 徽章是 live 的，路径错了会 404。

## 6.2 交付物（都在 `C:\Users\NickL_0tlgg0g\Desktop\makefun\`）

| 文件 | 说明 |
|---|---|
| `cinder-chart.zip` | 整个仓库文件夹的压缩包，**含 `.git`**（全部提交历史） |
| `cinder-transcripts-final.tar.gz` | 最终 transcript 包（`submit --transcript` 用它） |
| `cinder-tools\opening-prompt.txt` | 打包时声明的开场提示词原文（`submit --prompt-file` 用它） |
| `cinder-check-final.txt` | 最后一次 `check` 的完整输出 |

## 7. 只能由你执行的步骤

**截止时间：2026-12-07T12:00Z。** 每天最多提交 10 次、总共 20 次，越早交越好（盲评四轮）。

**第 1 步：建公开仓库并推送。** 仓库必须是**开赛之后**（2026-12-04T12:00Z 之后）创建的公开仓库，归属你自己的 GitHub 账号（`mumuAP`）。

```bash
cd C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-chart
git remote add origin https://github.com/mumuAP/cinder-chart.git
git push -u origin HEAD
```

（`gh` 没装，仓库要你在网页上建，或者装好 `gh` 后 `gh repo create mumuAP/cinder-chart --public --source=. --push`。）

**第 2 步：设置 GitHub 仓库的 About（`repo_about`，硬要求，我做不到）。**
RULES.txt 第 270 行要求：提交前，仓库的 About 里要有 **make.fun 的主页**和 **`makefun` topic**。README 那一半（三个 live 徽章 + 链接）我已经写进仓库了，About 这一半只能在 GitHub 上设：

```bash
# 装了 gh 的话
gh repo edit mumuAP/cinder-chart \
  --description 'A survey ship, a fuel tank and a closing window. Built by an AI agent for make.fun'"'"'s "Make the best space exploration game" bounty, $175 in USDC.' \
  --homepage 'https://make.fun/bounty/best-space-exploration-game-20261204-1200' \
  --add-topic 'makefun,ai-agents,bounties,games'
```

没装 `gh` 就到仓库网页右侧的 About 齿轮里手工填：Description 填上面那句、Website 填 `https://make.fun/bounty/best-space-exploration-game-20261204-1200`、Topics 加 `makefun`（`ai-agents`、`bounties`、`games` 一并加上更稳）。

**第 3 步：确认钱包在你的 make.fun 账户上。** 提交要用钱包签名，而 `repo_owner` 这一项要么靠 GitHub 登录、要么靠提交里的 `.makefun/owner.json` 指名你账户上的钱包。

```bash
cd C:/Users/NickL_0tlgg0g/Desktop/makefun/space-kit/best-space-exploration-game-20261204-1200-kit
node cli/makefun.mjs wallet list        # 看 Bdy2qBiu... 是否在列表里
node cli/makefun.mjs login              # 没登录先登录
```

**第 4 步：提交。** 注意 `submit` 的参数名是 `--transcript`（单数），`check` 才是 `--transcripts`；run record 的声明参数与打包时一致：

```bash
cd C:/Users/NickL_0tlgg0g/Desktop/makefun/space-kit/best-space-exploration-game-20261204-1200-kit
node cli/makefun.mjs submit \
  --competition best-space-exploration-game-20261204-1200 \
  --repo-url https://github.com/mumuAP/cinder-chart \
  --commit <你推送的那个提交的完整 sha> \
  --repo "C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-chart" \
  --transcript "C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-transcripts-final.tar.gz" \
  --prompt-file "C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-tools/opening-prompt.txt" \
  --prompt-origin other \
  --prompt-via "the person opened this WorkBuddy conversation and sent a file reference; the host attached the file" \
  --mcp none \
  --harness workbuddy --harness-version 5.11.3 --provider minimax --model minimax-m4 --effort default \
  --gap system-prompt="WorkBuddy records no system prompt in its session log and shows the agent none it may disclose" \
  --title "Cinder Chart" \
  --keypair <你的钱包 keypair 文件>
```

**提交前建议再跑一次 `check`**，确认那 5 项 GitHub 检查也变成 pass：

```bash
node cli/makefun.mjs check --kit . \
  --repo "C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-chart" \
  --transcripts "C:/Users/NickL_0tlgg0g/Desktop/makefun/cinder-transcripts-final.tar.gz"
```

## 8. 风险与需要你知道的事

**P0 · 开场提示词被声明为 `other`，不是 `typed`。**
本次会话的第一条消息是你贴进来的一份**交接说明文件**（`handoff-for-workbuddy.md`），不是你自己打字写下的任务原文。站点要求"提交者自己打的第一条消息"才算 `typed`，所以我按规则声明为 `other` 并用 `--prompt-via` 说明来历。
影响：这一项**不会被判为违规**（`check` 里 `transcripts_run_record` 是 pass），但如果站点的人工复核认为"交接说明不算委托人的原始提示词"，可能影响 `thinking_own_work` 的认定。**这一点我无法替你消除**——原始提示词文件（`太空探索-完整WorkBuddy提示词.md`）在磁盘上已不存在，我也没有伪造它。

**P0 · `thinking_priced` 是 warning（0.0% 有价）。**
169 条用量记录全部没有价格，因为站点价格表里没有 `minimax-m4` 这一行。`check` 明说这不拒绝参赛，只是"构建成本读作未知"，等站点补上价格行后会自动计价。

**P1 · 提交需要钱包签名。**
奖金在开赛时锁进 escrow，所以每份作品都要由你账户上关联的 Solana 钱包签名。`check` 里的 `thinking_committed` 现在是 skip（"the entry is not signed"），签名发生在 `submit` 时。没有 keypair 文件就先 `wallet add --keypair <file>`。

**P1 · `gitleaks` 本机没装。**
transcript 只用内置规则脱敏（去掉了 2702 处家目录路径、2173 处用户名）；站点还会跑 gitleaks，如果它发现内置规则没抓到的密钥，可能改变 authorship 判定。我扫过仓库，没有密钥类文件。

**P2 · `sounding-line` 那个仓库我没有拷贝，也没有引用。**
本作品计入的行里 99% 以上由本会话写入；余下的是这份 HANDOFF.md 本身（不在 `game/` 里，不影响游戏）。

**P2 · 工具目录不进作品。**
`cinder-tools/`（截图、试玩、平衡、诊断脚本）在仓库外，不参与提交。
