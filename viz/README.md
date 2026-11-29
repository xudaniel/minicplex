# Solver visualizer

**English** · [简体中文](#简体中文)

**[▶ Open it in the browser](https://xudaniel.github.io/minicplex/viz/)**: nothing to install.

Watch a real LP / MIP solver work, one step at a time: every simplex pivot, every branch, every Gomory cut, every
pruned node. The page runs minicplex's Python port in your browser (via [Pyodide](https://pyodide.org/)) and plays
back what it did.

<p align="center"><img src="../docs/assets/visualizer.png" alt="The visualizer half-way through a branch-and-bound search" width="760"></p>

## What you see

| Panel | What it shows |
|---|---|
| **Narration** | The solver's own `--trace` line for this step (translated to English), plus a plain-words explanation of that kind of step |
| **Feasible region** (two variables) | Every allowed plan (light), the current node's region after branching (dark, orange edge), the constraints, Gomory cuts (red dashes), whole-number points (green dots), the simplex path of the current LP solve, the current point with its objective, the objective direction, and the best plan so far (★) |
| **Variable values** (more than two variables) | One bar per variable at this step; orange = should be whole but is not yet; green tick = the best plan so far |
| **Branch-and-bound tree** | Grows as you step. Edge labels show the branch (`bread ≤ 1`), numbers under nodes are their LP bounds; ✂ pruned, ✕ infeasible, ★ new best plan; dashed ring = the node being solved. Click a node to jump to it |
| **Solver trace** | Every line; click one to jump there |

Controls: ▶ / Space plays, ← → step, Home / End, **Next node** (or `n`) jumps to the next node, and the slider
scrubs. You can edit the model (CPLEX LP format) and change presolve, cuts, the branching rule, or solve only the LP
relaxation. `?model=workshop&lang=zh` in the address opens a given example and language.

### The examples (`presets.json`)

| Example | What it teaches | Nodes |
|---|---|---|
| Bakery: fractions allowed | The simplex method on its own: two pivots, corner to corner | 0 (pure LP) |
| Bakery: whole items | Presolve tightens bounds and one Gomory cut makes the root LP whole | 1 |
| Bakery: branch and bound only | Branching and dual-simplex warm starts, with presolve and cuts off (the walk-through in the [main README](../README.zh.md#54-实例只用分支定界解面包店关掉预处理和割平面)) | 5 |
| Workshop | A real search tree: cuts, diving, pruning by bound, infeasible children | 11 |
| A line with no whole-number points | Proving there is no answer by closing every branch | 7 |
| Backpack | Eight yes-or-no choices: bars instead of a picture, reliability branching | 27 |

Each one carries its expected status, objective, nodes and simplex iterations. They are the same as the C++ version
gives for the same model and settings.

## How it works

The solver is **not changed**. [`recorder.py`](recorder.py) runs the unmodified Python port with `--trace` on and,
while it runs, swaps three names in the `minicplex` package for subclasses that also take notes:

- `lp_engine.LPEngine`: the point after every simplex iteration, where each LP solve starts, each finished LP, and
  each Gomory cut;
- `solver._Node`: which node created each queued node, so the tree can be drawn;
- `solver._Run`: every new incumbent.

The trace text marks where each node starts and tells what happened to it (branched, pruned, infeasible, new best).
`record()` returns the model, the list of events and the nodes as JSON; [`app.js`](app.js) turns each trace line
into a frame and draws it. [`worker.mjs`](worker.mjs) runs Python in a Web Worker so the page never freezes.

Because the Python port takes exactly the same steps as the C++ and Java versions, what you watch is what
`./build/minicplex model.lp --trace` does.

## Files

| File | |
|---|---|
| `recorder.py` | Records a solve (`python3 viz/recorder.py examples/bakery.lp` prints the JSON; needs `python/` on `PYTHONPATH`) |
| `index.html`, `app.js`, `app.css` | The page |
| `worker.mjs` | Loads Pyodide and the solver, runs `record()` |
| `presets.json` | The example models with their expected results |
| `make_site.py` | Builds the page into `OUT/viz/`; the solver sources go into `py/bundle.json` |
| `test_recorder.py` | Recording changes nothing: same status, objective, nodes and iterations as `solve()` on the examples, benchmark models and 60 random ones; every node gets an outcome; every trace line is a known kind |
| `test_viz.py` | In a real browser: every example solves to its expected result, steps to the end, draws one tree circle per node and leaves no untranslated line; plus the Chinese page, a syntax error, keyboard and the phone layout |

## Run it locally

```bash
python3 python/tutorial/make_web.py --out /tmp/site --pyodide /path/to/pyodide/package   # the course brings Pyodide
python3 viz/make_site.py --out /tmp/site
(cd /tmp/site && python3 -m http.server 8765)        # open http://localhost:8765/viz/
```

Without `--pyodide` the page loads Pyodide from a CDN instead. Tests:

```bash
python3 -m unittest discover -s viz -p "test_recorder.py" -v
python3 viz/test_viz.py http://localhost:8765/viz/   # needs: pip install playwright
```

If you change the wording of a `--trace` line in the solver, add its English version to `RULES` in `app.js` and its
prefix to `KNOWN` in `test_recorder.py`; `test_viz.py` fails on any Chinese line left in the English trace.

---

## 简体中文

**[▶ 在浏览器里打开](https://xudaniel.github.io/minicplex/viz/?lang=zh)**，什么都不用装。

一步一步地看真正的 LP / MIP 求解器怎么算：单纯形的每一次换基、每一次分支、每一个 Gomory 割、每一个被剪掉的节点。
页面在你的浏览器里（借助 Pyodide）运行 minicplex 的 Python 版，再把它做过的事情回放出来。右上角可以切换中英文。

- **两个变量**：画出可行域、约束、整数点、单纯形路径、当前节点被分支切出来的区域、Gomory 割和目前最好的方案。
- **更多变量**：每个变量一根条，橙色表示“应该是整数但还不是”。
- **分支定界树**：随着步骤长出来；✂ 剪枝、✕ 不可行、★ 新的最好方案；点节点可以跳过去。
- **每一步**都显示求解器自己的 trace，再配一句大白话解释。
- 可以改模型（CPLEX LP 格式）和设置（预处理、割平面、分支规则、只解 LP）。地址里加 `?model=workshop&lang=zh` 可以直接打开某个例子和语言。

**求解器一行都没改。** `recorder.py` 运行原封不动的 Python 版，只在求解期间把 `minicplex` 包里的三个名字
（`LPEngine`、`_Node`、`_Run`）临时换成“顺手记一笔”的子类。`test_recorder.py` 保证记录时的状态、目标值、节点数、
迭代次数和普通求解完全相同；6 个例子的结果也和 C++ 版逐项相同。改了求解器 trace 的措辞时，记得在 `app.js` 的
`RULES` 里补上英文，在 `test_recorder.py` 的 `KNOWN` 里补上前缀；`test_viz.py` 会检查英文页面上没有漏翻的中文。
