# APOGEE · 远地点

浅青灰色的 NASA-punk / 复古工业风 Web 动态壁纸，面向 Wallpaper Engine，也可用浏览器预览。原生 HTML、CSS、JavaScript，无构建步骤。

![APOGEE 壁纸预览](preview.jpg)

## 功能

- 右上角本地时间（含小号秒数）、日期、星期与天气。
- 左下角 Natural Earth 真实地理轮廓地球仪，4 分钟自转一圈；原生 WebGL 绘制，默认 30 FPS，可调至 60 FPS，遵守 Wallpaper Engine 的帧率限制。
- 全屏细工程网格、低对比几何纹理与五条工业曲线；曲线只在加载时播放一次约 3 秒的启动动画。
- CPU / 内存读数收在时钟和天气下方，由本地辅助服务提供真实数值。
- 支持暂停、减少动态效果；地图与字体不依赖外部 CDN。

## 快速预览

直接打开 index.html 即可显示壁纸。天气需联网，CPU / 内存需辅助服务。

已安装 Node.js 18 或更高版本时，可运行：

```sh
npm start
```

然后打开 http://127.0.0.1:8771 。项目没有 npm 依赖，无需 npm install。

Windows 双击 `start-monitor.cmd` 启动系统自带的 PowerShell 采集器，后台运行，不需安装 Node 或保持控制台窗口。双击 `stop-monitor.cmd` 停止当前目录的采集器。第一次连接可能需要数秒；CPU / 内存约每 3 秒刷新。

需要登录后自动启动时，双击 `install-monitor-startup.cmd`；撤销用 `uninstall-monitor-startup.cmd`。它只设置当前用户的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 中 `APOGEE Monitor` 项，不需管理员权限。安装后请勿移动项目目录；移动后需重新安装自启。默认不启用自启，卸载自启不会停止当前实例。

服务仅监听 `127.0.0.1:8771/metrics`。同一端口重复启动会复用已运行的 Windows 采集器；若旧 Node 服务占用端口，先从旧目录停止它，不会擅自结束其他程序。端口可通过 PowerShell 脚本的 `-Port` 参数调整，同时修改 `config.js` 的 `system.endpoint`。

CPU 使用 Windows `% Processor Time` 忙碌时间计数器，内存为总物理内存减可用物理内存。任务管理器的版本、计数口径和采样窗口可能不同，因此不承诺逐帧完全一致。接口提供 `cpuMetric: "processor-time"` 标记口径。采集器按请求采样，壁纸暂停时不持续查询指标。

服务未启动时整行读数隐藏；连接失败一次显示 `--`，连续两次失败后隐藏。重试间隔从 3 秒逐渐延长到 30 秒，恢复后自动显示。Node 的 `monitor.cjs` 仍作为开发预览与跨平台备选，CPU 口径同为忙碌时间；Windows 日常使用推荐上述 PowerShell 版本。

## Wallpaper Engine

1. 将整个源码文件夹放在独立目录，把 index.html 拖入壁纸编辑器的“创建壁纸”区域。
2. 保留项目自带的 project.json 属性与 preview.jpg 封面；如导入流程重建了 project.json，将本项目的 general.properties 合入生成文件，再重新加载项目。
3. 应用壁纸后，可以在右侧属性里选择信息位置、显示开关、地球自转与天气城市。
4. CPU / 内存需要运行采集器；Wallpaper Engine 不会自动执行辅助程序。导入后也可从原始源码目录启动采集器，或在安装目录使用成套启动脚本。

## 配置与天气城市

默认构图为右上信息区与右侧工业曲线共用 5% 右边距，地球直径约 52% 屏高，中心位于屏幕横向 35%、纵向 57% 处。左侧图标区和底部任务栏留出空间。信息区在高分辨率下自动放大，并可叠加手动缩放。几何曲线保持装饰用途，不显示模拟的磁盘或网速数据。

默认天气为北京示例位置，不会自动定位。修改 config.js 中的 weather.city 或经纬度，保存后重新加载页面。city 非空时优先按城市名查找；留空时使用固定经纬度。

Wallpaper Engine 的“天气城市”下拉框提供 20 个常用城市及“自定义”。默认自定义以保留已有位置；预设城市使用代表性中心坐标，切回自定义会恢复原设置。天气来自 Open-Meteo，每 30 分钟更新，失败保留 6 小时内的该位置缓存，否则显示 --。

config.js 也可修改地球透明度、转速、初始朝向、最高帧率、背景装饰浓度和开机动画开关。WebGL 不可用时显示静态地球。

## 开发与验证

```sh
npm test
```

测试覆盖时间跨日、暂停恢复、天气缓存与城市切换、CPU 采样、断线退避与自动隐藏、高分辨率缩放、GPU 绘制控制和单次开机动画状态。Windows 下另验证 PowerShell 采集器的大容量内存计算。实际帧率与外观仍需在目标浏览器或 Wallpaper Engine 中检查。

当前维护源码为 `outputs/APOGEE`；工作区内 `outputs/quiet-orbit` 是旧版备份，不再作为打包或安装来源。

## 数据与第三方组件

- 地图：Natural Earth 1:50m 陆地数据，公有领域；4K 本地地图纹理由其坐标生成。
- 天气：Open-Meteo（https://open-meteo.com/）。
- 静态兼容回退使用 D3 地理模块，许可证保存在 assets/vendor/。
- 数据处理说明与来源见 [assets/SOURCES.md](assets/SOURCES.md)。
