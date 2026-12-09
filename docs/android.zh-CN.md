# 星布谷地助手 Android 0.2.0

本版在 MaaFwApp 的 Android 运行环境上提供截图识别与授权触屏诊断。诊断任务使用应用内置靶面。钓鱼、赶海、捕虫、巡逻、统计和手机游戏截图模板安排在后续阶段。[兼容性报告](compatibility.zh-CN.md)

## 从源码构建

需要 JDK 17、Python 3.11 或以上、Android SDK 和 Git。Gradle wrapper 使用 9.4.1，默认只打包 ARM64，最低 Android 9（API 28）。

```bash
sdkmanager 'platforms;android-37.0' 'build-tools;36.0.0' 'ndk;28.2.13676358' 'cmake;3.22.1' platform-tools
python scripts/setup_maa_framework.py --tag v5.14.2 --abi arm64-v8a
BUILD_NDK_VERSION=28.2.13676358 BUILD_VERSION_NAME=0.2.0 BUILD_VERSION_CODE=5 \
  ./gradlew :app:assembleDebug :app:testDebugUnitTest
```

构建脚本会校验 ARM64 Framework 压缩包 SHA-256，再展开原生库。项目默认读取 `petit-profile.yaml`。输出为 `app/build/outputs/apk/debug/app-debug.apk`，包名 `com.aliothmoon.maafw.petitplanet`。Debug APK 使用本机构建的调试签名。覆盖安装必须使用相同签名。升级前可用设置中的配置备份导出任务配置。

在 Linux 上可额外测试原生 Pipeline。该测试用可控画面运行真实 MaaFramework，覆盖截图输出、两种屏幕比例、靶标缺失与点击未确认。

```bash
python -m pip install --no-deps 'maafw==5.14.2' 'StrEnum==0.4.15' 'numpy==2.3.5' 'Pillow==13.0.0'
python tests/test_diagnostic_pipeline.py -v
```

## 安装与自检

1. 安装 ARM64 APK 与 Shizuku。在 Shizuku 中启动服务。支持无线调试的 Android 设备可在手机上完成启动，不需要 Windows 电脑或 root。
2. 打开助手。在首页检查 Shizuku 状态，点击连接并授权，按引导启用悬浮窗。服务未运行时可打开 Shizuku，启动后返回首页重新连接。
3. 保持前台模式。任务页添加并启用「测试截图识别」，确认触屏验证未同时启用。返回首页，打开悬浮控制，然后点击「打开诊断靶面」。
4. 从靶面上的悬浮面板开始运行。模板命中后，日志显示识别成功，Framework 写入一次 PNG。可在运行日志目录的 `screencap/` 中检查截图。
5. 返回任务页，只启用「测试触屏」。重新打开靶面并运行。识别后执行一次点击，从截图匹配改变后的图案。点击未送达或当前画面不匹配时在超时后失败。每次重新进入靶面都会重置靶标。
6. 可在悬浮面板停止任务，并从设置查看或导出运行日志。若悬浮面板遮住靶标，先移动悬浮按钮再重试。

此版本使用手动 APK 更新。默认包不配置联网更新源或遥测服务。游戏自动化可能违反服务条款并导致账号处罚，使用前请以游戏官方规则为准。

两项任务也可以同轮启用。截图识别接受靶标点击前和点击后的图案。每轮开始前重新打开靶面；触屏测试仍需要点击前的靶标。

## 实机验证清单

- Android 17 ARM64 实机已通过前台截图识别、触屏验证和任务取消。0.1.1 实机已通过先触屏、后截图的同轮诊断。
- Shizuku 未安装、未启动、拒绝授权、授权成功及运行中撤回授权。分别查看状态、恢复连接和停止响应。
- 16:9 与 20:9 设备横屏下的截屏命中、PNG 生成、靶面点击与第二次命中；另测非靶面和遮挡，确认没有注入触屏。
- 任务执行中停止、重复启动与任务超时，以及日志留存和配置备份恢复。
- 真实游戏的手机模板与 OCR、行走及视角控制分别标定，以便后续接入钓鱼、赶海、捕虫。
- 核对游戏能否在虚拟屏启动、渲染和收取触控；对照锁屏、前后台切换、电量和温控策略。MaaFwApp 自带虚拟屏模块，此处尚无游戏实测结果。

## 手机定点钓鱼观察

只勾选「定点钓鱼观察（草鱼）」，切到前台模式。打开游戏并装备鱼竿，在钓点从悬浮面板启动任务，然后手动抛竿、上钩后手动收线。日志会依次显示识别到咬钩黄环、识别到草鱼鱼获。任务全程不操作游戏，只有识别到「草鱼」奖励提示才成功。咬钩前最多等待 45 秒，咬钩后最多等待鱼获 12 秒。

### 标定与回放结果

首段手动样本为 1920 × 1080 横屏、30 fps、约 15 秒，共 455 帧。画面包含鱼竿按钮、按住时的瞄准圈、放线后的浮漂、咬钩提示和鱼获结果。右下鱼竿按钮中心约在画面宽度的 86.3%、高度的 73.1%。

- 等待期间按钮保持普通状态。约 8.8 秒按键出现黄色环，鱼附近出现钩形提示。用按钮附近的亮金环做离线回放匹配，在 8.83–9.43 秒和 9.67–10.27 秒各命中一段。两段属于同一次钓鱼，后续状态机在一次抛竿中只确认一次咬钩。
- 约 10.7 秒可见鱼获展示。末尾对白写明这次首次钓到草鱼。首次提示的文案仅用于标定当前样本，识别普通鱼获需补普通结果画面。
- 第二段为 2160 × 1214 横屏、约 12.6 秒。右下黄环约 7.2 秒出现，约 9.5 秒在左侧显示短暂的「草鱼」奖励提示。两段录屏以 1280 × 720 输入 MaaFramework 回放，均按顺序识别到黄环和草鱼提示，触屏回调次数为零。可运行 `python tests/replay_fishing_observation.py <录屏文件>` 复核，需安装前文的 Linux 测试依赖和 FFmpeg。
- 当前识别范围限草鱼，尚无其他鱼类和不同界面缩放的实机结果。录屏未纳入源码或 APK。OCR 模型来源和许可见 [PP-OCRv6 声明](../maa-resources/resource/model/ocr/NOTICE.md)。

## 版权和第三方来源

本移植及 MaaFwApp 基线采用 AGPL-3.0，保留根目录许可证和原项目声明。诊断 PNG 由本移植制作。MaaPetit 在阶段一用于源码审查，许可证与第三方声明留在其锁定的仓库版本。当前 APK 的任务运行依赖 MaaFramework Android（LGPL-3.0），以及 MaaFwApp 原有的 Shizuku、AndroidX、Kotlin、JNA 和其他依赖。库与版本可在 Gradle 版本目录核对。[AGPL-3.0](../LICENSE) · [MaaFramework 许可](licenses/MaaFramework-LGPL-3.0.md) · [MaaFramework v5.14.2 对应源码与发布包](https://github.com/MaaXYZ/MaaFramework/releases/tag/v5.14.2) · [Gradle 依赖版本](../gradle/libs.versions.toml)

使用对应版本的工程源码可重建 APK，构建前可替换 `app/src/main/jniLibs/arm64-v8a/` 下的兼容 LGPL 动态库并使用自己的签名。分发 APK 时随包提供该版本的完整对应源码或同等获取方式。
