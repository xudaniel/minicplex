// minicplex solver visualizer: turns a recording of the Python solver (viz/recorder.py) into frames you can step through.
// One frame = one line of the solver's --trace, plus the state right after it: the current point, the simplex path,
// the node being solved, the incumbent and the cuts so far.
"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ------------------------------------------------------------------ models

  // The example models live in presets.json (with their expected results, which the tests check).
  let PRESETS = [];

  // ------------------------------------------------------------------ words

  const T = {
    en: {
      title: "Solver Visualizer", course: "Python course", headline: "Watch a solver think",
      lede: "Every simplex pivot, every branch, every cut, from a real LP/MIP solver running in your browser. Pick a model and press play.",
      model: "Model", edit: "Edit the model (CPLEX LP format)",
      editHint: "Two variables get a picture of the feasible region; any size gets the search tree. Ctrl+Enter solves.",
      settings: "Solver settings", presolve: "Presolve", cuts: "Gomory cuts at the root", relax: 'Ignore "whole number" (LP only)',
      branching: "Branching rule", pc: "Reliability (pseudo-costs)", frac: "Most fractional",
      loading: "Loading Python…", solve: "Solve", solving: "Solving…",
      loadingStatus: "Loading Python and the solver into your browser (about 10 MB, only the first time)…",
      loadFail: "Could not load Python in this browser: ", solveFail: "The solver stopped with an error: ",
      parseFail: "Could not read the model: ", timeout: "This is taking too long; the visualizer is for small models.",
      truncated: "Large model: only the first part of the trace is shown.",
      nextNode: "Next node ⤵", slow: "Slow", normal: "Normal", fast: "Fast",
      plotTitle: "Feasible region", barsTitle: "Variable values at this step", treeTitle: "Branch-and-bound tree",
      logTitle: "Solver trace (click a line to jump)",
      foot: "The solver is minicplex's Python port: the same steps as the C++ and Java versions, unchanged. Not affiliated with IBM.",
      source: "Source",
      result: "Result", status: "Status", objective: "Objective", solution: "Solution", nodes: "Nodes",
      iterations: "Simplex iterations", cutsKept: "Gomory cuts kept", duals: "Shadow prices",
      noTreeLp: "A pure LP needs no branching, so there is no tree. Pick a model with whole-number variables to see one.",
      noTreeYet: "The tree appears when the first node is solved.",
      legRegion: "allowed plans", legNode: "this node's region", legPath: "simplex path", legInc: "best plan so far",
      legCut: "Gomory cut", legInt: "whole-number plans", legFrac: "not whole yet", legBranched: "branched",
      legIncumbent: "new best plan", legPruned: "pruned", legInfeasible: "infeasible", legActive: "being solved",
      best: "best", start: "Ready", startWhy2: "The shaded area holds every allowed plan; the best LP plan is always at a corner. Press ▶ or → to watch the solver.",
      startWhyN: "Press ▶ or → to watch the solver. With more than two variables, the bars show each variable's value at every step.",
      done: "Done", nodesWord: (n) => `${n} node${n === 1 ? "" : "s"}`, itersWord: (n) => `${n} simplex iteration${n === 1 ? "" : "s"}`,
      finished: (s, o) => `Finished: ${s}${o === null ? "" : `, objective ${o}`}`,
      statusNames: { Optimal: "optimal", Infeasible: "infeasible", Unbounded: "unbounded", InfeasibleOrUnbounded: "infeasible or unbounded",
        NodeLimit: "node limit reached", TimeLimit: "time limit reached", IterationLimit: "iteration limit reached" },
    },
    zh: {
      title: "求解器可视化", course: "Python 课", headline: "看求解器怎么想",
      lede: "单纯形的每一次换基、每一次分支、每一个割平面，都来自一个在你浏览器里运行的真实 LP/MIP 求解器。选一个模型，按播放。",
      model: "模型", edit: "编辑模型（CPLEX LP 格式）",
      editHint: "两个变量时能画出可行域；任何大小都能画搜索树。Ctrl+Enter 求解。",
      settings: "求解设置", presolve: "预处理", cuts: "根节点 Gomory 割", relax: "不管“必须是整数”（只解 LP）",
      branching: "分支规则", pc: "可靠性分支（伪成本）", frac: "最分数变量",
      loading: "正在加载 Python…", solve: "求解", solving: "求解中…",
      loadingStatus: "正在把 Python 和求解器加载到你的浏览器里（约 10 MB，只有第一次需要）…",
      loadFail: "这个浏览器加载不了 Python：", solveFail: "求解器出错了：",
      parseFail: "读不懂这个模型：", timeout: "算得太久了；可视化只适合小模型。",
      truncated: "模型较大：只显示 trace 的前一部分。",
      nextNode: "下一个节点 ⤵", slow: "慢", normal: "中", fast: "快",
      plotTitle: "可行域", barsTitle: "这一步各变量的取值", treeTitle: "分支定界树",
      logTitle: "求解器 trace（点一行就跳过去）",
      foot: "求解器是 minicplex 的 Python 版，和 C++、Java 版每一步都相同，没有改动。与 IBM 无关。",
      source: "源代码",
      result: "结果", status: "状态", objective: "目标值", solution: "解", nodes: "节点数",
      iterations: "单纯形迭代", cutsKept: "保留的 Gomory 割", duals: "影子价格",
      noTreeLp: "纯线性规划不需要分支，所以没有树。选一个有整数变量的模型就能看到。",
      noTreeYet: "解完第一个节点，树就会出现。",
      legRegion: "所有合法方案", legNode: "当前节点的区域", legPath: "单纯形路径", legInc: "目前最好的方案",
      legCut: "Gomory 割", legInt: "整数方案", legFrac: "还不是整数", legBranched: "已分支",
      legIncumbent: "新的最好方案", legPruned: "剪枝", legInfeasible: "不可行", legActive: "正在求解",
      best: "最好", start: "准备好了", startWhy2: "阴影部分是所有合法的方案；LP 的最优方案一定在某个角上。按 ▶ 或 → 看求解器怎么算。",
      startWhyN: "按 ▶ 或 → 看求解器怎么算。变量多于两个时，条形图显示每一步各变量的取值。",
      done: "完成", nodesWord: (n) => `${n} 个节点`, itersWord: (n) => `${n} 次单纯形迭代`,
      finished: (s, o) => `求解完成：${s}${o === null ? "" : `，目标值 ${o}`}`,
      statusNames: { Optimal: "最优", Infeasible: "不可行", Unbounded: "无界", InfeasibleOrUnbounded: "不可行或无界",
        NodeLimit: "达到节点上限", TimeLimit: "达到时间上限", IterationLimit: "达到迭代上限" },
    },
  };

  // What each kind of step means, in plain words.
  const WHY = {
    en: {
      presolve: ["Presolve", "Before the real work, presolve tidies the model: it tightens bounds (for example \"cake is at most 4\") so the search has less space to cover."],
      node: ["Node", "A new node: the original problem plus the extra limits added by branching on the way here. Each node gets its own LP relaxation."],
      lpstart: ["LP", "Solve the LP relaxation: for now, fractions are allowed. Right after a branch the old answer is still \"dual feasible\", so the dual simplex repairs it in a few steps; otherwise the primal simplex climbs from corner to corner."],
      primal: ["Primal simplex", "Walk along an edge of the region to a neighbouring corner with a better objective. The entering variable starts to move; the leaving variable is the first one to hit its limit."],
      dual: ["Dual simplex", "The old answer breaks a new limit. Push the offending variable back to its bound and let another variable take up the slack, giving up as little objective as possible."],
      lpopt: ["LP solved", "No neighbouring corner is better, so this LP is solved. Its value is a bound: no whole-number plan inside this node can beat it."],
      lpinf: ["Infeasible", "No plan satisfies every limit in this node, so nothing inside it can be the answer."],
      lpcut: ["Cut off", "The LP stopped early: even its best possible value cannot beat the best plan already found."],
      lpother: ["LP", "The LP ended without an optimal answer."],
      strong: ["Strong branching", "Briefly try both sides of a candidate variable to see which branch moves the bound the most. The solver remembers these \"pseudo-costs\" and later chooses without trying."],
      branch: ["Branch", "The LP answer has a fraction, so split into two cases: ≤ the round-down or ≥ the round-up. Every whole-number plan lands in one of them; only the fractional slice in between is thrown away. One child is solved right away (a dive), the other waits in a queue."],
      pruneInf: ["Prune", "This case has no feasible plan, so the whole branch is closed."],
      pruneBound: ["Prune", "The best this case could ever reach is no better than a plan already in hand, so there is no point exploring it."],
      incumbent: ["New best plan", "The LP answer is already all whole numbers, so it is a real plan. It becomes the incumbent: the best plan so far, and the bar every other node must beat."],
      intNoGain: ["Whole numbers", "A real plan, but not better than the incumbent."],
      heuristic: ["Heuristic", "Round the LP answer and check it. A good plan found early lets the solver prune much more of the tree."],
      pop: ["Queue", "This dive is over. Take the waiting node with the best bound from the queue and restore its saved basis, so its LP starts warm instead of from scratch."],
      cut: ["Gomory cut", "A new limit that every whole-number plan satisfies but the current fractional corner breaks. It slices a sliver off the region without losing a single whole-number point."],
      cutRound: ["Cuts", "Add the new cuts to the model and re-solve the root LP from the current basis with the dual simplex."],
      cutBound: ["Cuts", "The cuts tightened the root bound, so the gap to the best possible whole-number plan shrinks."],
      done: ["Done", "Every node is either solved, pruned or infeasible, so the answer is proved: nothing unexplored could be better."],
      doneInf: ["Done", "Every branch was closed without finding a single whole-number plan. Since branching never loses a whole-number point, that proves there is none."],
      other: ["", ""],
    },
    zh: {
      presolve: ["预处理", "正式计算之前先化简题目：收紧边界（比如推出“蛋糕最多 4 个”），让后面要搜索的范围小一点。"],
      node: ["节点", "一个新节点：原题加上一路分支下来新增的限制。每个节点都要解一次自己的 LP 松弛。"],
      lpstart: ["LP", "解 LP 松弛：暂时允许取小数。刚分支完时旧的解仍然“对偶可行”，对偶单纯形几步就能修好；否则用原始单纯形从一个角爬到另一个角。"],
      primal: ["原始单纯形", "沿着可行域的一条边，走到目标更好的相邻角。进基变量开始变化，最先碰到限制的变量离基。"],
      dual: ["对偶单纯形", "旧的解违反了新的限制。把越界的变量推回边界，让另一个变量来补位，同时让目标损失最小。"],
      lpopt: ["LP 解完", "没有更好的相邻角了，这个 LP 解完。它的值是一个界：这个节点里任何整数方案都不可能比它更好。"],
      lpinf: ["不可行", "这个节点里没有满足所有限制的方案，所以答案不可能在这里。"],
      lpcut: ["截断", "LP 提前停下：它最好也比不过已经找到的方案。"],
      lpother: ["LP", "LP 没有得到最优解就结束了。"],
      strong: ["强分支", "对候选变量两边都试算几步，看哪个分支最能把界抬高。求解器会记住这些“伪成本”，以后不试算也能选。"],
      branch: ["分支", "LP 解里有小数，于是分成两种情况：≤ 向下取整，或 ≥ 向上取整。每个整数方案都落在其中一边，扔掉的只是中间那条带小数的缝。一个孩子马上解（下潜），另一个放进队列等着。"],
      pruneInf: ["剪枝", "这种情况没有可行方案，整支都关掉。"],
      pruneBound: ["剪枝", "这种情况最好也不比手里已有的方案好，没必要再往下找。"],
      incumbent: ["新的最好方案", "LP 解已经全是整数，是一个真正的方案。它成为当前最好解（incumbent），其他节点都得超过它才有意义。"],
      intNoGain: ["整数解", "是一个真正的方案，但不比当前最好解好。"],
      heuristic: ["启发式", "把 LP 解四舍五入再检查。早点找到一个好方案，后面就能剪掉更多的树。"],
      pop: ["队列", "这次下潜结束。从队列里取出界最好的节点，恢复它保存的基，让它的 LP 接着算，而不是从头算。"],
      cut: ["Gomory 割", "一条新的限制：所有整数方案都满足它，但当前带小数的角不满足。它从可行域上切下一小块，一个整数点都不会丢。"],
      cutRound: ["割平面", "把新割加进模型，从当前的基出发，用对偶单纯形重新解根节点。"],
      cutBound: ["割平面", "割平面把根节点的界压紧了，离最好的整数方案更近了。"],
      done: ["完成", "每个节点要么解完、要么剪掉、要么不可行，所以答案得到了证明：没搜过的地方不可能有更好的方案。"],
      doneInf: ["完成", "每一支都关掉了，一个整数方案也没找到。分支从来不会丢掉整数点，所以这就证明了：整数方案根本不存在。"],
      other: ["", ""],
    },
  };

  // The solver's trace is written in Chinese; this turns each kind of line into English.
  const BOUND_EN = { "下界": "lower bound", "上界": "upper bound" };
  const RULES = [
    [/^\[节点 (\d+)\] 深度 (\d+)(?:，由 (.+) 分出来)?$/, (m) => `[Node ${m[1]}] depth ${m[2]}${m[3] ? `, made by ${m[3]}` : ""}`],
    [/^\[LP\] 当前基(对偶可行|不是对偶可行) → 用(对偶单纯形|原始单纯形)$/, (m) =>
      `[LP] The current basis is ${m[1] === "对偶可行" ? "dual feasible" : "not dual feasible"} → use the ${m[2] === "对偶单纯形" ? "dual" : "primal"} simplex`],
    [/^\[LP\] 结果：(最优|不可行|无界|达到迭代上限|被截断（不可能比已有整数解更好）)(?:，目标值 (\S+))?$/, (m) =>
      `[LP] Result: ${{ "最优": "optimal", "不可行": "infeasible", "无界": "unbounded", "达到迭代上限": "iteration limit reached",
        "被截断（不可能比已有整数解更好）": "cut off (cannot beat the best plan so far)" }[m[1]]}${m[2] ? `, objective ${m[2]}` : ""}`],
    [/^第 (\d+) 步（原始单纯形·(第一|第二)阶段）：(\S+) 进基（从(上界|0|下界)(增大|减小)，既约成本 (\S+)）(.*)$/, (m) => {
      const from = m[4] === "0" ? "0" : `its ${BOUND_EN[m[4]]}`;
      let rest = m[7], r;
      if ((r = /^，走到另一侧边界（bound flip），步长 (\S+)$/.exec(rest))) rest = `; it reaches its other bound (bound flip), step length ${r[1]}`;
      else if ((r = /^，(\S+) 离基停在(下界|上界) (\S+)，步长 (\S+)$/.exec(rest))) rest = `; ${r[1]} leaves at its ${BOUND_EN[r[2]]} ${r[3]}, step length ${r[4]}`;
      return `Step ${m[1]} (primal simplex, phase ${m[2] === "第一" ? 1 : 2}): ${m[3]} enters, ${m[5] === "增大" ? "increasing" : "decreasing"} from ${from} (reduced cost ${m[6]})${rest}`;
    }],
    [/^第 (\d+) 步（对偶单纯形）：(\S+) = (\S+) 越过(下界|上界) (\S+)，离基；(\S+) 进基（比值 (\S+)）$/, (m) =>
      `Step ${m[1]} (dual simplex): ${m[2]} = ${m[3]} is past its ${BOUND_EN[m[4]]} ${m[5]} and leaves; ${m[6]} enters (ratio ${m[7]})`],
    [/^强分支试算 (\S+) = (\S+)：向下目标变差 (\S+)，向上变差 (\S+)$/, (m) => {
      const v = (s) => (s === "剪掉" ? "pruned" : s);
      return `Strong branching on ${m[1]} = ${m[2]}: going down costs ${v(m[3])}, going up costs ${v(m[4])}`;
    }],
    [/^分支：(\S+) = (\S+) 不是整数 → 先走 (.+?)（下潜，接着用当前单纯形表），(.+) 放进队列$/, (m) =>
      `Branch: ${m[1]} = ${m[2]} is not whole → dive into ${m[3]} first (reusing the current tableau); ${m[4]} waits in the queue`],
    [/^剪枝：这种情况不可行$/, () => "Prune: this case is infeasible"],
    [/^剪枝：这种情况最好也比已有整数解差$/, () => "Prune: even at its best, this case is worse than the best plan so far"],
    [/^剪枝：界 (\S+) 不比已有整数解 (\S+) 好$/, (m) => `Prune: bound ${m[1]} is no better than the best plan so far, ${m[2]}`],
    [/^剪枝：强分支发现某个变量两侧都不可行或被截断$/, () => "Prune: strong branching found a variable whose two sides are both infeasible or cut off"],
    [/^LP 解全是整数，成为新的最优整数解：(\S+)$/, (m) => `The LP solution is all whole numbers: new best plan, ${m[1]}`],
    [/^LP 解全是整数，但不比已有整数解好$/, () => "The LP solution is all whole numbers, but no better than the best plan so far"],
    [/^LP 解全是整数，但严格检查不可行（只在数值误差范围内成立），放弃$/, () =>
      "The LP solution is all whole numbers but fails the strict check (only true within rounding error): discarded"],
    [/^取整启发式：把 LP 解四舍五入后得到可行的整数解（(.+)），新的最优整数解：(\S+)$/, (m) =>
      `Rounding heuristic: rounding the LP solution gives a feasible whole-number plan (${m[1].replace(/，/g, ", ")}), new best plan ${m[2]}`],
    [/^（下潜结束，从队列取出界最好的节点，恢复它保存的基）$/, () => "(The dive is over: take the node with the best bound from the queue and restore its saved basis)"],
    [/^\[割平面\] 新割 (\S+)：(.*)$/, (m) => `[Cuts] New cut ${m[1]}: ${m[2]}`],
    [/^\[割平面\] 第 (\d+) 轮：加入 (\d+) 个割平面，重新求解根节点$/, (m) =>
      `[Cuts] Round ${m[1]}: add ${m[2]} cut${m[2] === "1" ? "" : "s"} and re-solve the root`],
    [/^\[割平面\] 根节点的界：(\S+) → (\S+)$/, (m) => `[Cuts] Root bound: ${m[1]} → ${m[2]}`],
    [/^\[割平面\] 节点 (\d+)：加入 (\d+) 个覆盖割，重新求解$/, (m) =>
      `[Cuts] Node ${m[1]}: add ${m[2]} cover cut${m[2] === "1" ? "" : "s"} and re-solve`],
    [/^\[割平面\] 节点的界：(\S+) → (\S+)$/, (m) => `[Cuts] Node bound: ${m[1]} → ${m[2]}`],
    [/^\[割平面\] 节点的界没有改进，撤回这些覆盖割$/, () =>
      "[Cuts] The node bound did not improve: withdraw these cover cuts"],
  ];
  function translate(line) {
    if (lang !== "en") return line;
    const indent = /^\s*/.exec(line)[0], body = line.slice(indent.length);
    for (const [re, f] of RULES) {
      const m = re.exec(body);
      if (m) return indent + f(m);
    }
    return line;
  }

  function kindOf(text) {
    const s = text.trim();
    if (s.startsWith("[节点 ")) return "node";
    if (s.startsWith("[LP] 当前基")) return "lpstart";
    if (/^第 \d+ 步（原始/.test(s)) return "primal";
    if (/^第 \d+ 步（对偶/.test(s)) return "dual";
    if (s.startsWith("[LP] 结果：最优")) return "lpopt";
    if (s.startsWith("[LP] 结果：不可行")) return "lpinf";
    if (s.startsWith("[LP] 结果：被截断")) return "lpcut";
    if (s.startsWith("[LP] 结果")) return "lpother";
    if (s.startsWith("强分支试算")) return "strong";
    if (s.startsWith("分支：")) return "branch";
    if (s.startsWith("剪枝：这种情况不可行")) return "pruneInf";
    if (s.startsWith("剪枝：")) return "pruneBound";
    if (s.startsWith("LP 解全是整数，成为")) return "incumbent";
    if (s.startsWith("LP 解全是整数")) return "intNoGain";
    if (s.startsWith("取整启发式")) return "heuristic";
    if (s.startsWith("（下潜结束")) return "pop";
    if (s.startsWith("[割平面] 新割")) return "cut";
    if (s.startsWith("[割平面] 第")) return "cutRound";
    if (s.startsWith("[割平面] 根节点的界")) return "cutBound";
    if (s.startsWith("Presolve:")) return "presolve";
    return "other";
  }
  // What a line says about the node it belongs to (same rules as recorder._outcome).
  const OUTCOME = { pruneInf: "infeasible", pruneBound: "pruned", incumbent: "incumbent", intNoGain: "pruned", branch: "branched", heuristic: "heuristic" };

  // ------------------------------------------------------------------ state

  let lang = "en";
  try {
    const q = new URLSearchParams(location.search).get("lang");
    lang = q === "zh" || q === "en" ? q : localStorage.getItem("minicplex-viz-lang") === "zh" ? "zh" : "en";
  } catch (e) { /* storage may be blocked */ }
  const t = (k) => T[lang][k];

  let data = null;        // the recording
  let frames = [];        // see build()
  let pts = [];           // every simplex point, in order
  let incs = [];          // incumbents, in order
  let cuts = [];          // Gomory cuts, in order
  let nodes = [];         // nodes with startFrame / statusFrame / lpFrame
  let layout = null;      // tree positions
  let geo = null;         // plot geometry (2-variable models)
  let cur = 0, shownLog = -1, timer = null;

  const fmt = (v) => {
    if (v === null || v === undefined) return "∞";
    if (Math.abs(v) < 1e-9) return "0";
    const r = Math.round(v * 1e4) / 1e4;
    return String(r);
  };
  const point = (x) => `(${x.map(fmt).join(", ")})`;

  function build(d) {
    data = d; frames = []; pts = []; incs = []; cuts = [];
    nodes = d.nodes.map((n) => ({ ...n, startFrame: Infinity, statusFrame: Infinity, shownStatus: null, lpFrame: Infinity }));
    const st = { node: 0, x: null, obj: null, from: 0, to: 0, inc: -1, cuts: 0 };
    const snap = () => ({ node: st.node, x: st.x, obj: st.obj, from: st.from, to: st.to, inc: st.inc, cuts: st.cuts });
    frames.push({ kind: "start", text: null, ...snap() });
    let pendingInc = -1;
    const top = () => frames[frames.length - 1];
    for (const ev of d.events) {
      if (ev.t === "log") {
        if (pendingInc >= 0) { st.inc = pendingInc; pendingInc = -1; }
        const kind = kindOf(ev.text);
        frames.push({ kind, text: ev.text, ...snap() });
        const n = st.node ? nodes[st.node - 1] : null;
        const out = OUTCOME[kind];
        if (n && out && (n.shownStatus === null || n.shownStatus === "heuristic" || out !== "heuristic")) {
          if (n.shownStatus !== out) { n.shownStatus = out; n.statusFrame = frames.length - 1; }
        }
        if (n && kind === "lpinf" && n.shownStatus === null) { n.shownStatus = "infeasible"; n.statusFrame = frames.length - 1; }
        continue;
      }
      if (ev.t === "node") {
        st.node = ev.id; st.from = st.to = pts.length;
        nodes[ev.id - 1].startFrame = frames.length - 1;
      } else if (ev.t === "start" || ev.t === "step") {
        if (ev.t === "start") st.from = pts.length;
        pts.push(ev.x); st.to = pts.length; st.x = ev.x; st.obj = ev.obj;
      } else if (ev.t === "lp") {
        if (ev.obj !== null && ev.x.every((v) => v !== null)) { st.x = ev.x; st.obj = ev.obj; }
        if (st.node) nodes[st.node - 1].lpFrame = frames.length - 1;
      } else if (ev.t === "cut") {
        cuts.push(ev); st.cuts = cuts.length;
      } else if (ev.t === "incumbent") {
        incs.push(ev); pendingInc = incs.length - 1;
        continue;   // shown with the trace line that announces it
      }
      Object.assign(top(), snap());
    }
    if (pendingInc >= 0) st.inc = pendingInc;
    frames.push({ kind: "done", text: null, ...snap() });
    layout = layoutTree();
    geo = d.model.vars.length === 2 ? geometry() : null;
    cur = 0; shownLog = -1;
  }

  // ------------------------------------------------------------------ geometry (two variables)

  // Keep the part of polygon P where a*x + b*y <= c (Sutherland–Hodgman).
  function clip(P, a, b, c) {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length];
      const fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c;
      if (fp <= 1e-9) out.push(p);
      if ((fp < -1e-9 && fq > 1e-9) || (fp > 1e-9 && fq < -1e-9)) {
        const s = fp / (fp - fq);
        out.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]);
      }
    }
    return out;
  }
  function halfPlanes() {
    const H = [];
    for (const c of data.model.constraints) {
      const a = c.coefs["0"] || 0, b = c.coefs["1"] || 0;
      if (c.sense !== ">=") H.push([a, b, c.rhs]);
      if (c.sense !== "<=") H.push([-a, -b, -c.rhs]);
    }
    return H;
  }
  function boundPlanes(lb, ub) {
    const H = [];
    if (lb[0] !== null) H.push([-1, 0, -lb[0]]);
    if (ub[0] !== null) H.push([1, 0, ub[0]]);
    if (lb[1] !== null) H.push([0, -1, -lb[1]]);
    if (ub[1] !== null) H.push([0, 1, ub[1]]);
    return H;
  }
  function region(H, box) {
    let P = box;
    for (const [a, b, c] of H) { P = clip(P, a, b, c); if (!P.length) break; }
    return P;
  }
  function geometry() {
    const V = data.model.vars;
    const B = 1e4;
    const big = [[-B, -B], [B, -B], [B, B], [-B, B]];
    const H = halfPlanes().concat(boundPlanes(V.map((v) => v.lb), V.map((v) => v.ub)));
    const P = region(H, big);
    let xs = [0], ys = [0], unbounded = false;
    for (const p of P) {
      if (Math.abs(p[0]) > B * 0.99 || Math.abs(p[1]) > B * 0.99) { unbounded = true; continue; }
      xs.push(p[0]); ys.push(p[1]);
    }
    for (const p of pts.concat(incs.map((i) => i.x))) if (p.every((v) => v !== null && Math.abs(v) < B)) { xs.push(p[0]); ys.push(p[1]); }
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (!P.length) {   // nothing feasible: frame the constraint lines near the origin
      for (const [a, b, c] of halfPlanes()) {
        if (a) xs.push(c / a);
        if (b) ys.push(c / b);
      }
      x0 = Math.min(...xs); x1 = Math.max(...xs); y0 = Math.min(...ys); y1 = Math.max(...ys);
    }
    if (unbounded) { x1 += (x1 - x0) * 0.5 + 2; y1 += (y1 - y0) * 0.5 + 2; }
    const pad = (lo, hi) => { const s = Math.max(hi - lo, 3); return [lo - s * 0.1, hi + s * 0.12]; };
    [x0, x1] = pad(x0, x1); [y0, y1] = pad(y0, y1);
    const view = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const ints = V.every((v) => v.type !== "C");
    let lattice = [];
    if (ints && (Math.floor(x1) - Math.ceil(x0) + 1) * (Math.floor(y1) - Math.ceil(y0) + 1) <= 2500) {
      const Hc = halfPlanes(), Hb = boundPlanes(V.map((v) => v.lb), V.map((v) => v.ub));
      for (let i = Math.ceil(x0); i <= x1; i++) for (let j = Math.ceil(y0); j <= y1; j++) {
        const ok = Hc.concat(Hb).every(([a, b, c]) => a * i + b * j <= c + 1e-9 * (1 + Math.abs(c)));
        lattice.push([i, j, ok]);
      }
    }
    return { x0, x1, y0, y1, view, region: region(H, view), H, lattice };
  }

  // ------------------------------------------------------------------ drawing helpers

  const W = 500, M = { l: 46, r: 14, t: 14, b: 40 };
  const sx = (x) => M.l + ((x - geo.x0) / (geo.x1 - geo.x0)) * (W - M.l - M.r);
  const sy = (y) => W - M.b - ((y - geo.y0) / (geo.y1 - geo.y0)) * (W - M.t - M.b);
  const poly = (P) => P.map((p) => `${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(" ");
  function lineInView(a, b, c) {   // the part of a*x + b*y = c inside the view, or null
    const ends = [];
    const { x0, x1, y0, y1 } = geo;
    if (Math.abs(b) > 1e-12) for (const x of [x0, x1]) { const y = (c - a * x) / b; if (y >= y0 - 1e-9 && y <= y1 + 1e-9) ends.push([x, y]); }
    if (Math.abs(a) > 1e-12) for (const y of [y0, y1]) { const x = (c - b * y) / a; if (x >= x0 - 1e-9 && x <= x1 + 1e-9) ends.push([x, y]); }
    if (ends.length < 2) return null;
    ends.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    return [ends[0], ends[ends.length - 1]];
  }
  function ticks(lo, hi) {
    const span = hi - lo, raw = span / 6, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= raw) || mag * 10;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
    return out;
  }
  const star = (x, y, r) => {
    const p = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
      p.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`);
    }
    return p.join(" ");
  };
  const legend = (items) => items.map(([color, label, style]) => `<span><i style="background:${color};${style || ""}"></i>${esc(label)}</span>`).join("");

  // ------------------------------------------------------------------ plot

  function renderPlot(f) {
    const box = $("plot");
    if (!geo) return renderBars(f);
    $("plot-title").textContent = t("plotTitle");
    const V = data.model.vars, out = [];
    out.push(`<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="${esc(t("plotTitle"))}">`);
    out.push(`<defs><clipPath id="clipv"><rect x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${W - M.t - M.b}"/></clipPath>
      <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>`);
    // axes and grid
    for (const v of ticks(geo.x0, geo.x1)) out.push(`<line x1="${sx(v)}" y1="${M.t}" x2="${sx(v)}" y2="${W - M.b}" stroke="var(--line)" stroke-width="${v === 0 ? 1.4 : 0.5}"/><text x="${sx(v)}" y="${W - M.b + 16}" font-size="11" text-anchor="middle" fill="var(--muted)">${fmt(v)}</text>`);
    for (const v of ticks(geo.y0, geo.y1)) out.push(`<line x1="${M.l}" y1="${sy(v)}" x2="${W - M.r}" y2="${sy(v)}" stroke="var(--line)" stroke-width="${v === 0 ? 1.4 : 0.5}"/><text x="${M.l - 6}" y="${sy(v) + 4}" font-size="11" text-anchor="end" fill="var(--muted)">${fmt(v)}</text>`);
    out.push(`<text x="${(M.l + W - M.r) / 2}" y="${W - 6}" font-size="13" text-anchor="middle" font-weight="600">${esc(V[0].name)} →</text>`);
    out.push(`<text x="12" y="${(M.t + W - M.b) / 2}" font-size="13" text-anchor="middle" font-weight="600" transform="rotate(-90 12 ${(M.t + W - M.b) / 2})">${esc(V[1].name)} →</text>`);
    out.push(`<g clip-path="url(#clipv)">`);
    // the original feasible region
    if (geo.region.length) out.push(`<polygon points="${poly(geo.region)}" fill="var(--region)" stroke="var(--accent)" stroke-width="1.2" stroke-opacity=".6"/>`);
    // this node's region (the original one cut down by the bounds branching added)
    const node = f.node ? nodes[f.node - 1] : null;
    if (node) {
      const R = region(geo.H.concat(boundPlanes(node.lb, node.ub)), geo.view);
      if (R.length) out.push(`<polygon points="${poly(R)}" fill="var(--node)" stroke="var(--branch)" stroke-width="2"/>`);
    }
    // constraint lines with their names
    data.model.constraints.forEach((c) => {
      const L = lineInView(c.coefs["0"] || 0, c.coefs["1"] || 0, c.rhs);
      if (!L) return;
      out.push(`<line x1="${sx(L[0][0])}" y1="${sy(L[0][1])}" x2="${sx(L[1][0])}" y2="${sy(L[1][1])}" stroke="var(--accent)" stroke-width="1" stroke-opacity=".55"/>`);
      const lx = Math.min(Math.max(sx(L[0][0]), M.l + 4), W - M.r - 60), ly = Math.min(Math.max(sy(L[0][1]), M.t + 12), W - M.b - 6);
      out.push(`<text x="${lx + 4}" y="${ly - 4}" font-size="11" fill="var(--accent)">${esc(c.name)}</text>`);
    });
    // Gomory cuts found so far
    for (let k = 0; k < f.cuts; k++) {
      const c = cuts[k], L = lineInView(c.coefs["0"] || 0, c.coefs["1"] || 0, c.rhs);
      if (!L) continue;
      out.push(`<line x1="${sx(L[0][0])}" y1="${sy(L[0][1])}" x2="${sx(L[1][0])}" y2="${sy(L[1][1])}" stroke="var(--cut)" stroke-width="2" stroke-dasharray="6 4"/>`);
      const mx = (sx(L[0][0]) + sx(L[1][0])) / 2, my = (sy(L[0][1]) + sy(L[1][1])) / 2;
      out.push(`<text x="${mx + 6}" y="${my - 6}" font-size="11" font-weight="600" fill="var(--cut)">gmi${k + 1}</text>`);
    }
    // whole-number points
    for (const [i, j, ok] of geo.lattice) out.push(`<circle cx="${sx(i)}" cy="${sy(j)}" r="${ok ? 3 : 1.6}" fill="${ok ? "var(--int)" : "var(--muted)"}" fill-opacity="${ok ? 0.85 : 0.35}"/>`);
    // objective: the line through the current point, and which way is better
    const c0 = Number(data.model.objective.terms["0"] || 0), c1 = Number(data.model.objective.terms["1"] || 0);
    if (f.x && f.x.every((v) => v !== null) && (c0 || c1)) {
      const val = c0 * f.x[0] + c1 * f.x[1];
      const L = lineInView(c0, c1, val);
      if (L) out.push(`<line x1="${sx(L[0][0])}" y1="${sy(L[0][1])}" x2="${sx(L[1][0])}" y2="${sy(L[1][1])}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="2 4"/>`);
      const sgn = data.model.sense === "max" ? 1 : -1;
      const dx = sgn * c0 * (W - M.l - M.r) / (geo.x1 - geo.x0), dy = -sgn * c1 * (W - M.t - M.b) / (geo.y1 - geo.y0);
      const len = Math.hypot(dx, dy) || 1, ax = sx(f.x[0]), ay = sy(f.x[1]);
      out.push(`<line x1="${ax}" y1="${ay}" x2="${ax + (dx / len) * 38}" y2="${ay + (dy / len) * 38}" stroke="var(--muted)" stroke-width="1.5" marker-end="url(#arrow)"/>`);
    }
    // the simplex path of the current LP solve
    const path = pts.slice(f.from, f.to).filter((p) => p.every((v) => v !== null));
    if (path.length > 1) out.push(`<polyline points="${poly(path)}" fill="none" stroke="var(--path)" stroke-width="2.5" stroke-linejoin="round"/>`);
    for (const p of path.slice(0, -1)) out.push(`<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="3.5" fill="var(--bg)" stroke="var(--path)" stroke-width="2"/>`);
    // best plan so far
    if (f.inc >= 0) {
      const x = incs[f.inc].x;
      out.push(`<polygon points="${star(sx(x[0]), sy(x[1]), 10)}" fill="var(--inc)" stroke="var(--bg)" stroke-width="1.5"/>`);
    }
    out.push(`</g>`);
    // the current point, labelled
    if (f.x && f.x.every((v) => v !== null)) {
      const X = sx(f.x[0]), Y = sy(f.x[1]);
      out.push(`<circle cx="${X}" cy="${Y}" r="6.5" fill="var(--point)" stroke="var(--bg)" stroke-width="2"/>`);
      const right = X < W - 150;
      out.push(`<text x="${X + (right ? 10 : -10)}" y="${Y - 10}" font-size="12" font-weight="600" text-anchor="${right ? "start" : "end"}" paint-order="stroke" stroke="var(--bg)" stroke-width="3">${esc(point(f.x))}${f.obj !== null ? ` → ${fmt(f.obj)}` : ""}</text>`);
    }
    if (f.inc >= 0) {
      const x = incs[f.inc].x;
      out.push(`<text x="${sx(x[0]) + 12}" y="${sy(x[1]) + 16}" font-size="11" font-weight="600" fill="var(--inc)" paint-order="stroke" stroke="var(--bg)" stroke-width="3">${esc(t("best"))} ${fmt(incs[f.inc].obj)}</text>`);
    }
    out.push(`</svg>`);
    box.innerHTML = out.join("");
    const items = [["var(--region)", t("legRegion"), "border:1px solid var(--accent)"], ["var(--node)", t("legNode"), "border:2px solid var(--branch)"],
      ["var(--path)", t("legPath")], ["var(--inc)", t("legInc"), "clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)"]];
    if (cuts.length) items.push(["var(--cut)", t("legCut")]);
    if (geo.lattice.length) items.push(["var(--int)", t("legInt"), "border-radius:50%"]);
    $("plot-legend").innerHTML = legend(items);
  }

  function renderBars(f) {
    $("plot-title").textContent = t("barsTitle");
    const V = data.model.vars.slice(0, 40), rowH = 26, labelW = 90, Wb = 500;
    const H = Math.max(rowH * V.length + 20, 120);
    const hi = V.map((v, j) => {
      let m = v.ub !== null ? v.ub : 1;
      for (const p of pts) if (p[j] !== null) m = Math.max(m, p[j]);
      return Math.max(m, 1e-9);
    });
    const out = [`<svg viewBox="0 0 ${Wb} ${H}" preserveAspectRatio="xMidYMin meet" role="img" aria-label="${esc(t("barsTitle"))}">`];
    V.forEach((v, j) => {
      const y = 10 + j * rowH, x = f.x ? f.x[j] : null;
      const w = x === null ? 0 : Math.max(0, Math.min(1, x / hi[j])) * (Wb - labelW - 70);
      const frac = x !== null && v.type !== "C" && Math.abs(x - Math.round(x)) > 1e-6;
      out.push(`<text x="${labelW - 8}" y="${y + 16}" font-size="12" text-anchor="end">${esc(v.name)}</text>`);
      out.push(`<rect x="${labelW}" y="${y + 3}" width="${Wb - labelW - 70}" height="${rowH - 8}" rx="4" fill="var(--soft)" stroke="var(--line)"/>`);
      out.push(`<rect x="${labelW}" y="${y + 3}" width="${w.toFixed(1)}" height="${rowH - 8}" rx="4" fill="${frac ? "var(--frac)" : "var(--accent)"}"/>`);
      if (f.inc >= 0) {
        const ix = labelW + Math.max(0, Math.min(1, incs[f.inc].x[j] / hi[j])) * (Wb - labelW - 70);
        out.push(`<line x1="${ix}" y1="${y + 1}" x2="${ix}" y2="${y + rowH - 3}" stroke="var(--inc)" stroke-width="3"/>`);
      }
      out.push(`<text x="${Wb - 62}" y="${y + 16}" font-size="12" font-family="ui-monospace, monospace">${x === null ? "–" : fmt(x)}</text>`);
    });
    out.push(`</svg>`);
    $("plot").innerHTML = out.join("");
    $("plot-legend").innerHTML = legend([["var(--accent)", lang === "en" ? "value" : "取值"],
      ["var(--frac)", t("legFrac")], ["var(--inc)", t("legInc")]]);
  }

  // ------------------------------------------------------------------ tree

  function layoutTree() {
    if (!nodes.length) return null;
    const kids = new Map(nodes.map((n) => [n.id, []]));
    let root = null;
    for (const n of nodes) {
      if (n.parent && kids.has(n.parent)) kids.get(n.parent).push(n.id);
      else if (root === null) root = n.id;
    }
    for (const list of kids.values()) list.sort((a, b) => (nodes[a - 1].branch.op === "<=" ? 0 : 1) - (nodes[b - 1].branch.op === "<=" ? 0 : 1));
    const pos = new Map();
    let leaf = 0, maxDepth = 0;
    (function place(id, depth) {
      maxDepth = Math.max(maxDepth, depth);
      const ks = kids.get(id);
      if (!ks.length) { pos.set(id, { x: leaf++, y: depth }); return; }
      ks.forEach((k) => place(k, depth + 1));
      pos.set(id, { x: (pos.get(ks[0]).x + pos.get(ks[ks.length - 1]).x) / 2, y: depth });
    })(root, 0);
    return { pos, leaves: Math.max(leaf, 1), depth: maxDepth };
  }

  const COLORS = {
    branched: ["var(--node)", "var(--accent)"], incumbent: ["var(--inc)", "var(--inc)"], heuristic: ["var(--inc)", "var(--inc)"],
    pruned: ["var(--soft)", "var(--pruned)"], infeasible: ["var(--soft)", "var(--infeasible)"], null: ["var(--bg)", "var(--accent)"],
  };

  function renderTree(f) {
    const box = $("tree");
    if (!layout) {
      box.innerHTML = `<div class="empty">${esc(data.model.vars.some((v) => v.type !== "C") && !opts().relax ? t("noTreeYet") : t("noTreeLp"))}</div>`;
      $("tree-legend").innerHTML = "";
      return;
    }
    const dx = 54, dy = 70, pad = 34;
    const Wt = Math.max(layout.leaves * dx + pad * 2, 240), Ht = layout.depth * dy + pad * 2 + 20;
    const X = (p) => pad + p.x * dx + dx / 2 + (Wt - pad * 2 - layout.leaves * dx) / 2, Y = (p) => pad + p.y * dy;
    // drawn at its natural size: big trees shrink to fit (down to 55%, then scroll), small ones are not blown up
    const k = Math.max(0.8, Math.min(1, (box.clientWidth - 4) / Wt, (box.clientHeight - 4) / Ht));
    const out = [`<svg viewBox="0 0 ${Wt} ${Ht}" width="${Math.round(Wt * k)}" height="${Math.round(Ht * k)}" role="img" aria-label="${esc(t("treeTitle"))}">`];
    const seen = nodes.filter((n) => n.startFrame <= cur);
    if (!seen.length) {
      box.innerHTML = `<div class="empty">${esc(t("noTreeYet"))}</div>`;
      $("tree-legend").innerHTML = "";
      return;
    }
    for (const n of seen) if (n.parent) {
      const a = layout.pos.get(n.parent), b = layout.pos.get(n.id);
      out.push(`<line x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}" stroke="var(--line)" stroke-width="2"/>`);
      const v = data.model.vars[n.branch.var].name;
      out.push(`<text x="${(X(a) + X(b)) / 2 + (b.x < a.x ? -4 : 4)}" y="${(Y(a) + Y(b)) / 2}" font-size="11" text-anchor="${b.x < a.x ? "end" : "start"}" fill="var(--branch)" paint-order="stroke" stroke="var(--bg)" stroke-width="3">${esc(v)} ${n.branch.op === "<=" ? "≤" : "≥"} ${fmt(n.branch.value)}</text>`);
    }
    for (const n of seen) {
      const p = layout.pos.get(n.id), status = n.statusFrame <= cur ? n.shownStatus : null;
      const [fill, stroke] = COLORS[status] || COLORS.null;
      const active = n.id === f.node && f.kind !== "done";
      out.push(`<g class="node" data-node="${n.id}" tabindex="0" role="button" aria-label="Node ${n.id}">`);
      out.push(`<title>${esc(`#${n.id}${n.objective !== null && n.lpFrame <= cur ? ` · ${fmt(n.objective)}` : ""}`)}</title>`);
      if (active) out.push(`<circle cx="${X(p)}" cy="${Y(p)}" r="19" fill="none" stroke="var(--branch)" stroke-width="2.5" stroke-dasharray="4 3"/>`);
      out.push(`<circle cx="${X(p)}" cy="${Y(p)}" r="14" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      const mark = status === "infeasible" ? "✕" : status === "pruned" ? "✂" : status === "incumbent" || status === "heuristic" ? "★" : n.id;
      out.push(`<text x="${X(p)}" y="${Y(p) + 4}" font-size="${typeof mark === "number" ? 11 : 13}" font-weight="700" text-anchor="middle" fill="${status === "incumbent" || status === "heuristic" ? "#fff" : stroke}">${mark}</text>`);
      if (n.objective !== null && n.lpFrame <= cur) out.push(`<text x="${X(p)}" y="${Y(p) + 30}" font-size="10.5" text-anchor="middle" fill="var(--muted)">${fmt(n.objective)}</text>`);
      out.push(`</g>`);
    }
    out.push(`</svg>`);
    box.innerHTML = out.join("");
    const act = f.node ? layout.pos.get(f.node) : null;
    if (act && box.scrollWidth > box.clientWidth) {   // keep the node being solved in sight
      const ax = X(act) * k, ay = Y(act) * k;
      if (ax < box.scrollLeft + 30 || ax > box.scrollLeft + box.clientWidth - 30) box.scrollLeft = ax - box.clientWidth / 2;
      if (ay < box.scrollTop + 30 || ay > box.scrollTop + box.clientHeight - 30) box.scrollTop = ay - box.clientHeight / 2;
    }
    $("tree-legend").innerHTML = legend([["var(--bg)", t("legActive"), "border:2px dashed var(--branch)"], ["var(--node)", t("legBranched"), "border:2px solid var(--accent)"],
      ["var(--inc)", t("legIncumbent")], ["var(--soft)", t("legPruned"), "border:2px solid var(--pruned)"], ["var(--soft)", t("legInfeasible"), "border:2px solid var(--infeasible)"]]);
  }

  // ------------------------------------------------------------------ trace list, narration, controls

  function buildLog() {
    const ol = $("log");
    ol.innerHTML = "";
    const frag = document.createDocumentFragment();
    frames.forEach((f, i) => {
      if (!f.text) return;
      const li = document.createElement("li");
      li.textContent = translate(f.text);
      li.dataset.frame = i;
      li.className = "future" + (f.kind === "node" ? " node-line" : "");
      frag.appendChild(li);
    });
    ol.appendChild(frag);
    shownLog = -1;
  }

  function renderLog() {
    const ol = $("log"), items = ol.children;
    // frames 1..n-2 are trace lines; list item k is frame k + 1
    const k = Math.min(cur - 1, items.length - 1);
    const prev = shownLog;
    if (prev >= 0 && items[prev]) items[prev].classList.remove("cur");
    if (k > prev) for (let i = Math.max(prev, 0); i <= k; i++) { items[i].classList.add("past"); items[i].classList.remove("future"); }
    else for (let i = Math.max(k + 1, 0); i <= prev && i < items.length; i++) { items[i].classList.remove("past"); items[i].classList.add("future"); }
    shownLog = k;
    if (k >= 0 && items[k] && cur < frames.length - 1) {
      const li = items[k];
      li.classList.add("cur");
      const top = li.offsetTop - ol.offsetTop, h = ol.clientHeight;
      if (top < ol.scrollTop || top > ol.scrollTop + h - li.offsetHeight) ol.scrollTop = top - h / 3;
    }
  }

  function renderNarration(f) {
    const why = WHY[lang];
    let now, tag, text;
    if (f.kind === "start") {
      tag = t("start");
      now = lang === "en" ? `${data.model.vars.length} variables, ${data.model.constraints.length} constraints` : `${data.model.vars.length} 个变量，${data.model.constraints.length} 条约束`;
      text = geo ? t("startWhy2") : t("startWhyN");
    } else if (f.kind === "done") {
      const r = data.result;
      tag = t("done");
      now = `${t("finished")(T[lang].statusNames[r.status] || r.status, r.objective === null ? null : fmt(r.objective))} · ${t("nodesWord")(r.nodes)} · ${t("itersWord")(r.iterations)}`;
      text = r.status === "Optimal" ? why.done[1] : r.status === "Infeasible" && r.nodes ? why.doneInf[1] : "";
    } else {
      [tag, text] = why[f.kind] || why.other;
      now = translate(f.text).trim();
    }
    $("now").innerHTML = (tag ? `<span class="tag">${esc(tag)}</span>` : "") + esc(now);
    $("why").textContent = text;
  }

  function renderControls() {
    const n = frames.length - 1;
    $("scrub").max = n; $("scrub").value = cur;
    $("counter").textContent = `${cur} / ${n}`;
    $("first").disabled = $("prev").disabled = cur <= 0;
    $("next").disabled = $("last").disabled = $("next-node").disabled = cur >= n;
    $("play").textContent = timer ? "⏸" : "▶";
    $("play").setAttribute("aria-label", timer ? "Pause" : "Play");
  }

  function render() {
    if (!data) return;
    const f = frames[cur];
    renderNarration(f);
    renderPlot(f);
    renderTree(f);
    renderLog();
    renderControls();
  }

  function go(i) {
    cur = Math.max(0, Math.min(frames.length - 1, i));
    render();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function play() {
    if (timer) { stop(); renderControls(); return; }
    if (cur >= frames.length - 1) cur = 0;
    timer = setInterval(() => {
      if (cur >= frames.length - 1) { stop(); renderControls(); return; }
      go(cur + 1);
    }, Number($("speed").value));
    renderControls();
  }
  function nextNode() {
    stop();
    for (let i = cur + 1; i < frames.length; i++) if (frames[i].kind === "node" || frames[i].kind === "done") return go(i);
  }

  // ------------------------------------------------------------------ result summary

  function renderSummary() {
    const r = data.result, V = data.model.vars, box = $("summary");
    const rows = [[t("status"), T[lang].statusNames[r.status] || r.status]];
    if (r.objective !== null) rows.push([t("objective"), fmt(r.objective)]);
    if (r.has_solution) {
      // with many variables, list only the non-zero ones
      const show = V.map((v, j) => [v.name, r.x[j]]).filter(([, x]) => V.length <= 4 || Math.abs(x) > 1e-9);
      rows.push([t("solution"), show.slice(0, 12).map(([n, x]) => `${n} = ${fmt(x)}`).join(", ") + (show.length > 12 ? ", …" : "")
        + (show.length < V.length ? (lang === "en" ? " (others 0)" : "（其余为 0）") : "")]);
    }
    rows.push([t("nodes"), r.nodes], [t("iterations"), r.iterations]);
    if (r.cuts) rows.push([t("cutsKept"), r.cuts]);
    if (r.duals.length) rows.push([t("duals"), data.model.constraints.map((c, i) => `${c.name}: ${fmt(r.duals[i])}`).join(", ")]);
    box.innerHTML = `<h2>${esc(t("result"))}</h2><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
    box.hidden = false;
  }

  // ------------------------------------------------------------------ solving

  let worker = null, ready = false, reqId = 0, watchdog = null;
  const status = (msg, err) => { const s = $("status"); s.textContent = msg || ""; s.classList.toggle("err", !!err); };

  function startWorker() {
    ready = false;
    worker = new Worker("worker.mjs", { type: "module" });
    worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "ready") {
        ready = true; status("");
        setSolveButton();
        solve();
      } else if (m.type === "result" && m.id === reqId) {
        clearTimeout(watchdog);
        setSolveButton();
        const d = JSON.parse(m.json);
        if (d.error) { status(t("parseFail") + d.error, true); return; }
        stop();
        build(d);
        status(d.truncated ? t("truncated") : "");
        buildLog();
        renderSummary();
        render();
        document.body.dataset.solved = String(m.id);   // lets the browser test know a solve has finished
      } else if (m.type === "error") {
        clearTimeout(watchdog);
        setSolveButton();
        status((ready ? t("solveFail") : t("loadFail")) + m.message, true);
      }
    };
    worker.onerror = (e) => { status(t("loadFail") + (e.message || "worker error"), true); };
    worker.postMessage({ type: "boot" });
  }

  function setSolveButton(busy) {
    const b = $("solve");
    b.disabled = !ready || !!busy;
    b.textContent = !ready ? t("loading") : busy ? t("solving") : t("solve");
  }

  const opts = () => ({ presolve: $("opt-presolve").checked, cuts: $("opt-cuts").checked, relax: $("opt-relax").checked, branching: $("opt-branching").value });

  let presetsReady = false;
  function solve() {
    if (!ready || !presetsReady) return;
    reqId++;
    setSolveButton(true);
    worker.postMessage({ type: "solve", id: reqId, lp: $("lp").value, opts: opts() });
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {   // a runaway model: start a fresh Python
      worker.terminate();
      status(t("timeout"), true);
      startWorker();
    }, 30000);
  }

  // ------------------------------------------------------------------ language, presets, wiring

  function applyLang() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = `${t("title")} · minicplex`;
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const v = T[lang][el.dataset.i18n];
      if (typeof v === "string") el.textContent = v;
    }
    $("lang").textContent = lang === "en" ? "中文" : "English";
    $("lang").setAttribute("aria-label", lang === "en" ? "切换到中文" : "Switch to English");
    const sel = $("preset"), keep = sel.value;
    sel.innerHTML = PRESETS.map((p) => `<option value="${p.id}">${esc(p.name[lang])}</option>`).join("") +
      `<option value="custom">${lang === "en" ? "My own model" : "我自己的模型"}</option>`;
    sel.value = keep || (PRESETS.length ? PRESETS[0].id : "custom");
    showBlurb();
    setSolveButton();
    if (data) { buildLog(); renderSummary(); render(); }
  }

  function showBlurb() {
    const p = PRESETS.find((q) => q.id === $("preset").value);
    if (!PRESETS.length) { $("blurb").textContent = ""; return; }
    $("blurb").textContent = p ?p.blurb[lang] : (lang === "en" ? "Edit the model below and press Solve." : "在下面编辑模型，然后按“求解”。");
  }

  function loadPreset(id) {
    const p = PRESETS.find((q) => q.id === id) || PRESETS[0];
    $("preset").value = p.id;
    $("lp").value = p.lp;
    const o = p.options;
    $("opt-presolve").checked = o.presolve; $("opt-cuts").checked = o.cuts; $("opt-relax").checked = o.relax; $("opt-branching").value = o.branching;
    showBlurb();
    try { const u = new URL(location.href); u.searchParams.set("model", p.id); history.replaceState(null, "", u); } catch (e) { /* file:// */ }
  }

  $("lang").onclick = () => {
    lang = lang === "en" ? "zh" : "en";
    try { localStorage.setItem("minicplex-viz-lang", lang); } catch (e) { /* ignore */ }
    try { const u = new URL(location.href); u.searchParams.set("lang", lang); history.replaceState(null, "", u); } catch (e) { /* ignore */ }
    applyLang();
  };
  $("preset").onchange = () => { if ($("preset").value !== "custom") { loadPreset($("preset").value); solve(); } else showBlurb(); };
  $("lp").addEventListener("input", () => { $("preset").value = "custom"; showBlurb(); });
  $("lp").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); solve(); } });
  for (const id of ["opt-presolve", "opt-cuts", "opt-relax", "opt-branching"]) $(id).onchange = solve;
  $("solve").onclick = solve;
  $("first").onclick = () => { stop(); go(0); };
  $("prev").onclick = () => { stop(); go(cur - 1); };
  $("next").onclick = () => { stop(); go(cur + 1); };
  $("last").onclick = () => { stop(); go(frames.length - 1); };
  $("play").onclick = play;
  $("next-node").onclick = nextNode;
  $("scrub").oninput = () => { stop(); go(Number($("scrub").value)); };
  $("speed").onchange = () => { if (timer) { stop(); play(); } };
  $("log").onclick = (e) => { const li = e.target.closest("li"); if (li) { stop(); go(Number(li.dataset.frame)); } };
  const jumpToNode = (e) => { const g = e.target.closest(".node"); if (g) { stop(); go(nodes[g.dataset.node - 1].startFrame); } };
  $("tree").onclick = jumpToNode;
  $("tree").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jumpToNode(e); } };
  document.addEventListener("keydown", (e) => {
    if (!data || e.target.closest("textarea, input, select") || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = { ArrowRight: () => go(cur + 1), ArrowLeft: () => go(cur - 1), Home: () => go(0), End: () => go(frames.length - 1), " ": play, n: nextNode }[e.key];
    if (!k) return;
    e.preventDefault();
    if (e.key !== " ") stop();
    k();
  });

  applyLang();
  status(t("loadingStatus"));
  startWorker();
  fetch("presets.json").then((r) => r.json()).then((list) => {
    PRESETS = list;
    let first = PRESETS[0].id;
    try { const q = new URLSearchParams(location.search).get("model"); if (PRESETS.some((p) => p.id === q)) first = q; } catch (e) { /* ignore */ }
    applyLang();
    loadPreset(first);
    presetsReady = true;
    solve();
  });
})();
