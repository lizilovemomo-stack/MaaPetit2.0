# MaaPetit v0.2.3 Android 兼容性报告

MaaPetit 从 GitHub 的 `refs/tags/v0.2.3` 以 detached HEAD 检出。远端标签与本地 HEAD 均为 `4672e9204d6f7573937bb2aa648b7060a19630db`。MaaFwApp 基线为 `1736e50deef562dc7bc0addf7c232a64897b55ac`。MaaFramework 运行库选用原版依赖的 `v5.14.2` ARM64 Android 产物。以上版本见 [版本锁](upstream.lock)。

## 可直接移植

| 范围 | 结论 |
| --- | --- |
| MaaFramework 标准能力 | PI V2 的 `task`、`resource`、选项与导入机制，以及 Pipeline 的 OCR、TemplateMatch、Click、Swipe 等原生节点可以复用；是否能直接运行仍取决于资源、控制器、ROI 与屏幕布局。 |
| 独立规则 | `agent/fish_rarity.py` 的鱼类品质及焕彩分类、`agent/fishing_stats.py` 的结果与汇总口径、`agent/daily/clock.py` 的游戏日算法可移植。Android 需要重新接入真实任务结果与本地存储。 |
| 游戏日 | 上游 `agent/daily/clock.py` 记录 UTC+08:00 每日 06:00 重置，周一 06:00 周重置，并引述配置来源。此结论来自固定版本源码，仍需用目标服务区账号观察跨日；提供可配置时区和时间边界。 |
| MaaFwApp | 保留 Compose、Shizuku 状态与授权、特权 Binder、Native Controller、运行通知、日志、停止和配置备份。Android 运行桥有原生截图和多点触控能力。 |

## 修改后可移植

| 范围 | 需修改的部分 |
| --- | --- |
| `interface.json`、`options/`、`tasks/` | 原版 PI v2 只有 Win32、`agent_OS: win` 和 `python.exe`；MaaFwApp 识别 `Adb` PI 描述并在设备执行 Native Controller。替换 Windows 控制器、游戏启动和按键选项，移除 Mirror酱、自动更新与遥测配置，逐项重接任务入口。 |
| `resource/pipeline/` | `common.json` 含原生 OCR/图像节点，但核心入口调用 Custom；`exploration.json`、`runtime_options.json` 与 `game_keys.json` 尤其依赖自定义 Agent。应逐个验证并选择重写的入口。 |
| `resource/image/` | 对话、鱼竿、咬钩、互动、捕虫及工具图标可作手机标定的候选。`interact_f.png`、键帽、节奏键与 PC 工具轮盘不适用。手机比例、显示裁切、UI 缩放和截图质量需采样。 |
| `resource/model/ocr/` | `det.onnx`、`rec.onnx`、`keys.txt` 是上游 PP-OCRv6 small 模型和词表，ONNX 与文本自身不含 Windows 代码。ARM64 发行库有 OCR 推理依赖。装置上的模型加载、识别质量、字库编码与性能待验证。 |
| 鱼影、赶海模型 | `fish_det.onnx`、`coastal_seg.onnx`、`reticle_cls.onnx` 是候选；`coastal_ai.py`、`fishing_vision.py` 和 `ort_ctypes.py` 的 DLL 解析、张量输入和阈值需要移植与验证。Windows 采样得分不可直接视作手机精准度。 |
| 运行统计与计划工具 | 鱼获身份、计数、品质、日期与绘图计算可复用；统计文件写入与 Tauri/React 展示改为 Room/Compose。只按真实确认事件登记，未知售价保留空值，`material_prices.json` 不视为全品类实时鱼价。做菜、领奖、进食、自动拾取等先复用规则，再适配手机交互。 |

## 需要重新实现

| 范围 | 需重写的部分 |
| --- | --- |
| `agent/` 控制 | `mouse_guard.py`、`game_keys.py`、`navigation/controller.py`、`action/start_game.py`、`action/close_game.py` 与 `start_game.py` 含 Windows 窗口、鼠标/键盘或 `ctypes` 调用。触屏长按、连续摇杆、镜头与多点触控走 Android Native Controller。自定义识别与动作需换实现或在移除 OS 依赖后重建 Python Agent。 |
| 钓鱼、赶海、捕虫 | `action/fishing.py`、`action/coastal_fishing.py`、`action/exploration.py` 保留可参考的事件顺序、识别和状态规则。需重写工具切换、目标接近、收线/拾取/捕捉确认、失败退出与重试。海鲜优先级放在巡逻任务选择处。 |
| 3D 路线 | `navigation/` 与 `resource/data/*_atlas.npz` 结合 PC 镜头、转角及地 landmarks。视觉地标和分段状态可复用设计；Android 重新标定摇杆、转向、障碍与偏航，位置模糊时暂停。先采用半自动航点。 |
| `client/` | Windows 桌面 Tauri/Rust/React、原生窗口与托盘不适用于手机。MaaFwApp 的 Compose 页面和执行框架可作为入口；游戏统计、路线与五页主题 UI 单独实现。 |
| `build/`、`requirements*` | `build/installer/` 是 NSIS，`runtime.lock.json` 与 `requirements.lock` 锁 Windows x64 / CPython 3.12 的二进制和哈希。`requirements.txt` 中 maafw、MaaAgentBinary、NumPy、OpenCV、SciPy 需核查 Android ARM64 运行包；MaaFwApp 的 MaaAgentCoreAndroid 可提供解释器与 Maa 支持，无法直接复用桌面 wheels/DLL。 |

## 暂不支持

- Windows 桌面启动、按键映射、托盘、窗口捕获、桌面部署与更新。
- `ai/` 的 Windows 辅助安装技能和桌面 MCP 服务。Android 首阶段无 MCP 集成。
- 游戏内存、注入、协议或进程数据读取相关的功能均不接入。
- 游戏虚拟屏、锁屏继续、温控策略、真实 OCR 与游戏内核心模块需分别实机验证。本阶段仅交付运行链路与诊断任务。

## Android 架构与验证顺序

Gradle 将 Android 专用 PI v2 打入独立包。Compose 提供任务界面、权限引导与日志。切到 Shizuku 授权的特权服务后，MaaFramework 使用 Android Native Controller 捕获屏幕和注入可见触摸。先用本应用受控靶面验证截图、模板命中与点按，然后采集用户授权的真实手机画面，区分横屏比例及 UI 缩放，验证前台后再验证游戏虚拟屏兼容性。

MaaPetit 与 MaaFwApp 均采用 AGPL-3.0；MaaFramework 采用 LGPL-3.0。Windows 上游的 `THIRD_PARTY_NOTICES.md` 单独记录图像、模型和其他依赖许可。参照该清单逐项决定可分发资源，保留原始声明和相应源码。本阶段 APK 使用自行制作的诊断模板。公开分发时，应随 APK 提供对应源码和可重建配置，并保留依赖声明及 LGPL 组件的对应源码获取和替换方式。

游戏规则与账号处罚风险见安装文档。两款上游和协议来源见 [MaaPetit v0.2.3](https://github.com/architect9331/MaaPetit/releases/tag/v0.2.3)、[MaaFwApp 基线](https://github.com/Aliothmoon/MaaFwApp/tree/1736e50deef562dc7bc0addf7c232a64897b55ac) 与 [PI V2](https://github.com/MaaXYZ/MaaFramework/tree/v5.14.2/docs/zh_cn)。
