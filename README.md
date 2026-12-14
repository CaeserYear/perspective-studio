# 镜头草稿台 · Perspective Studio

用简单的三维模型搭出动画背景，安排摄影机运动，再把逐帧透视参考导入绘画软件。适合在画原画之前检查构图、镜头节奏和角色遮挡。

## 五分钟试拍

1. [下载单文件版](https://raw.githubusercontent.com/CaeserYear/perspective-studio/main/perspective-studio.html)（右键另存为），用桌面 Chrome 打开。无需安装或联网。
2. 点左上角场景名，选择「放学后 · 运镜示例」。按 **C** 进入镜头台，按空格播放。第 38 帧穿过课桌，第 86 帧切到桌边，第 124 帧对准电脑。
3. 调整机位，点「应用镜头」，保存 JSON 工程。浏览器只暂存最近一份。
4. 导出 PNG 序列或分层 ZIP。解压后用 Animate 打开 Shot.xfl，在背景和前景之间画角色。也可以从 LIBRARY 取出 PNG。

详见[使用说明](使用说明.txt)和[示例工程](examples)。AE 上色脚本仅通过模拟接口测试，尚未在 AE 中实测。

## 构建

在仓库根目录运行 `python3 build.py`，即可从 `src/`、`original.html` 和内置示例重建 `perspective-studio.html`。仅使用 Python 3 标准库。

## 源码导览

- models.js 和 renderer.js 定义物件库、局部坐标、三维投影、遮挡和拾取。
- library.js 提供新增的单件与成套空间，catalogue.js 渲染缩略图和布置入口，position.js 通过表面拾取和工作面生成世界坐标参考点。
- terrain.js 和 sculpt.js 管理地面、墙板和局部表面修改。cuts 使用局部米制坐标 u、v，以面中心为原点。每个面最多 12 项，外接矩形不能重叠。贯穿时同时切除背面，reverseFace 切换加工方向。
- palette.js 通过 paletteId 和 palette 记录色组。独立线稿在上，flat 渲染按可见性分配色面，导出 PNG、颜色表、可选 AE JSX。脚本只在模拟接口验证过，本机未安装 AE。
- guides.js 和 stage.js 处理灭点、延长线、地面反投影、锁线、建模与机位操作。
- motion.js 的 Motion.sample 是取景、主画布、PNG、XFL 和色组的共同采样入口。timeline.js 处理主界面的关键帧。每帧从 1 开始计数，帧距除以 fps 得到时间间隔。
- director.js 管理试拍与应用，shotui.js 和 director.css 定义镜头台，shotmap.js 为正交视图，shotstrip.js 和 shotstrip.css 为机位缩略图，cinecanvas.js 管理时间轴和曲线。cine.js 处理机位运算、插入、缓动拆分和时间顺延。
- 机位可选 name、path、hold。path 对后续区间生效，允许 legacy、line、aim、smooth、cut、dolly。未指定时沿用 legacy 以兼容旧工程。hold 表示起点重复的额外帧数。平滑段使用相邻通道斜率，编辑后应回看前后镜头。切镜保持至下一机位。
- build.py 把 examples/放学后_窗边的电脑.json 内联为可离线打开的运镜示例。保留该文件才能重建。
- layers.js 在同一组机位下预览、筛选、分组并逐帧渲染。animate.js 写入直接引用 PNG 的 XFL 时间轴。蓝色试位人形只在预览里绘制。
- project.js 负责工程验证与历史，files.js 负责载入、导出与帮助，interface.js、app.js、index.html、ui.css 负责界面。

工程范例见 examples/自习教室.json。添加到已有工程可提供含 objects 数组的 JSON。每项的 k 必填，x、y、z 为底面中心坐标，w、h、d 为宽、高、深，a 为绕 Y 轴角度，单位为米和度。面向 +Z 的物件旋转 90 度后面向 +X。省略尺寸会取 kinds 的默认值。建筑可指定 floors、cols。保存的版本为 2，兼容读取版本 1。

物件可带 `foreground: true` 表示分层导出时在角色前方。可选的 `layerOptions` 内含四个开关，分别为 individual（每件一层）、keep（其余合为背景）、depth（按三维遮挡裁切）、guide（另加辅助线层）。只有 keep 默认为开。完整图层各自独立渲染，开启 depth 时 Renderer.separate 提取画面内可见的部分，保持各帧深度关系。位图层为锁定状态，角色层为空白。旧项目可正常读取。

## 复验

使用 Node 和 Python 3。端到端测试另需 Playwright 和本地 Chrome。以下命令在 macOS ARM 上运行。测试在独立浏览器环境内打开本地文件并导出，不控制用户的浏览器窗口。

```sh
npm install --no-save playwright
python3 -m pip install Pillow
export BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export STUDIO_OUTPUT="$(mktemp -d)"
python3 build.py
node --test tests/*.test.js
node tests/director.cjs
node tests/shotmap.cjs
node tests/director_sample.cjs
python3 tests/check_director.py "$STUDIO_OUTPUT"
node tests/workflow.cjs
node tests/layers.cjs
node tests/world.cjs
node tests/palette.cjs
node tests/world_samples.cjs
python3 tests/check_sequence.py "$STUDIO_OUTPUT"
python3 tests/check_layers.py "$STUDIO_OUTPUT"
python3 tests/check_palette.py "$STUDIO_OUTPUT"
```

STUDIO_FILE 与 STUDIO_EXAMPLE 可指向外盘入口和教室 JSON。测试会生成约 340 MB 临时文件。check_layers.py 需要 Pillow，使用 workflow 和 layers 的输出，对照普通导出结果，检查 XFL 图层、透明区、白面、帧号和蓝色人形未被导出。check_palette.py 使用 world_samples.cjs 的输出，逐帧核验工作台配色包。

## 许可

[MIT](LICENSE) © 2026 CaeserYear
