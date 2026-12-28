<div align="center">

<img src="docs/assets/logo.svg" alt="minicplex" width="760">

<h3>A mini CPLEX built from scratch: a linear and mixed-integer programming solver</h3>

<p>
<a href="https://github.com/xudaniel/minicplex/actions/workflows/ci.yml"><img src="https://github.com/xudaniel/minicplex/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="https://github.com/xudaniel/minicplex/releases"><img src="https://img.shields.io/badge/release-2.0.0-0ea5e9" alt="Release 2.0.0"></a>
<img src="https://img.shields.io/badge/C%2B%2B-17-00599C?logo=cplusplus&logoColor=white" alt="C++17">
<img src="https://img.shields.io/badge/Java-17%2B-ED8B00?logo=openjdk&logoColor=white" alt="Java 17+">
<img src="https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white" alt="Python 3.9+">
<a href="java/tutorial/README.md"><img src="https://img.shields.io/badge/Java%20course-20%20lessons-f59e0b" alt="Java course: 20 lessons"></a>
<a href="python/tutorial/en/README.md"><img src="https://img.shields.io/badge/Python%20course-27%20lessons-3776AB" alt="Python course: 27 lessons"></a>
<a href="https://xudaniel.github.io/minicplex/python/en/"><img src="https://img.shields.io/badge/learn%20online-no%20install-16a34a" alt="Learn Python online: no install"></a>
<a href="https://xudaniel.github.io/minicplex/viz/"><img src="https://img.shields.io/badge/watch%20it%20think-in%20your%20browser-bc4c00" alt="Watch the solver think, in your browser"></a>
<img src="https://img.shields.io/badge/dependencies-none-22c55e" alt="No dependencies">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT"></a>
</p>

<p>
<b>English</b> · <a href="README.zh.md">简体中文</a>
</p>

<p>
<a href="#quick-start"><b>Quick start</b></a> ·
<a href="#docker"><b>Docker</b></a> ·
<a href="#watch-it-think"><b>Watch it think</b></a> ·
<a href="#how-it-works">How it works</a> ·
<a href="#examples">Examples</a> ·
<a href="#code-tour">Code tour</a> ·
<a href="#java-version">Java version</a> ·
<a href="#python-version">Python version</a> ·
<a href="#learn-java-with-minicplex"><b>Learn Java</b></a> ·
<a href="#learn-python-with-minicplex"><b>Learn Python</b></a> ·
<a href="docs/PRD.en.md">PRD</a> ·
<a href="ABOUT.md">About (中文)</a>
</p>

</div>

> **Personal project — not affiliated with IBM or any IBM competitor.** minicplex is Daniel Xu's personal research, created in his individual capacity. It is not affiliated with, sponsored, reviewed or endorsed by IBM or any IBM competitor, and does not represent the views of any employer. It uses no internal or confidential company information. CPLEX is a trademark of IBM; minicplex is not CPLEX and only reads its public LP and MPS file formats. See the full [Disclaimer](DISCLAIMER.md).

**minicplex** is a dependency-free LP / MIP solver written in C++17, with line-by-line ports to Java 17 and pure Python. It reads and
writes CPLEX `.lp` files, reads MPS files, offers a Concert-style modelling API and prints a CPLEX-style branch-and-bound log. It
was written to understand solvers like IBM ILOG CPLEX **from the inside**: the code is short and heavily commented,
and `--trace` shows every simplex pivot, every cut and every branching decision.
It is also the textbook for a **Java course** and a **Python course** that take complete beginners from their first
line of output to reading the solver's own code.

<p align="center"><img src="docs/assets/demo.svg" alt="minicplex solving a production-planning MIP" width="760"></p>

## Watch it think

