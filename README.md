# 全能打卡助手

> 个人一站式打卡工具：习惯打卡 · 学习打卡 · 运动打卡 · 目标打卡 · 任务清单打卡
> 一套前端同时是 **Android APK（WebView 混合应用）** 和 **网页版**。

## 一、功能一览

| 模块 | 能力 | 对应工具 |
|---|---|---|
| 打卡核心 | 每日 / 隔日 / 每周 / 每月循环、打卡 / 补卡 / 请假 / 跳过 / 撤销、备注 + 心情 + 配图 | FastLog + 倍刻List |
| 任务清单 | 增删改、分组、批量开关、权重 1~5 星、优先级、5 套模板一键复制 | 倍刻List |
| 首页 / 日历 | 迷你日历 + 任务卡片、整月日历视图 + 当天明细、补卡入口 | 排版小动物 |
| 统计 | 完成率、当前/最长连续、总次数、加权积分、近 7 天柱状图、分类占比、任务排行、月度热力图 | 排版小动物 + FastLog |
| 成就 | 8 枚徽章（7/30/100 天等）、等级、解锁动画、打卡成功卡片 | MJStudio + 排版小动物 |
| 海报 | 今日打卡海报 / 成就纪念图（1080×1440 Canvas）、保存到「下载」、系统分享 | MJStudio |
| 日志 | 全量打卡流水、按类型/分类/时间筛选、断卡自动记录 | FastLog |
| 导出 | 文本台账 .txt、CSV 台账 .csv、全量备份 .json、从 JSON 恢复 | FastLog |
| 其他 | 浅色/深色/跟随系统、8 种主题色、4 种卡片样式、每任务提醒（本地通知）、自定义分组、自定义配图上传 | 排版小动物 / MJStudio |

## 二、文档

| 文档 | 内容 |
|---|---|
| [docs/01-产品需求文档PRD.md](docs/01-产品需求文档PRD.md) | 功能架构、模块划分、四个工具的能力映射、统计口径、成就体系 |
| [docs/02-页面原型描述.md](docs/02-页面原型描述.md) | 首页 / 日历 / 清单 / 统计 / 成就 / 日志详情 6 个页面的线框与交互 |
| [docs/03-配套配置方案.md](docs/03-配套配置方案.md) | FastLog 日志存储结构、倍刻List 模板结构、成就与提醒配置 |
| [docs/04-实现思路与代码框架.md](docs/04-实现思路与代码框架.md) | 架构图、模块边界、关键算法、目录结构、CI 打包说明 |
| [docs/05-使用流程.md](docs/05-使用流程.md) | 四工具联动时序、日常操作步骤、周复盘、备份迁移 |

配置文件：
- `config/fastlog.schema.json` —— FastLog 日志条目 JSON Schema
- `config/beike-list.templates.json` —— 倍刻List 分组预设 + 5 套清单模板

## 三、目录结构

```
allin-checkin/
├── .github/workflows/android-build.yml     # 云端打包 APK
├── android/                                # Android 工程（Java + WebView）
│   ├── settings.gradle.kts / build.gradle.kts / gradle.properties
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/coco/checkin/{MainActivity,ReminderReceiver}.java
│       ├── res/…
│       └── assets/www/                     # 前端（同时就是网页版）
│           ├── index.html
│           ├── css/app.css                 # 排版小动物主题层
│           └── js/{core,modules,engine,views,app}.js
├── config/                                 # FastLog / 倍刻List 配置
├── docs/                                   # 5 份文档
└── README.md
```

## 四、构建 APK

推送到 `master` 分支即自动触发 GitHub Actions：
**Actions → Build APK → 对应运行记录 → Artifacts → `allin-checkin-apk`**，解压得到 `allin-checkin-debug.apk` / `allin-checkin-release.apk`。
同时会自动创建 Release，可直接在 Releases 页面下载 APK。

本地构建（需要 JDK 17 + Android SDK 36）：

```bash
cd android
gradle assembleDebug          # 产物：app/build/outputs/apk/debug/app-debug.apk
```

## 五、网页版运行

```bash
cd android/app/src/main/assets/www
python -m http.server 8080
# 浏览器打开 http://localhost:8080
```

> 网页版与 APK 共用同一套代码与同一份本地数据格式（localStorage），只是文件导出降级为浏览器下载、提醒降级为页面提示。

## 六、数据存储

| 键 | 内容 |
|---|---|
| `localStorage["occ_state_v1"]` | 设置、分组、任务、记录索引 `records[date][taskId]`、日志 `logs[]`、成就、海报缩略图索引 |
| `localStorage["occ_img_<id>"]` | 图片素材（压缩后的 dataURL：上传图 ≤480px / JPEG 0.72，MJStudio 生成图为 SVG） |

> 迁移到真实 FastLog / 倍刻List / 排版小动物 / MJStudio 服务时，只需保持 `js/modules.js` 中四个对象的 API 不变，把内部实现换成 `fetch`。
