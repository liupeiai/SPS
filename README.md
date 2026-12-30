# SPS Lab · 星族合成实验室

在浏览器中比较 BC03 单星及 BPASS v2.2.1 单星、双星星族的光谱和年龄演化。所有交互、计算和导出均在浏览器中完成，无需后端服务或 API 密钥。

## 使用

[打开 SPS Lab](https://liupeiai.github.io/SPS/) · [直接比较 BPASS 单星与双星](https://liupeiai.github.io/SPS/?compare=bpass) · [查看发布记录](https://github.com/liupeiai/SPS/actions)

初次使用可以从顶部的快速实验开始。每个实验都会保留之前的设置，点击「退出示例」即可还原。

| 快速实验 | 固定条件 | 观察重点 |
| --- | --- | --- |
| IMF 对比 | 保留当前模型、年龄、Z、成星历史和总质量 | 比较同一光谱库中覆盖当前 Z 的 BC03 IMF，或在 BPASS 中固定质量上限比较不同 IMF |
| 对比光谱库 | 在 BC03 的光谱库选择框上方启动，固定 IMF 和其余参数 | 直接比较 MILES、STELIB 和 BaSeL 的光谱与演化 |
| 年龄对比 | BC03，Z = 0.004 | 10 和 100 Myr 的星族在 912 Å 两侧如何变化 |
| 单星与双星 | BPASS v2.2.1 共用 IMF、年龄、Z、成星历史和累计形成质量 | 叠加两条光谱或演化曲线，读取双星与单星的 Q(H) 比值和紫外星等差 |
| 成星历史 | 100 Myr，Z = 0.004，累计形成质量相同 | 持续成星与瞬时星暴的紫外光谱有何差别 |

选择模型、初始质量、年龄、金属丰度及成星历史，可将当前曲线添加到对比。导出菜单支持光谱、参数指标和演化 CSV 及当前图表 PNG。数值和参数均为本征恒星辐射，红移仅转换波长。

## 光谱库、初始质量函数与数据来源

在「星族参数」中依次选择合成模型、恒星光谱库及初始质量函数。切换光谱库会保留 IMF。用「对比光谱库」或「IMF 对比」一次加载多条曲线，也可以逐条添加对比。切换选项时优先保留 Z。手动切到缺少该 Z 的模型时，会提示并选择对数距离最近的档位。快速实验仅比较同一 Z 的组合。

| 合成模型 | 光谱库 | IMF | 单颗恒星初始质量范围（M☉） | 每种组合的 Z 档数 |
| --- | --- | --- | --- | --- |
| BC03 2016 | MILES、STELIB、BaSeL | Kroupa、Chabrier、Salpeter | 0.1–100 | 7 |
| BC03 2016 | MILES、STELIB、BaSeL | Top-heavy，全段 α = 1.00 | 0.1–100 | 6 |
| BPASS 单星与双星 v2.2.1 | 内置复合库 | 分段幂律，α₂ = 2.00、2.35、2.70 | 各有 0.1–100 与 0.1–300 | 13 |
| BPASS 单星与双星 v2.2.1 | 内置复合库 | Chabrier | 0.1–100 与 0.1–300 | 13 |
| BPASS 单星与双星 v2.2.1 | 内置复合库 | Salpeter，imf135all_100 | 0.1–100 | 13 |

### BC03

- Kroupa、Chabrier、Salpeter 的 Z 为 0.0001、0.0004、0.004、0.008、0.02、0.05、0.1。MILES 的 Kroupa 光谱取自 [BAGPIPES 1.5.1](https://pypi.org/project/bagpipes/1.5.1/)，其余八组取自相应的 [Synthesizer 本征光谱](https://synthesizer-project.github.io/synthesizer/emission_grids/grids.html)。
- Top-heavy 直接读取 [Bruzual 提供的三套 TopHeavyIMF 压缩包](https://www.bruzual.org/bc03/Updated_version_2016/)，仅含上述前六档 Z。GALAXEV 文件头中 x = 0 表示 dN/dlog M 为常数。按 dN/dM ∝ M⁻ᵅ 记，α = x + 1 = 1。归一到 1 M☉ 时，系数为 1 / (100 − 0.1)，与文件头记录一致。
- 光谱库涵盖的波段、采样和原始分辨率不同，重采样不增加实际分辨率。适合比较宽带光谱趋势。精密谱线分析应使用原始光谱。

### BPASS

在「合成模型」中选择「BPASS · 单星」或「BPASS · 双星」，再点击「同步对比单星与双星」。改变任何一项星族参数时，另一条曲线会同步更新。悬停光谱可读取该波长的双星与单星光度比，分母为零时省略。在「星族演化」中可查看两种演化模式随年龄的变化。切换模式时保留相同 IMF 和 Z。上方数值始终以双星模型除以单星模型计算 Q(H) 比，以双星减单星计算 ΔMᵤᵥ。

[预设示例](https://liupeiai.github.io/SPS/?compare=bpass) 使用 imf135_300、10 Myr、Z = 0.008、10⁶ M☉ 瞬时星暴。双星与单星的 log₁₀ Q(H) 分别约为 51.151 和 50.412，Q(H) 之比约为 5.49。该结果随 IMF、年龄、Z 和成星历史而变。

从 BC03 直接点击「单星与双星」时，两条曲线都会切换到 BPASS。Salpeter 和 Chabrier 对应同名的 100 M☉ 配置，其他情况使用最近一次使用的 BPASS IMF，初始为 imf135_300。若缺少当前 Z，两条曲线共同使用邻近的可选 Z 并提示。手动添加 BC03 曲线时仍可以跨模型比较。

- 单星与双星均为 v2.2.1，各有九种 IMF 和 13 档 Z，共 117 对。Z 为 0.00001、0.0001、0.001、0.002、0.003、0.004、0.006、0.008、0.01、0.014、0.02、0.03、0.04。BPASS 在合成时已组合不同恒星的大气模型，因此光谱库固定。
- 分段幂律在 0.5 M☉ 处分段，低质量端 α₁ = 1.30。imf100、imf135、imf170 分别对应 α₂ = 2.00、2.35、2.70。Salpeter 的 imf135all_100 在全段使用 α = 2.35。选择 Salpeter 或 Chabrier 后启动「IMF 对比」，会保留当前曲线并叠加同一质量上限的三种分段幂律。
- Salpeter 来自 [hoki 文档所链接的 v2.2.1 发布包](https://heloises.github.io/hoki/quick_start.html)，读取 spectra-sin-imf135all_100 和 spectra-bin-imf135all_100 各 13 份原始光谱，每份前 43 个年龄点，按初始质量 10⁶ M☉ 折算。双星 imf135_300 的 Z = 0.002 和 0.008 的中央波段来自 [hoki 1.7.1](https://pypi.org/project/hoki/1.7.1/)，其他配置使用 Synthesizer。
- BPASS 电离光子率按原始 1 Å 采样求和，氢、He I、He II 分别包含 912、504、228 Å 的整个阈值采样格。对照 Salpeter 随附的 ionizing-sin 和 ionizing-bin 表，每种演化模式各核对 13 × 43 个点。本站与原表的 log₁₀ Q(H) 差值均在 −0.00266 至 −0.00264 dex 之间。复现原表数值请使用发布包中的表格。BC03 继续在原始波长网格上用梯形积分。

## 波长范围与采样

「全波段」显示所选光谱的全部静止波长范围。叠加多个模型时显示范围的并集，不作模型边界以外的外推。横轴可按红移换算到观测波长。波段按钮及输入框均按静止系 Å 解释。「常用」显示 200–25,000 Å。「短波」从模型下限开始显示到 228 Å。可输入任意包含至少两个采样点的区间并点击「应用」。缩放不影响派生量或导出范围。

| 模型 | 最短波长 | 最长波长 |
| --- | ---: | ---: |
| BPASS v2.2.1 单星与双星 | 1 Å | 100,000 Å（10 μm） |
| BC03 MILES | 5.6 Å | 360,000,000 Å（3.6 cm） |
| BC03 STELIB 与 BaSeL | 91 Å | 360,000,000 Å（3.6 cm） |

- [BPASS 原始光谱](https://heloises.github.io/hoki/Spectra.html) 和 BC03 各自覆盖的全部范围均可查看。CSV 使用与页面一致的重采样。波长覆盖不代表每个波段具有相同的分辨率或模型精度。极短波可能接近数值下限，长波端采样可能很稀疏。对数坐标不显示零值。
- 200–25,000 Å 使用 2500 个分箱。短波端保留各网格的原生采样，BC03 在 25,000 Å 以上保留原生采样，BPASS 在该段保留端点并积分为 400 个波长箱。若需要原始分辨率，请使用下方的数据源。

### 复现与导出

- [数据清单](data/sources.json) 记录原始文件名、来源与 SHA-256。Synthesizer 的下载地址为 `https://data.synthesizer-project.org/v1/releases/{release}/download`。仅使用 incident 光谱，以原表换算系数 3×10¹⁸ / (3.826×10³³ λ²) 从 Lν 恢复 Lλ，λ 以 Å 计。
- 运行 `python tools/build_imf.py <原始文件> ...` 可重建部分中央波段网格。文件名须与清单一致。支持三套 Top-heavy 的 tgz、BPASS Salpeter 的 tar.gz 和 STELIB、BaSeL 的 HDF5。需要 Python 3.11+、NumPy 2，处理 HDF5 还需 h5py。
- 用 `python tools/build_bpass.py <原始数据目录>` 重建 BPASS 单星网格、两种模式的扩展波长和光子率。用 `python tools/build_bc03_wide.py <原始数据目录>` 重建 BC03 扩展波长。均在已有中央波段文件的仓库中运行，原始数据目录中的文件名需与清单一致，脚本将核对 SHA-256。
- CSV 使用 `evolution` 列区分 `single` 与 `binary`，`spectral_library`、`IMF`、`model_version` 标注每条曲线的来源。`IMF_alpha_single` 仅用于单一幂律，`IMF_alpha2_broken` 记录 BPASS 分段幂律高质量端的斜率。
- 全部结果按累计形成质量归一。红移仅移动波长。模型未包括零金属丰度、气体发射、尘埃消光、星系际介质吸收或超新星反馈。

[BC03 原文](https://doi.org/10.1046/j.1365-8711.2003.06897.x) · [BAGPIPES](https://arxiv.org/abs/1712.04452) · [BPASS](https://doi.org/10.1093/mnras/sty1353) · [hoki 文档](https://heloises.github.io/hoki/Spectra.html)

## 文件与计算

- `index.html`、`style.css`、`lab.css`、`learn.js` 和 `app.js` 提供交互界面、绘图与数据导出。
- `science.js` 实现按对数年龄的光度插值、恒定成星率的时间积分和派生量计算。
- `data/grid.js` 保存波长（Å）、年龄（Myr）与 Z。每个中央波段二进制文件含 1 至 4 组金属丰度数据，offset 为从零起算的组号。每组按年龄分行，每行 2504 个小端 Float32。前四项为 1450–1550 Å 平均 Lν × 10¹³ 以及 Q(H)、Q(He I)、Q(He II) 除以 10¹³ 的数值。后三项尚需乘以太阳光度的 cgs 值还原光子产生率。剩余 2500 项为每初始太阳质量、每 Å 的光谱光度，以太阳光度为单位。完整换算见 science.js。
- 电离光子率按原始光谱网格计算，图中光谱在 200–25000 Å 重新分箱。未做实时恒星演化计算。

## 验证

使用 Node.js 18 或更新版本，在仓库根目录运行 `node tests/spectra.cjs`。测试覆盖 117 对 BPASS 单星和双星网格，遍历 315 组光谱库、IMF 与金属丰度组合，检查数据长度、质量缩放、电离光子率、不同成星历史和导出标签。

## 运行与发布

在仓库根目录执行 `python -m http.server 8000`，然后浏览 [本地页面](http://localhost:8000/)。直接双击 HTML 文件可能导致浏览器拦截光谱数据请求。

源码位于 `main`，GitHub Pages 的发布分支为 `gh-pages`，目录为 `/(root)`。无需编译。更新源码后，将验证通过的提交同步至发布分支即可。
