# SPS Lab · 星族合成实验室

在浏览器中比较 BC03 单星与 BPASS 双星星族的光谱和年龄演化。所有交互、计算和导出均在浏览器中完成，无需后端服务或 API 密钥。

## 使用

[打开 SPS Lab](https://liupeiai.github.io/SPS/) · [查看发布记录](https://github.com/liupeiai/SPS/actions)

初次使用可以从顶部的快速实验开始。每个实验都会保留之前的设置，点击「退出示例」即可还原。

| 快速实验 | 固定条件 | 观察重点 |
| --- | --- | --- |
| IMF 对比 | 保留当前模型、年龄、Z、成星历史和总质量 | 比较 BC03 三种 IMF，或在 BPASS 中固定质量上限、只改变高质量端斜率 |
| 年龄对比 | BC03，Z = 0.004 | 10 和 100 Myr 的星族在 912 Å 两侧如何变化 |
| 单星与双星 | 10 Myr，Z = 0.008 | 比较 BC03 和 BPASS 的电离辐射，注意初始质量函数也不同 |
| 成星历史 | 100 Myr，Z = 0.004，累计形成质量相同 | 持续成星与瞬时星暴的紫外光谱有何差别 |

选择模型、初始质量、年龄、金属丰度及成星历史，可将当前曲线添加到对比。导出菜单支持光谱、参数指标和演化 CSV 及当前图表 PNG。数值和参数均为本征恒星辐射，红移仅转换波长。

## 初始质量函数与数据来源

在「星族参数」中先选模型，再选「初始质量函数 IMF」。每个配置读取独立的预计算光谱。固定一条曲线后再更换 IMF，可在同一张图上比较光谱、年龄演化和电离效率。CSV 包含每条曲线的 IMF 名称、版本、质量上下限和分段幂律的高质量端斜率。

| 星族模型 | IMF | 单星初始质量范围（M☉） | Z 档数 |
| --- | --- | --- | --- |
| BC03 2016 MILES | Kroupa、Chabrier、Salpeter | 0.1–100 | 每种 7 |
| BPASS 双星 v2.2.1 | 分段幂律，α₂ = 2.00、2.35、2.70 | 各有 0.1–100 与 0.1–300 | 每种 13 |
| BPASS 双星 v2.2.1 | Chabrier | 0.1–100 与 0.1–300 | 每种 13 |
| BPASS 双星 v2.2 | Salpeter，imf135all_100 | 0.1–100 | 12 |

幂律记为 dN/dM ∝ M⁻ᵅ。BPASS 分段幂律的分界点为 0.5 M☉，低质量端 α₁ = 1.30。编号 imf100、imf135、imf170 分别对应高质量端 α₂ = 2.00、2.35、2.70。imf135all_100 在整个质量区间使用 α = 2.35。对比时请注意这组数据的版本和原始波长采样与其他 BPASS 数据不同。

- BC03 的 Z 为 0.0001、0.0004、0.004、0.008、0.02、0.05、0.1。Kroupa 数据来自 [BAGPIPES 1.5.1](https://pypi.org/project/bagpipes/1.5.1/)，另外两种来自同一版 BC03 MILES 的 Synthesizer 网格。没有纳入未经核验的 BC03 Top-heavy 光谱。
- BPASS 的 Z 为 0.00001、0.0001、0.001、0.002、0.003、0.004、0.006、0.008、0.01、0.014、0.02、0.03、0.04。imf135_300 的 Z = 0.002 和 0.008 沿用 [hoki 1.7.1](https://pypi.org/project/hoki/1.7.1/) 样例，其余 v2.2.1 数据来自 Synthesizer。Salpeter 来自 [FSPS 的 BPASS v2.2 文件](https://github.com/cconroy20/fsps/tree/20f72d84a47ecb579cced3665b761c4b03b5ef66/ISOCHRONES/BPASS)，缺少最低 Z。切换模型或 IMF 时优先保留 Z，缺失时选择对数距离最近的档位并提示。
- [Synthesizer 网格](https://synthesizer-project.github.io/synthesizer/emission_grids/grids.html) 仅使用本征恒星辐射 incident。原始文件名、发布编号与校验值见 [数据清单](data/sources.json)。发布编号对应 https://data.synthesizer-project.org/v1/releases/{release}/download 。将 Lν 恢复到原表 Lλ 时使用原始转换系数 3×10¹⁸ / (3.826×10³³ λ²)，λ 以 Å 为单位。用原有 9 组网格交叉核验了紫外光度和氢电离光子率。FSPS 文件中的 Lν 为每初始太阳质量的太阳光度每 Hz，按 c/λ² 转换。
- 所有曲线按累计形成质量归一，红移仅移动波长。光谱降采样后仅供宽带趋势探索，未包括零金属丰度、气体发射、尘埃消光、星系际介质吸收或超新星反馈。

[BC03 原文](https://doi.org/10.1046/j.1365-8711.2003.06897.x) · [BAGPIPES](https://arxiv.org/abs/1712.04452) · [BPASS](https://doi.org/10.1093/mnras/sty1353) · [hoki 文档](https://heloises.github.io/hoki/Spectra.html)

## 文件与计算

- `index.html`、`style.css`、`lab.css`、`learn.js` 和 `app.js` 提供交互界面、绘图与数据导出。
- `science.js` 实现按对数年龄的光度插值、恒定成星率的时间积分和派生量计算。
- `data/grid.js` 保存波长（Å）、年龄（Myr）与 Z。每个二进制文件含 1 至 4 组金属丰度数据，offset 为从零起算的组号。每组按年龄分行，每行 2504 个小端 Float32。前四项为 1450–1550 Å 平均 Lν × 10¹³ 以及 Q(H)、Q(He I)、Q(He II) 除以 10¹³ 的数值。后三项尚需乘以太阳光度的 cgs 值还原光子产生率。剩余 2500 项为每初始太阳质量、每 Å 的光谱光度，以太阳光度为单位。完整换算见 science.js。
- 电离光子率按原始光谱网格计算，图中光谱在 200–25000 Å 重新分箱。未做实时恒星演化计算。

## 验证

使用 Node.js 18 或更新版本，在仓库根目录运行 `node tests/spectra.cjs`。测试遍历 137 组 IMF 与金属丰度组合，检查数据长度、质量缩放、电离光子率、不同成星历史和导出标签。

## 运行与发布

在仓库根目录执行 `python -m http.server 8000`，然后浏览 [本地页面](http://localhost:8000/)。直接双击 HTML 文件可能导致浏览器拦截光谱数据请求。

源码位于 `main`，GitHub Pages 的发布分支为 `gh-pages`，目录为 `/(root)`。无需编译。更新源码后，将验证通过的提交同步至发布分支即可。
