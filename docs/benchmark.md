# Does it lose a line?

[Try ScrollSplice](https://twentyseven1114.github.io/scrollsplice/) · [Raw measurements](benchmark.json) · [Test driver](../tests/benchmark.py) · [Sample layouts](../tests/fixture.html)

**结果摘要**　在 18 次拼接中，54 处偏移全部对齐。额外测试了 18 对无重叠截图，均保留了两个完整边缘。9 组 PNG 中 6 组与独立长图逐像素一致，图文卡片组最大通道差为 1。受控样例无法代表所有截图。

## Setup

Chrome 158.0.8127.89 on Windows rendered three generated layouts. Each has a 62 px fixed header and footer. The benchmark scrolled to four known positions, captured actual viewport screenshots and loaded them through the editor's file input. It downloaded a PNG using the regular export button.

| Viewport | Absolute scroll positions | Expected pair offsets |
| --- | --- | --- |
| 390 × 844 | 0, 415, 888, 1401 | 415, 473, 513 |
| 768 × 980 | 0, 514, 1017, 1550 | 514, 503, 533 |
| 1280 × 820 | 0, 381, 809, 1238 | 381, 428, 429 |

The same cases ran with PNG and quality-84 JPEG inputs. For lossless inputs we also rendered the page independently in one taller viewport and compared raw pixel bytes. The reference height was the original viewport height plus the final scroll position. JPEG is lossy, so we evaluated its offsets only.

## Observed results

| Layout | PNG exact offsets | JPEG exact offsets | Pixel-identical PNGs | Largest RGB channel difference |
| --- | ---: | ---: | ---: | ---: |
| Light conversation | 9/9 | 9/9 | 3/3 | 0 |
| Dark conversation | 9/9 | 9/9 | 3/3 | 0 |
| Article cards with gradients | 9/9 | 9/9 | 0/3 | 1 |

The card renders differed by at most one level on a 0–255 channel scale. The precise cause of that color variation was not isolated. All reported offsets matched the known scroll distances.

**Control group.** Six additional sets used disjoint positions 0, 1600, 3130 and 350 at 390 and 1280 px widths. The first matcher could mistake individual repeated chat bubbles for a seam. The current matcher checks agreement beyond the best matching band. It kept both full edges for all 18 disjoint pairs.

These are synthetic, related test cases. A repeated layout with little visual detail, a large fixed region or an animated feed can still defeat matching. The editor offers independent manual trims. The tests do not establish a general success rate.

## How the matcher works

1. Average each native pixel row into 72 luminance samples, keeping the vertical resolution unchanged.
2. Pick informative rows, vote for positive vertical shifts and compare likely offsets against full row signatures.
3. Find a contiguous matching band while allowing fixed outer regions. Check neighboring rows for disagreements. Close competing peaks can cause a fallback to stacking.
4. Place the join toward a quiet line within the matched band. Keep both images in memory for manual review.

## Reproduce

Use the [setup commands](../README.md#build-and-verify), then run `python tests/benchmark.py --record --strict` to replace the JSON with a local run. The strict check requires all expected offsets and all disjoint pairs intact. Pixel comparisons are recorded separately because browser versions, fonts and rendering backends can change the result.