**[▶ Open the solver visualizer](https://xudaniel.github.io/minicplex/viz/)**: the real solver runs in your browser (nothing to install) and you step
through what it does, one trace line at a time.

<p align="center"><a href="https://xudaniel.github.io/minicplex/viz/"><img src="docs/assets/visualizer.png" alt="The visualizer half-way through a branch-and-bound search: the feasible region with two Gomory cuts on the left, the search tree with pruned and infeasible nodes on the right" width="760"></a></p>

- **Two variables? See the geometry.** The feasible region, the simplex walking from corner to corner, each branch
  slicing the region, Gomory cuts as dashed lines, and the whole-number points.
- **Any size: the search tree grows as you step.** Branched, pruned (✂), infeasible (✕) and new-best (★) nodes; click
  one to jump to it. Models with more variables show a bar per variable instead of the picture.
- **Every step explained in plain words**, in English or Chinese, next to the solver's own `--trace` line.
- **Change the model or the settings** (presolve, cuts, branching rule, LP only) and watch the search change. Six
  ready-made examples, from a two-step LP to a 27-node backpack.

Nothing in the solver is changed for this: [`viz/recorder.py`](viz/recorder.py) listens to the unmodified Python port,
and the tests check that recording gives exactly the same nodes and simplex iterations as a plain solve (and the same
as the C++ version). See [`viz/README.md`](viz/README.md).

## Highlights

<table>
<tr>
<td width="50%" valign="top">

**🧮 A complete MIP pipeline**<br>
Bounded-variable simplex, dual simplex warm starts, presolve, Gomory cuts, reliability branching and solution
polishing: the backbone of a modern MIP solver.

</td>
<td width="50%" valign="top">

**🔍 Every step is visible**<br>
`--trace` narrates the solve: which variable enters, which leaves, why a node was pruned, why a variable was
chosen for branching. Good teaching material.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**✅ Fuzzed against reference solvers**<br>
Compared with HiGHS and OR-Tools on more than ten thousand random models with full agreement. Along the way it
caught bugs in HiGHS itself.

</td>
<td width="50%" valign="top">

**☕🐍 C++, Java and Python, step for step**<br>
The Java and Python ports take exactly the same path: same nodes, same simplex iterations, same `--trace` line
for line. CI checks this on every commit.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**📚 Tutorial-grade examples**<br>
Ten graded modelling examples from "one variable" to elastic constraints, a modelling cheat sheet, exercises with
answers, and a function-by-function code walkthrough.

</td>
<td width="50%" valign="top">

**🪶 Small, readable, zero dependencies**<br>
No third-party libraries. The C++ core is about 2,200 lines, so you can read from `main` to branch-and-bound in an
afternoon.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎓 Learn Java or Python from zero**<br>
A 20-lesson Java course (in Chinese) and a 27-lesson Python course (in English and Chinese): 8 zero-basics lessons, then classes,
collections, exceptions and testing taught with the solver's real code; the Python course adds operator overloading,
dataclasses, decorators, generators, debugging, and how a solver proves an answer optimal. Every lesson has a
self-grading exercise.

</td>
<td width="50%" valign="top">

**🖥️ Feels like CPLEX**<br>
Reads CPLEX `.lp` and MPS files, writes `.lp` / `.sol` / JSON, prints a CPLEX-style node log, and reports shadow prices for LPs (`--duals`).

</td>
</tr>
</table>

> **Language note.** The source code and its comments are in English. The detailed tutorial, the `--trace`
> narration and the comments in the examples are in Chinese; this page summarises them in English, and the
> [visualizer](https://xudaniel.github.io/minicplex/viz/) shows the trace in English.

## Quick start

```bash
git clone https://github.com/xudaniel/minicplex.git && cd minicplex
cmake -S . -B build && cmake --build build -j
./build/minicplex examples/bakery.lp            # solve a small bakery MIP
./build/minicplex examples/bakery.lp --trace    # watch it, step by step
ctest --test-dir build                          # run the test suite
cmake --install build --prefix "$HOME/.local"   # optional: install the CLI, library, and headers
java/build.sh && java/tutorial/run.sh A01       # learning Java? run the first exercise (JDK 17+ only)
python3 python/tutorial/en/run.py A01           # learning Python? first exercise (Python 3.9+, nothing to install)
# or skip installing Python altogether: https://xudaniel.github.io/minicplex/python/
# or just watch the solver work, in the browser: https://xudaniel.github.io/minicplex/viz/
```

## Docker

A multi-stage [`Dockerfile`](Dockerfile) builds the C++ solver on Ubuntu 24.04 and can also run the C++, Java, and Python test suites in one container.

```bash
docker build --target test -t minicplex:test .      # compile + run C++ / Java / Python tests
docker build --target runtime -t minicplex .        # slim runtime image (default target)
docker run --rm minicplex /opt/minicplex/examples/bakery.lp
docker run --rm -v "$PWD:/work:ro" minicplex model.lp
docker build --target dev -t minicplex:dev .        # compilers, sources, and built artifacts
docker run --rm -it minicplex:dev
```

Published runtime images (linux/amd64 and linux/arm64) live on GitHub Container Registry:

```bash
docker pull ghcr.io/xudaniel/minicplex:2.0.0
docker run --rm ghcr.io/xudaniel/minicplex:2.0.0 /opt/minicplex/examples/bakery.lp
docker pull ghcr.io/xudaniel/minicplex:latest
```

`examples/bakery.lp` is a tiny model in CPLEX LP format: a bakery makes cakes (profit 5) and loaves of bread
(profit 4) with 24 kg of flour and 6 hours of labour.

```text
Maximize
 profit: 5 cake + 4 bread
Subject To
 flour: 6 cake + 4 bread <= 24
 labor: cake + 2 bread <= 6
General
 cake bread
End
```

The same model in code:

<table>
<tr><th>C++</th><th>Java</th><th>Python</th></tr>
<tr>
<td>

```cpp
Model m;
Var cake  = m.addVar(0, INF, VarType::Integer, "cake");
Var bread = m.addVar(0, INF, VarType::Integer, "bread");
m.addConstr(6 * cake + 4 * bread <= 24, "flour");
m.addConstr(cake + 2 * bread <= 6, "labor");
m.setObjective(5 * cake + 4 * bread,
               ObjSense::Maximize);
Result r = solve(m);   // r.objective == 20
```

</td>
<td>

```java
Model m = new Model();
Var cake  = m.addVar(0, Model.INF, VarType.INTEGER, "cake");
Var bread = m.addVar(0, Model.INF, VarType.INTEGER, "bread");
m.addConstr(LinExpr.of(6, cake).plus(4, bread).le(24), "flour");
m.addConstr(LinExpr.of(cake).plus(2, bread).le(6), "labor");
m.setObjective(LinExpr.of(5, cake).plus(4, bread),
               ObjSense.MAXIMIZE);
Result r = Solver.solve(m);   // r.objective == 20
```

</td>
<td>

```python
m = Model()
cake  = m.add_var(0, INF, VarType.INTEGER, "cake")
bread = m.add_var(0, INF, VarType.INTEGER, "bread")
m.add_constr(6 * cake + 4 * bread <= 24, "flour")
m.add_constr(cake + 2 * bread <= 6, "labor")
m.set_objective(5 * cake + 4 * bread,
                ObjSense.MAXIMIZE)
r = solve(m)   # r.objective == 20
```

</td>
</tr>
</table>

If half a cake were allowed (an LP), the best plan would be 3 cakes and 1.5 loaves for a profit of 21. With whole
units only (a MIP), the optimum is 4 cakes and no bread, profit 20. Rounding the LP answer down gives only 19, which
is why integer programming needs branch-and-bound.

## Learn Java with minicplex

[`java/tutorial/`](java/tutorial/README.md) is a Java course in two stages, written in Chinese. Every lesson has an
exercise that grades itself when you run it (✅ right, ❌ wrong, ⏳ not written yet), plus a reference solution.

| Stage | What it covers | For | Per lesson |
|---|---|---|---|
| **Basics A1–A8** | Printing, variables and arithmetic, decisions, loops, methods, arrays, strings; a small fruit-shopping project that ends by checking its answer against the solver | People who have never written code | 10–20 minutes |
| **Lessons 1–12** | Compiling and packages, floating-point error, classes, immutability, records and enums, collections, lambdas and priority queues, exceptions, string processing, testing; a course-planner project | People who know a little programming | 30–60 minutes |

The main lessons take every example from the solver itself, for instance "why does `LinExpr` return a new object
every time?" or "how does branch-and-bound order its node queue?", so learners finish able to read a complete,
real project, not just the syntax.

```bash
java/build.sh                  # build once (about 10 s, no Maven, no network)
java/tutorial/run.sh A01       # first beginner exercise
java/tutorial/run.sh 01        # first main-lesson exercise
java/tutorial/run.sh all       # see how far you have got
```

## Learn Python with minicplex

The Python course is **in English** ([`python/tutorial/en/`](python/tutorial/en/README.md)) and in Chinese
([`python/tutorial/`](python/tutorial/README.md)): 8 zero-basics lessons, 12 lessons built on the Python solver's own code
and 7 advanced ones, 27 in all, each with a self-grading exercise, hints and explanations of common mistakes.
**[Take it in the browser](https://xudaniel.github.io/minicplex/python/en/)**: lesson text, editor and grading on one page, with Python running in the
browser (Pyodide); nothing to install, no account, works on phones. Offline it needs Python 3.9+ and nothing else;
the runner `run.py` is itself Python, so it works the same on Windows, macOS and Linux.

| Stage | What it covers | For | Per lesson |
|---|---|---|---|
| **Basics A1–A8** | `print` and f-strings, variables, decisions, loops, functions, lists, strings; the fruit-shopping project checked against the solver | People who have never written code | 10–20 minutes |
| **Lessons 1–12** | Modules and imports, floating-point error, list comprehensions, classes, **operator overloading**, dataclasses and enums, dicts and sets, sorting and heaps, exceptions, text processing, testing; the course-planner project | People who know a little programming | 30–60 minutes |
| **Advanced 13–19** | Reading tracebacks and debugging (a 🐞 bug-hunt exercise), `*args` and closures, decorators, generators, files with CSV/JSON, command-line tools and packaging; the last lesson shows how we know an answer is optimal (dual certificates and the gap) | People who finished lessons 1–12 | 30–60 minutes |

Examples come straight from the solver: why `2 * x + 3 * y <= 12` turns into a constraint (`__rmul__`, `__add__`,
`__le__`), why `Result`'s list fields need `field(default_factory=list)`, why the branch-and-bound queue is a heap
of tuples.

```bash
python3 python/tutorial/en/run.py A01     # first beginner exercise
python3 python/tutorial/en/run.py 01      # first main-lesson exercise
python3 python/tutorial/en/run.py all     # see how far you have got
```

## How it works

```mermaid
flowchart LR
    A["📄 Model<br/>.lp file / API"] --> B["🧹 Presolve<br/>tighten bounds & coefficients"]
    B --> C["📐 LP relaxation<br/>bounded simplex"]
    C --> D["✂️ Root cuts<br/>Gomory mixed-integer"]
    D --> E["🌳 Branch & bound<br/>reliability branching + warm starts"]
    E --> F["✨ Polishing<br/>strict re-check"]
    F --> G["✅ Optimal solution<br/>duals / log"]
```

Three ideas carry most of the weight:

1. **Simplex: climbing along the corners.** The constraints carve out a polytope, and an optimal solution always
   sits at a corner. The simplex method walks from corner to better neighbouring corner until none is better.
2. **Branch-and-bound: case analysis plus giving up early.** Solve the relaxation; if a variable is fractional
   (1.5 loaves), split into "bread ≤ 1" and "bread ≥ 2". Whenever a branch's best possible value is no better than
   a solution already found, the whole branch is discarded.
3. **Tricks that make it fast:**

| Technique | In plain words |
|---|---|
| Warm start | A child node differs from its parent by one bound, so re-optimise from the parent's tableau instead of from scratch |
| Dual simplex | The method for "a bound changed a little, repair the solution quickly"; warm starts rely on it |
| Reliability branching | Remember which variables were good to branch on; try both sides of a variable briefly before trusting a guess |
| Cutting planes | Add inequalities that every integer solution satisfies, slicing off fractional regions so bounds get tighter |
| Presolve | Simplify before solving, e.g. deduce "this quantity can never exceed 20" and tighten loose big-M coefficients |
| Polishing | Before accepting a solution, fix the integers and re-solve the continuous part from scratch, then check it strictly |

## Features

| Area | What is implemented |
|---|---|
| Linear programming | Bounded-variable simplex (bounds take no rows): composite phase 1 + primal simplex, plus dual simplex; Dantzig pricing with a switch to Bland's rule on degeneracy; periodic refactorisation from the original matrix to curb round-off |
| Variable bounds | Lower / upper bounds, free variables, negative bounds, fixed variables |
| Constraints | `<=`, `>=`, `=`, two-sided ranges (`-2 <= x + y <= 5`), negative right-hand sides, redundant rows |
| Integer programming | **Presolve** (bound propagation, big-M tightening on binaries, redundant-row removal) → **root Gomory mixed-integer cuts** → **branch-and-bound**: reliability branching (pseudo-costs + strong-branching initialisation); plunging with warm starts; siblings keep the parent basis; dual-simplex cutoff pruning; rounding heuristic + polishing; bound strengthening for integral objectives |
| Sensitivity analysis | Shadow prices (duals) and reduced costs for LPs: `Result::duals`, `Result::reducedCosts`, CLI `--duals` |
| Parameters | Relative and absolute MIP gap, node limit, time limit, LP relaxation only; branching rule, cut rounds, presolve switch |
| I/O | CPLEX LP reader/writer; MPS reader (free/fixed, INTORG/INTEND, RANGES, BOUNDS); `.sol` and JSON solution output |
| Languages | C++17 (main version), Java 17 and pure Python 3.9+ (line-by-line ports, identical computation path, checked by CI) |
| Statuses | Optimal, Infeasible, Unbounded, InfeasibleOrUnbounded, NodeLimit, TimeLimit, IterationLimit |

## Command line

```bash
./build/minicplex examples/facility.lp
./build/minicplex examples/p0033.mps               # MPS is detected by extension
./build/minicplex --relax examples/knapsack.lp      # LP relaxation only
./build/minicplex --gap 1e-4 --time 10 model.lp     # gap and time limit
./build/minicplex --sol out.sol --json out.json examples/bakery.lp
```

| Option | Meaning |
|---|---|
| `--relax` | Ignore integrality and solve the LP relaxation |
| `--gap G` | Relative MIP gap (default 1e-6) |
| `--absgap G` | Absolute MIP gap (default 1e-6, CPLEX's EpAGap) |
| `--nodes N` | Branch-and-bound node limit |
| `--time T` | Time limit in seconds |
| `--quiet` | No node log |
| `--all` | Also print variables whose value is 0 |
| `--duals` | LP only: print each constraint's shadow price and each variable's reduced cost |
| `--write FILE` | Write the model back out in LP format |
| `--sol FILE` | Write the solution as CPLEX-style `.sol` (XML) |
| `--json [FILE]` | Write the solution as JSON (`FILE` omitted: JSON on stdout) |
| `--lp` / `--mps` | Force the LP or MPS reader (otherwise chosen by `.mps` extension) |
| `--branch pc\|frac` | Branching rule: `pc` reliability / pseudo-cost (default), `frac` most fractional |
| `--cuts K` | Rounds of root cuts, Gomory and cover cuts (default 2, 0 turns cuts off, including cuts inside the tree) |
| `--no-presolve` | Turn presolve off |
| `--trace` | Print every pivot and every branching decision (narration in Chinese) |

Sample output:

```text
minicplex 2.0 | examples/facility.lp
  15 variables (15 integer), 7 constraints, minimize

Status:       Optimal
Objective:    360
Best bound:   360   (gap 0.0000%)
Nodes:        13
```

## Examples

The examples come in four levels: **basics** (01–05, one new idea each) → **modelling techniques** (06–10) →
**easy** → **hard**. Every C++ example has a Java twin in
[`java/examples/minicplex/examples/`](java/examples/minicplex/examples/) and a Python twin in [`python/examples/`](python/examples/).

### Basics (01–05)

In [`examples/basics/`](examples/basics/), 30–60 lines each. Run them as `./build/basics_01_one_variable` and so on.

| Example | Problem | Answer | New idea |
|---|---|---|---|
| 01 One variable | 10 dollars, apples cost 2. How many can you buy? | 5 | The four steps: model, variables, constraints, objective |
| 02 Two variables | Apples 2, bananas 1; 10 dollars and a bag for 7 fruit; apples score 3, bananas 2 | 3 apples + 4 bananas, score 17 | Several constraints binding at once |
| 03 Must be whole | The bakery with and without integrality | Integer optimum 4 cakes, profit 20 | Integer programming; rounding is not optimal |
| 04 Yes or no | 8 free hours, 4 activities, hiking and reading not both | Movie + hiking, happiness 15 | Binary variables; "not both" |
| 05 Minimise | Milk 3, eggs 1; at least 30 g protein and 600 mg calcium | 2 milk + 3 eggs, cost 9 | Minimisation; "at least" is ≥ |

```cpp
Model m;                                                         // 1. an empty model
Var apples = m.addVar(0, INF, VarType::Continuous, "apples");    // 2. a variable, at least 0
m.addConstr(2 * apples <= 10, "money");                          // 3. a constraint
m.setObjective(apples, ObjSense::Maximize);                      // 4. an objective
Result r = solve(m);                                             // solve
std::cout << r.x[apples.id];                                     // read the answer: 5
```

### Modelling techniques (06–10)

| Example | Problem | Answer | Technique |
|---|---|---|---|
| 06 Shadow prices | What is one more kg of flour, or one more hour of labour, worth to the bakery? | Flour 0.75 per kg, labour 0.5 per hour | Duals (`r.duals`) |
| 07 Fixed costs | Cakes need a 12-dollar mould, bread a 2-dollar oven start-up | Make only 3 loaves, net profit 10 | Binary switch + big-M |
| 08 Min-max | Split 6 tasks among 3 people so the busiest finishes earliest | Everyone works exactly 6 hours | New variable T ≥ each load, minimise T |
| 09 Absolute values | Homes at km 1, 3, 8, 10, 20: where should the depot go? | At km 8, total distance 26 | d ≥ x − p and d ≥ p − x |
| 10 Infeasible models | Maths at least 6 h, English at least 5 h, but only 8 h available | Infeasible; 3 hours short in total | Elastic constraints (shortfall variables with penalties) |

Two details worth knowing. In 06, shadow prices only hold locally: with 44 kg of flour the profit is 30, not the
36 the shadow price predicts, because labour becomes the bottleneck. In 07, an oversized M still gives the right
answer but a much looser bound (20.96 instead of 11 for a true optimum of 10), which means more nodes on bigger
models. minicplex's presolve tightens some of these automatically.

### Modelling cheat sheet

| Rule | How to write it (x, y continuous; a, b binary) |
|---|---|
| A and B not both | a + b ≤ 1 |
| At least one of A and B | a + b ≥ 1 |
| A requires B | a ≤ b |
| A and B together or not at all | a = b |
| Exactly k chosen | a₁ + a₂ + … = k |
| No production without set-up (fixed cost) | x ≤ M·a, subtract cost × a in the objective |
| Minimum lot when producing | x ≥ lot × a |
| Minimise the maximum | new T, each term ≤ T, minimise T |
| Maximise the minimum | new T, each term ≥ T, maximise T |
| Minimise a sum of absolute values | d ≥ x − c and d ≥ c − x, minimise Σd |
| Find out how infeasible a model is | shortfall s ≥ 0 on each soft constraint, minimise Σ penalty × s |
| What one more unit of a resource is worth | solve the LP and read `r.duals` |

### Easy and hard models

| File | Type | Content |
|---|---|---|
| `examples/bakery.lp` | MIP | The integer bakery (try it with `--trace`): profit 20 |
| `examples/easy1_bakery.cpp` | LP | Bakery production plan: profit 21 (3 cakes, 1.5 loaves) |
| `examples/easy2_projects.cpp` | Binary MIP | Choose projects within a budget of 10: return 16 (A, C, D) |
| `examples/hard_production_plan.cpp` | MIP (hard) | 3 products × 6 weeks with set-ups, minimum lots, overtime, warehouse limits: cost 35,615, matches HiGHS |
| `examples/hard_staff_schedule.cpp` | Binary MIP (hard) | One week of shifts for 8 restaurant staff: coverage, a senior on every shift, no early shift after a late one, at most 3 days in a row, mentoring, two people kept apart: cost 6,571, matches HiGHS |

The hard examples export their models as `.lp` files so that you can verify them independently with HiGHS:

```bash
python3 tools/verify_with_highs.py build/hard_staff_schedule.lp
```

## Modelling API

```cpp
#include "solver.hpp"
using namespace mcplex;

Model m;
Var chairs = m.addVar(0, INF, VarType::Integer, "chairs");
Var tables = m.addVar(0, INF, VarType::Integer, "tables");
m.addConstr(2 * chairs + 5 * tables <= 40, "wood");
m.addConstr(3 * chairs + 2 * tables <= 30, "labor");
m.addConstr(chairs >= tables, "mix");
m.setObjective(30 * chairs + 70 * tables, ObjSense::Maximize);

Result r = solve(m);          // r.status, r.objective, r.x, r.nodes, ...
m.writeLP(std::cout);         // export in CPLEX LP format
```

## Java version

[`java/`](java/) is a complete port: the simplex kernel, presolve, Gomory cuts, reliability branching, the LP reader
and writer, the command line (including `--trace`), the benchmark and generator tools, all 15 examples and the tests.
It needs Java 17 or later and nothing else.

```bash
java/build.sh                       # javac + jar only, no Maven, no network; also runs the tests
# or: mvn -f java/pom.xml package

java -jar java/build/minicplex.jar examples/bakery.lp --trace     # same options as the C++ CLI
java -cp java/build/minicplex.jar minicplex.examples.Basics01OneVariable
```

Java has no operator overloading, so expressions are built fluently:

| C++ | Java |
|---|---|
| `2 * x + 3 * y <= 12` | `LinExpr.of(2, x).plus(3, y).le(12)` |
| `x >= y`, `x == 5` | `LinExpr.of(x).ge(y)`, `LinExpr.of(x).eq(5)` |
| `e += 4 * v;` | `e = e.plus(4, v);` (`LinExpr` is immutable) |
| `INF` | `Model.INF` |
| `VarType::Integer`, `ObjSense::Maximize` | `VarType.INTEGER`, `ObjSense.MAXIMIZE` |
| `solve(m, p)` | `Solver.solve(m, p)` |
| `r.x[v.id]` | `r.value(v)` or `r.x[v.id()]` |
| `readLPFile(path)`, `m.writeLP(os)` | `LpReader.readFile(path)`, `m.toLP()` |

`Params` has the same fields and defaults in both languages.

**Learning Java?** See [Learn Java with minicplex](#learn-java-with-minicplex): 20 lessons with self-grading exercises.

### Same answers, same path

A port can look identical and still drift: a different rounding here, a different tie-break there, and on a larger
model the search quietly takes another route. So the bar is not "same answers" but **same computation**:

| Check | Result |
|---|---|
| Full output of the 15 examples (timings excluded) and the `.lp` files they export | Identical, byte for byte |
| `--trace` output (every pivot, every cut, every node) | Identical, line for line |
| 13 benchmark models | Same status, objective, node count and iteration count |
| 2,000 random MIPs (5 seeds) | All identical, including nodes and iterations |
| Java's own test suite (mirrors the C++ tests) | 40 of 40 checks pass |

Getting there uncovered two real determinism bugs in the C++ version:

- **Ties.** Two Gomory cuts with exactly equal efficacy were ordered by an unstable `std::sort`, so the cut kept
  depended on the standard library. Cuts and strong-branching candidates now use a stable sort, and the node queue
  breaks remaining ties by insertion order.
- **FMA.** CI's GCC 15 targets CPUs with fused multiply-add and contracted `a*b + c` into one instruction with one
  rounding fewer, which changed the last bit and therefore the pivot sequence (4 nodes on CI, 11 locally for the
  staff schedule). The C++ build now uses `-ffp-contract=off`, so every compiler and CPU follows the same path.

On the benchmark set the Java version takes about 0.72 s in total against about 0.39 s for C++, JIT warm-up
included.

## Python version

[`python/`](python/README.md) is a third port, in pure Python with the standard library only (about 2,700 lines
including comments): the simplex kernel, presolve, Gomory cuts, reliability branching, the LP reader and writer, the
command line with `--trace`, a batch tool, all 15 examples and the tests.

```bash
python3 python/examples/easy1_bakery.py                    # examples run without installing anything
cd python && python3 -m minicplex ../examples/bakery.lp     # same options as the C++ CLI
python3 -m minicplex.bench ../bench/models                  # batch solve, same CSV format as minicplex_bench
pip install ./python                                        # optional: import minicplex from anywhere
```

Python has operator overloading, so models read almost exactly like the C++ ones, with Python naming:

```python
from minicplex import Model, VarType, ObjSense, Params, INF, solve

m = Model()
chairs = m.add_var(0, INF, VarType.INTEGER, "chairs")
tables = m.add_var(0, INF, VarType.INTEGER, "tables")
m.add_constr(2 * chairs + 5 * tables <= 40, "wood")
m.add_constr(3 * chairs + 2 * tables <= 30, "labor")
m.add_constr(chairs >= tables, "mix")
m.set_objective(30 * chairs + 70 * tables, ObjSense.MAXIMIZE)
r = solve(m, Params(verbose=True))    # r.status, r.objective, r.value(chairs), r.nodes ...
print(m.to_lp())
```

| C++ | Python |
|---|---|
| `m.addVar(0, INF, VarType::Integer, "x")` | `m.add_var(0, INF, VarType.INTEGER, "x")`; every argument has a default |
| `Params p; p.trace = true;` | `Params(trace=True)` (a dataclass with the same fields: `relax_integrality`, `cut_rounds`, ...) |
| `r.x[v.id]` | `r.value(v)` or `r.x[v.id]` |
| `readLPFile(path)`, `m.writeLP(os)` | `read_file(path)`, `m.to_lp()` / `m.write_lp(path)` |
| `checkFeasible(m, x)`, `evalObjective(m, x)` | `check_feasible(m, x)`, `eval_objective(m, x)` |

The same parity bar applies: the 15 examples and their `.lp` files match C++ byte for byte, `--trace` matches line
for line, and the 13 benchmark models plus 650 random models (MIP, LP and multi-knapsack) match in status,
objective, node count and iteration count. Python's own suite (20 tests, including 500 brute-force IPs under 3
parameter sets) passes on 3.9 and 3.13 in CI. Getting bit-identical results took a small
[`jmath.py`](python/minicplex/jmath.py): Python's `round` rounds half to even, `math.ceil`/`math.floor` return
integers (losing the sign of `-0.0` and failing on infinity), and `min(0.0, -0.0)` disagrees with Java's `Math.min`.

Being interpreted, it is slow: about 20 s for the benchmark set against 0.4 s for C++. That is fine for teaching,
the examples and models with a few dozen variables.

## How correctness is checked

| Check | What it does |
|---|---|
| Unit tests | Textbook LPs, infeasible and unbounded cases, Beale's cycling example, presolve, reader round trips |
| Brute force | 500 random integer programs under 3 parameter sets, compared with full enumeration |
| Gomory validity | Every cut is checked against every integer-feasible point of its model (288 cuts × 24,532 points) |
| Shadow prices | Each dual is compared with the finite-difference change of the optimum (235 rows) |
| Fuzzing | Random models compared with HiGHS (every CI run, new seed) and OR-Tools |
| Sanitizers | AddressSanitizer + UBSan build of the full test suite |
| Benchmarks | Results must match the baseline; speed changes are reported |
| Java vs C++, Python vs C++ | Examples, traces, benchmarks and fresh random models must match step for step |

Fuzzing has also found bugs in the reference solvers. HiGHS once reported "optimal 41" for a MIP whose LP
relaxation is unbounded; the objective decreases without limit along the ray (x1 + 7, x4 − 9), and minicplex
correctly reports "infeasible or unbounded". On another model HiGHS's presolve failed internally; minicplex said
"infeasible", which HiGHS without presolve and brute-force enumeration both confirmed. The comparison scripts now
handle both cases.

## Performance

| | v0.1 | Now |
|---|---|---|
| 13 benchmark models, total time | 2.78 s | about 0.3–0.4 s |
| Total simplex iterations on the benchmark set | 777,609 | 29,376 |
| Production-planning example (3 products × 6 weeks) | 0.72 s, 6,101 nodes | about 0.02 s, 417 nodes |

minicplex is meant for models with a few hundred rows and columns. Larger models need a revised simplex with a
sparse LU factorisation, which is the goal of the next major version.

## Code tour

The Chinese README has a detailed walkthrough with source excerpts and real `--trace` output. In short:

| Step | File | What to look at | Lines |
|---|---|---|---|
| 1 | `examples/basics/01–05` | How a model is built and `solve()` is called | 30–50 each |
| 2 | `include/model.hpp` | `Var`, `LinExpr`, `Constraint` | 150 |
| 3 | `include/solver.hpp` | `Params`, `Result` and the members of `LPEngine` | 172 |
| 4 | `src/simplex.cpp` | `pivot` → `primal` → `dual` → `solve` → `loadBasis` | 710 |
| 5 | `src/branch_and_bound.cpp` | `solve()` top to bottom: presolve → cuts → main loop | 533 |
| 6 | `src/presolve.cpp`, `src/lp_reader.cpp` | Self-contained, read last | 472 |

**Computational form.** Each row gets a slack `s = a·x`, giving `A x − s = 0` with bounds on both structural and slack
variables. Nonbasic variables rest at a bound (free ones at 0), so bounds need no extra rows and the all-slack basis
is always a valid start: no artificial variables.

**Primal simplex.** Phase 1 minimises the total bound violation of basic variables (the cost is rebuilt every
iteration); phase 2 optimises the real objective. An entering variable may jump straight to its other bound
(a bound flip) without a basis change.

**Dual simplex.** Used whenever the basis is dual feasible. Branching only tightens one bound, so the parent's
optimal basis stays dual feasible for the child and a few pivots usually restore optimality. The dual objective
rises monotonically, so the solve stops as soon as it passes the incumbent (cutoff pruning).

**Branch-and-bound.** Plunge along the rounding direction with warm starts, pushing the other child, together with
the parent's basis, onto a best-bound queue (ties: deeper first, then newest). After a plunge, pick the best node,
move incrementally from the current tableau to its stored basis, and re-solve with the dual simplex.

**Invariants the code relies on:**

| Invariant | Maintained by | Checked by |
|---|---|---|
| Basic values follow from nonbasic ones | incremental updates in `primal` / `dual` | `recomputeValues` |
| Reduced costs agree with the tableau | `pivot` updates them | `recomputeReducedCosts` |
| Each slack equals its row activity | implicit in the tableau | `solve()` re-checks rows against the original `A` |
| A node's bound ≤ any integer solution in its subtree | LP relaxation + bound strengthening | fuzzing and brute force |
| Accepted solutions are strictly feasible | polishing in `tryIncumbent` | `checkFeasible(…, 1e-7)` |
| Cuts never remove integer points | the Gomory formula | `testGomoryCutsAreValid` |

**Design trade-offs:**

| Choice | Benefit | Cost |
|---|---|---|
| Dense tableau | Short, readable, easy to debug | O(m·(n+m)) per pivot and in memory |
| One slack per row | No artificials, the start basis is always valid | m extra columns |
| Reliability branching with strong branching | 28% fewer nodes on the MIP test set, 94% fewer on production planning | Each node costs more on small models |
| Cuts at the root only | Globally valid, simple | No cuts inside the tree |
| Presolve never removes variables | No postsolve needed | Misses more aggressive reductions |

**Known limitation.** With unbounded integer variables and an LP bound that stays constant along a ray,
branch-and-bound may never prove optimality and stops at the node limit, usually holding the optimal solution
already. Fuzzing has met this once in about 6,000 models.

## Development

| Tool | Purpose |
|---|---|
| `ctest --test-dir build` | Unit tests, smoke tests of every example and the CLI, benchmark solvability |
| `-DMINICPLEX_SANITIZE=ON` | Build with AddressSanitizer + UBSan |
| `minicplex_gen` | Generate random models (`mixed`, `mkp` multi-knapsack, `lp`) |
| `minicplex_bench` | Solve every `.lp` in a folder, print a table or CSV, verify feasibility |
| `tools/fuzz_vs_highs.py` | Compare with HiGHS model by model (needs scipy) |
| `tools/fuzz_vs_ortools.py` | Compare with Google OR-Tools (GLOP for LPs, SCIP for MIPs) |
| `tools/bench_compare.py` | Compare with a baseline CSV: fail on changed results, report speed |
| `java/build.sh` | Build the Java version and run its tests |
| `tools/compare_java_cpp.py` | Compare C++ and Java benchmark CSVs; `--strict` also requires equal nodes and iterations |
| `tools/compare_examples_java_cpp.sh` | Run both sets of examples and diff their output |
| `python3 -m unittest discover -s python/tests` | The Python version's tests |
| `tools/compare_examples_py_cpp.sh` | Run the C++ and Python examples and diff their output (use `compare_java_cpp.py --label Python` for CSVs) |
| `docker build --target test .` | Build and run the C++ / Java / Python test suites in Ubuntu 24.04 |

```bash
./build/minicplex_gen --kind mixed --count 400 --seed 1 --out fuzz
./build/minicplex_bench fuzz --gap 1e-9 --nodes 200000 --quiet --csv fuzz/ours.csv
python3 tools/fuzz_vs_highs.py fuzz fuzz/ours.csv
```

GitHub Actions runs on every commit: build and test on Linux, macOS, and Windows, `cmake --install` into a staging
prefix, the Docker `test` and `runtime` images, the sanitizer build, 500 fresh random models against HiGHS, the
benchmark comparison, and the Java (JDK 17 and 21) and Python (3.9 and 3.13) jobs with the step-by-step comparison
against C++ and both courses' reference solutions. Tagging `v*` (or publishing a GitHub Release) builds the runtime
image for linux/amd64 and linux/arm64 and pushes it to `ghcr.io/xudaniel/minicplex`. See
[CONTRIBUTING.md](CONTRIBUTING.md) for the checklist.

## Repository layout

```
Dockerfile  .dockerignore
cmake/     minicplexConfig.cmake.in (installed with the library for find_package)
docs/      PRD.md / PRD.en.md (product requirements)  ortools-comparison.md  releases/  assets/
include/   model.hpp  solver.hpp  lp_reader.hpp  mps_reader.hpp  model_io.hpp  solution_io.hpp
src/       simplex.cpp  branch_and_bound.cpp  presolve.cpp  lp_reader.cpp  mps_reader.cpp
           model_io.cpp  solution_io.cpp  model.cpp  main.cpp
examples/  basics/ (01–10)  *.lp  *.mps  api_demo.cpp  easy1/easy2/hard_* examples
tools/     gen_random.cpp  bench.cpp  verify_with_highs.py  fuzz_vs_highs.py
           verify_with_ortools.py  fuzz_vs_ortools.py  bench_compare.py
           compare_java_cpp.py  compare_examples_java_cpp.sh  compare_examples_py_cpp.sh
bench/     models/  baseline.csv  baseline_v0.1.csv
tests/     test_solver.cpp
java/      build.sh  pom.xml  src/main/java/minicplex/  src/test/java/  examples/  tutorial/ (Java course)
python/    minicplex/ (solver package)  pyproject.toml  examples/  tests/  tutorial/ (Python course)
viz/       the solver visualizer: recorder.py (listens to the Python solver)  index.html  app.js  presets.json
           make_site.py  test_recorder.py  test_viz.py (online at https://xudaniel.github.io/minicplex/viz/)
learning/  hash-fourier/ (unrelated to the solver: SHA-256, FNV-1a, DFT and FFT in plain C, plus an
           interactive mini-course, Chinese only; arcade/ has four Fourier games and two hash games in English and Chinese;
           online at https://xudaniel.github.io/minicplex/hash-fourier/)
           staffing-agent/ (one sentence to a staffing plan in five steps: parse, guard, solve with OR-Tools,
           sanity check, explain; English and Chinese via --lang; walkthrough.py prints every step)
           itinerary-agent/ (change a trip with one sentence; CP-SAT scheduling; checks every stop;
           English and Chinese via --lang)
```

## Roadmap

A revised simplex with sparse LU factorisation (models with thousands of rows), cover cuts and cuts inside the
tree, and stronger presolve. See the [PRD](docs/PRD.en.md).

## Appendix: other learning materials

These live in [`learning/`](learning/) and are not part of the solver.

### Hash and Fourier in plain C

[`learning/hash-fourier/`](learning/hash-fourier/README.md): SHA-256, FNV-1a, DFT and FFT written from scratch, with an interactive mini-course (Chinese) and arcade games in English and Chinese, online at https://xudaniel.github.io/minicplex/hash-fourier/.

### From one sentence to a staffing plan

[`learning/staffing-agent/`](learning/staffing-agent/README.en.md) shows where an optimization model sits in a real workflow. A head nurse says one sentence; it passes through an assistant (reads it into a change request), a gatekeeper (rule checks), an accountant (integer program), an experienced colleague (does the answer look odd?) and a secretary (plain words, who signs). Out come the plan, the cost and the approver. It uses OR-Tools, the numbers belong to an invented clinic, and it runs in English or Chinese.

```bash
pip install ortools
cd learning/staffing-agent
python3 walkthrough.py --all --lang en
```

### Change a trip itinerary with one sentence

[`learning/itinerary-agent/`](learning/itinerary-agent/README.en.md) is the staffing agent's sister project: the same five stations, but the accountant now solves scheduling with time windows (CP-SAT). Say “I want to sleep in on day three, nothing before ten” and the three-day trip is rearranged, with every stop checked against opening hours and travel time. English and Chinese.

```bash
cd learning/itinerary-agent
python3 itinerary_agent.py --all --lang en
```

## Disclaimer and license

minicplex is a personal project by Daniel Xu, not affiliated with or endorsed by IBM or any IBM competitor. CPLEX is a trademark of IBM; minicplex only reads its public LP and MPS file formats. This is a learning project, not a CPLEX replacement. See the full [Disclaimer](DISCLAIMER.md).

[MIT](LICENSE). Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).
