# APOGEE · V3（深石墨 / 暖陶瓷白 双主题）

基于 `APOGEE-Ceramic-V2` 派生的独立新项目，原版（`quiet-orbit` / `outputs/APOGEE`）与 V2 均未改动，
`project.json` 标题为 **APOGEE · V3**，可与旧版并存。入口：`index.html`（Wallpaper Engine `web` 类型）。
采集器 / 监控脚本说明沿用 `README-APOGEE-original.md`。

## 导入 Wallpaper Engine
1. 把整个 `APOGEE-V3` 文件夹复制到
   `E:\SteamLibrary\steamapps\common\wallpaper_engine\projects\myprojects\APOGEE-V3`。
2. 重启 Wallpaper Engine 或刷新「已安装」，选中 **APOGEE · V3**。
3. 天气仍沿用青岛经纬度；CPU/RAM 继续读本机 `127.0.0.1:8771`（`start-monitor.cmd`）。

## 切换主题
- **Wallpaper Engine**：属性面板第一项「主题 / Theme」：`深石墨 / Graphite`（默认）或 `暖陶瓷白 / Ceramic`，即时生效、无需刷新。
- **浏览器预览**：`index.html?theme=graphite` / `index.html?theme=ceramic`，可叠加 `?dock=0` / `?dock=0.225` / `?dock=0.28`。
- **默认值**：`config.js` 第 13 行 `theme`、第 14 行 `dockWidth`。
- 优先级：WE 属性 > URL 参数 > `config.js`。

## 调参位置
| 项目 | config.js | project.json 属性 | 代码 / CSS |
|---|---|---|---|
| 主题 | `theme`（13 行） | `theme`（combo） | `theme.js` → `<html data-theme>` + CSS 变量 + `apogee:theme` 事件 |
| 左舷停靠区宽度 | `dockWidth`（14 行，默认 0.225 → 2560 下 576px；0 隐藏） | `dockwidth`（0–0.35，紧挨主题项） | `--dock-width`、`.dock`；地球见下方公式 |
| 哑光颗粒 | `grainOpacity`（15 行，默认 0.014） | `grain`（0–0.05） | `.matte-grain`、`assets/ceramic-grain.png` |
| APOGEE 铭牌大小 | `wordmark.scale`（17 行，1 = 168px 宽） | `wordmarkscale`（0.6–1.6） | `.project-mark` |
| 彩带动效 | `railFlow.enabled`、`railStartup`、`railIntro` | `railflow` | `rails.js` |
| 两套主题配色 | `palettes`（按键覆盖） | — | `theme.js` 的 `PALETTES` |
| 地球位置 / 大小 | `globe.centerX / centerY / size` | `showglobe`、`rotateglobe` | 居中公式见下；`earth.js` 着色、`.earth-globe` |
| 网格浓度 | `decorationOpacity` | `decorations` | `.surface` |

`PALETTES` 关键键：`bgLight/bgDeep`（主画布渐变）、`dock/dockSeam/dockShadow`（停靠区、1px 分缝、内凹阴影）、
`gridRgb/gridMajorAlpha/gridMinorAlpha`、`ink/quietInk/mark/markO/rule`（遥测区与铭牌）、
`ocean/oceanDeep/land/landShade/coast/rim/ambient`（地球着色）、`rail1` 至 `rail5`（彩带颜色）。
五条彩带的 SVG 路径同时供底色和亮色使用。切换主题时，通过 CSS 变量更新颜色。

## 地球随停靠区宽度居中
设 `dock` 为屏宽比例（0–0.35），`centerX` 为默认停靠宽度 0.225 时地球在剩余右侧画布上的位置（默认 0.42）：

```
remainCx(dock) = 0.5 + (centerX - 0.5) * (dock / 0.225)
globeX         = dock + (1 - dock) * remainCx(dock)
```

- `dock=0`：停靠区、1px 分缝线和内凹阴影完全隐藏，网格铺满全屏，`globeX = 0.5`（全画布正中）。
- `dock=0.225`：`remainCx = 0.42`，`globeX = 0.5505`，与原先构图一致（2560 下地球中心约 1409px）。
- `dock=0.28`：地球自动右移，居中于剩余 72% 右侧画布（略偏左，给遥测区和彩带留白）。

两套主题共用此调节；WE 属性面板拖动或 `applyUserProperties({ dockwidth })` 均即时生效。

## 彩带与整分提示

开场五条彩带从底边沿斜段向上显现，经过弯道后抵达顶端，约 1.8 秒。随后橘色线头从左向右划过，沿途留下白线，约 0.36 秒后停在右端。五个横缝固定。待机时每到半分，前四条按分钟轮换，其中一条从底部向上走一次柔光。整分时橙轨单独走一次琥珀色柔光。每次约 3.6 秒。

Wallpaper Engine 属性「彩带动效（上行与整分提示）」控制两种效果。浏览器使用 `?flow=0|1` 或 `railFlow.enabled`。`railStartup: false` 可单独跳过开场。`railIntro.staggerMs` 和 `totalMs` 调整开场时间。减少动态模式显示静态色带。暂停时开场冻结，过期的整分提示跳过。

## 实现要点
- 左侧停靠区：纯色哑光面板 + 1px 分缝线 + 约 16px 渐隐内凹阴影，无任何文字。网格只铺在右侧主画布；宽度为 0 时整块隐藏。
- 地球：沿用原 Natural Earth 贴图与 WebGL 正射着色器，贴图仅作海/陆/海岸线遮罩，由主题配色重新着色，
  左上主光 + 右下暗部 + 边缘暗角 + 极弱陆地起伏；投影阴影为单独的模糊圆盘。仍 4 分钟一圈，无 WebGL 时走 D3 静态回退（同样跟随主题）。
- 地球按 Wallpaper Engine 的帧率上限自转，默认最高 30 fps。彩带使用浏览器的位移与透明度动画。
- APOGEE 铭牌移入右上遥测区，位于细横线正上方、与时钟/日期/天气/CPU·RAM 同一右缘；顶部中央留空。
- 五条彩带为 100% 不透明哑光实色（#4A6680 / #64806D / #D9C7A6 / #C5954D / #C5613A），去掉了 V2 的双重半透明。
- 系统偏好减少动态时，地球和彩带保持静止，右上的时钟照常显示本地时间。
