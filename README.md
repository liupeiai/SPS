# SPS Lab · 星族合成实验室

在浏览器中比较 BC03 单星与 BPASS 双星星族的光谱和年龄演化。所有交互、计算和导出均在浏览器中完成，无需后端服务或 API 密钥。

## 使用

[打开 SPS Lab](https://liupeiai.github.io/SPS/) · [查看发布记录](https://github.com/liupeiai/SPS/actions)

初次使用可以从顶部的快速实验开始。每个实验都会保留之前的设置，点击「退出示例」即可还原。

| 快速实验 | 固定条件 | 观察重点 |
| --- | --- | --- |
| 年龄对比 | BC03，Z = 0.004 | 10 和 100 Myr 的星族在 912 Å 两侧如何变化 |
| 单星与双星 | 10 Myr，Z = 0.008 | 比较 BC03 和 BPASS 的电离辐射，注意初始质量函数也不同 |
| 成星历史 | 100 Myr，Z = 0.004，累计形成质量相同 | 持续成星与瞬时星暴的紫外光谱有何差别 |

选择模型、初始质量、年龄、金属丰度及成星历史，可将当前曲线添加到对比。导出菜单支持光谱、参数指标和演化 CSV 及当前图表 PNG。数值和参数均为本征恒星辐射，红移仅转换波长。

## 模型与数据

- BC03 2016 更新版，采用 [BAGPIPES 1.5.1](https://pypi.org/project/bagpipes/1.5.1/) 的 bc03_miles_stellar_grids.fits。Kroupa IMF，Z = 0.0001、0.0004、0.004、0.008、0.02、0.05、0.1。
- BPASS 双星采用 [hoki 1.7.1](https://pypi.org/project/hoki/1.7.1/) 的 spectra-bin-imf135_300.z002.dat 与 spectra-bin-imf135_300.z008.dat。原始光谱对应 10⁶ 个太阳质量的星族。
- 使用公开模型生成的降采样光谱仅供探索。两组网格的 IMF 与恒星演化处方均有差异。未包括零金属丰度、气体发射、尘埃消光、星系际介质吸收或超新星反馈。

[BC03 原文](https://doi.org/10.1046/j.1365-8711.2003.06897.x) · [BAGPIPES](https://arxiv.org/abs/1712.04452) · [BPASS](https://doi.org/10.1093/mnras/sty1353) · [hoki 文档](https://heloises.github.io/hoki/Spectra.html)

## 文件与计算

- `index.html`、`style.css`、`lab.css`、`learn.js` 和 `app.js` 提供交互界面、绘图与数据导出。
- `science.js` 实现按对数年龄的光度插值、恒定成星率的时间积分和派生量计算。
- `data/grid.js` 保存波长（Å）、年龄（Myr）与 Z。每个二进制文件按年龄分行，每行 2504 个小端 Float32。前四项为 1450–1550 Å 平均 Lν × 10¹³ 以及 Q(H)、Q(He I)、Q(He II) 除以 10¹³ 的数值。后三项尚需乘以太阳光度的 cgs 值还原光子产生率。剩余 2500 项为每初始太阳质量、每 Å 的光谱光度，以太阳光度为单位。完整换算见 science.js。
- 电离光子率按原始光谱网格计算，图中光谱在 200–25000 Å 重新分箱。未做实时恒星演化计算。

## 运行与发布

在仓库根目录执行 `python -m http.server 8000`，然后浏览 [本地页面](http://localhost:8000/)。直接双击 HTML 文件可能导致浏览器拦截光谱数据请求。

源码位于 `main`，GitHub Pages 的发布分支为 `gh-pages`，目录为 `/(root)`。无需编译。更新源码后，将验证通过的提交同步至发布分支即可。
