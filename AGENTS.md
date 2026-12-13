# 开发规范(参考 tool-inspection AGENTS.md 结构制定)

结构参考 lirenjie95/tool-inspection 的 AGENTS.md,结合本项目纯前端、零依赖单测的实际制定。

## 分支约定 / Branching Convention

- 主分支固定为 `master`,受分支保护,所有变更必须通过 PR 合入。
 The main branch is always `master`. It is protected; all changes must go through a PR.
- 开发分支固定为 `slave`。新开发从 `master` 检出 `slave` 分支;如果 `slave` 已被占用,则依次使用 `america-slave`、`oceania-slave`、`africa-slave`、`europe-slave`、`asia-slave`。
 The development branch is always `slave`. Check out `slave` from `master`; if taken, use the continent-prefixed fallbacks in that order.
- 开发完毕后推送到远程 `slave` 分支即可;本次开发不发 PR、不合并 `master`,后续处理由用户决定。
 When development is done, push the `slave` branch to the remote; do not open a PR or merge into `master` for this round — the follow-up is the user's call.
- 是否打 tag 以及 tag 版本号(`vX.Y.Z`)根据本次修改的内容决定。
 Whether to tag and which version (`vX.Y.Z`) is decided by the content of the change.

## 测试与检查 / Tests & Checks

- 运行测试 / Run tests: `node tests/run.js`(零依赖单测,覆盖全部 `tests/*.test.js`)
- 无 lint 工具;遵循现有代码风格(ES Module、每个源文件头部注释说明依据来源)。
- 涉及 UI 的改动需过 README「手工测试清单」中的相关条目;仅纯逻辑改动(校验/解读/提示词)以单测为准。

## 本次开发范围 / Scope(同步上游参考更新)

参考仓库 eyaeya/xiaomi-central-hub-gateway-cli 自基线 b5adee48(2026-07-30)至 master(2026-12-13)的更新中,与本地 .bak 解析/模拟/编辑/AI 生成范围相关的内容:

- `node-catalog.md`:日出/日落卡(alarmClock)canonical 契约与建立规范 —— `sunset` 型含 `isSunset/offset(有符号整数分钟)/latitude/longitude`,固定时刻(`periodicAlarm`)无需坐标;日期过滤仅 `{}` / `{inHoliday:boolean}` / `{day:[0..6]}`。
- `device-semantics.md`:按设备规格填写过滤条件与动作输入 —— int 集合用 `include` 数组、事件参数逐条过滤(`arguments[]` 条目的 dtype/operator/v1/v2)、string 用 `=`、动作入参 `ins[]` 支持字面量或变量引用(scope+id)。

明确不同步(超出本项目范围,README「支持范围」已声明):米家 App 云端自动化(app-automation/app-rule-schema)、选侧与排障(automation-targets)、云工作流、网关发现、米极桥、习惯学习、照明公式等 CLI/产品功能。
