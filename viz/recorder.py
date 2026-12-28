"""Record what the Python solver does, step by step, for the browser visualizer.

The solver itself is not changed. While ``record()`` runs, three names inside the
``minicplex`` package are temporarily swapped for subclasses that also write
down what happened:

* ``lp_engine.LPEngine``: where each LP solve starts, every simplex iteration
  (the point after the step), every finished LP solve, and every Gomory cut;
* ``solver._Node``: which search node created a queued node (so the tree can be drawn);
* ``solver._Run``: new incumbents.

The ``--trace`` text is captured too: it explains each step in words, and its
``[节点 k]`` lines mark where a new search node starts. Nothing here changes the
computation, so the nodes and simplex iterations are exactly those of a plain
``solve()`` (``viz/test_recorder.py`` checks this).

    from recorder import record
    data = record(open("examples/bakery.lp").read())
    print(data["result"]["objective"], len(data["nodes"]), len(data["events"]))

Run ``python3 viz/recorder.py examples/bakery.lp`` to print the recording as JSON.
"""
from __future__ import annotations

import contextlib
import io
import json
import math
import sys
from typing import Any, Dict, List, Optional

from minicplex import lp_engine as lpe
from minicplex import solver as slv
from minicplex.lp_reader import read_string
from minicplex.model import Model, ObjSense, Sense, VarType
from minicplex.solver import Branching, Params

MAX_EVENTS = 20000      # stop recording details after this many events (the solve still finishes)
NODE_LIMIT = 2000       # the visualizer is for small models

LP_STATUS = ["optimal", "infeasible", "unbounded", "iteration_limit", "cutoff"]


def _num(v: float) -> Optional[float]:
    """JSON has no infinity or NaN: send null instead."""
    return v if math.isfinite(v) else None


def _constraint_json(c) -> List[Dict[str, Any]]:
    coefs = {str(k): a for k, a in c.coefs.items()}
    if c.sense == Sense.RANGE:  # draw a range as its two sides
        return [{"name": c.name, "coefs": coefs, "sense": ">=", "rhs": c.rhs},
                {"name": c.name, "coefs": coefs, "sense": "<=", "rhs": c.rhs_hi}]
    return [{"name": c.name, "coefs": coefs,
             "sense": {Sense.LE: "<=", Sense.GE: ">=", Sense.EQ: "="}[c.sense], "rhs": c.rhs}]


def _model_json(M: Model) -> Dict[str, Any]:
    return {
        "sense": "max" if M.obj_sense == ObjSense.MAXIMIZE else "min",
        "objective": {"terms": {str(k): v for k, v in sorted(M.objective.terms.items())},
                      "constant": M.objective.constant},
        "vars": [{"name": v.name, "lb": _num(v.lb), "ub": _num(v.ub),
                  "type": {VarType.CONTINUOUS: "C", VarType.INTEGER: "I", VarType.BINARY: "B"}[v.type]}
                 for v in M.vars],
        "constraints": [row for c in M.constraints for row in _constraint_json(c)],
    }


class _Recorder:
    def __init__(self, n: int) -> None:
        self.n = n
        self.events: List[Dict[str, Any]] = []
        self.nodes: List[Dict[str, Any]] = []
        self.run: Optional["slv._Run"] = None
        self.current: Optional[int] = None   # id of the node being processed
        self.engine: Optional["lpe.LPEngine"] = None  # the engine that is printing its trace
        self.truncated = False

    def add(self, ev: Dict[str, Any]) -> None:
        if len(self.events) >= MAX_EVENTS:
            self.truncated = True
            return
        self.events.append(ev)

    # ---- trace text ----

    def on_line(self, line: str) -> None:
        if not line.strip():
            return
        self.add({"t": "log", "text": line})
        s = line.strip()
        if s.startswith("[节点 "):
            self.start_node()
        elif s.startswith("[LP] 当前基") and self.engine is not None:
            # where this LP solve starts (the trace line is printed after the start point is set up)
            self.add({"t": "start", "x": [_num(v) for v in self.engine.x[:self.n]],
                      "obj": _num(self.engine._real_objective())})
        elif self.current is not None:
            node = self.nodes[self.current - 1]
            outcome = _outcome(s)
            if outcome and (node["status"] in (None, "heuristic") or outcome != "heuristic"):
                node["status"] = outcome

    def start_node(self) -> None:
        run = self.run
        assert run is not None and run.cur is not None
        cur = run.cur
        nid = len(self.nodes) + 1
        parent = getattr(cur, "_viz_last", None)
        if parent is None:
            parent = getattr(cur, "_viz_creator", None)
        cur._viz_last = nid
        branch = None
        if cur.branch_var >= 0:
            j = cur.branch_var
            branch = {"var": j, "op": ">=" if cur.dir == 1 else "<=",
                      "value": cur.lb[j] if cur.dir == 1 else cur.ub[j]}
        node = {"id": nid, "parent": parent, "depth": cur.depth, "branch": branch,
                "lb": [_num(v) for v in cur.lb], "ub": [_num(v) for v in cur.ub],
                "status": None, "x": None, "objective": None}
        self.nodes.append(node)
        self.current = nid
        self.add({"t": "node", "id": nid})

    # ---- hooks ----

    def on_step(self, eng: "lpe.LPEngine") -> None:
        if eng.trace:
            self.add({"t": "step", "x": [_num(v) for v in eng.x[:self.n]], "obj": _num(eng._real_objective())})

    def on_lp(self, eng: "lpe.LPEngine", status: int) -> None:
        if not eng.trace:
            return  # strong-branching trial solves run with the trace off
        x = [_num(v) for v in eng.col_values()[:self.n]]
        obj = _num(eng._real_objective()) if status in (lpe.OPTIMAL, lpe.CUTOFF) else None
        self.add({"t": "lp", "status": LP_STATUS[status], "x": x, "obj": obj})
        if self.current is not None:
            node = self.nodes[self.current - 1]
            node["x"], node["objective"], node["lp"] = x, obj, LP_STATUS[status]

    def on_cuts(self, cuts: List[Any]) -> None:
        for c in cuts:
            self.add({"t": "cut", "coefs": {str(k): a for k, a in c.coefs.items()}, "rhs": c.rhs})

    def on_incumbent(self, run: "slv._Run") -> None:
        assert run.inc_x is not None
        self.add({"t": "incumbent", "x": list(run.inc_x), "obj": run.sgn * run.inc})


def _outcome(s: str) -> Optional[str]:
    """What happened to the current node, read from its trace line."""
    if s.startswith("剪枝：这种情况不可行"):
        return "infeasible"
    if s.startswith("剪枝："):
        return "pruned"
    if s.startswith("LP 解全是整数，成为新的最优整数解"):
        return "incumbent"
    if s.startswith("LP 解全是整数"):
        return "integer"
    if s.startswith("分支："):
        return "branched"
    if s.startswith("取整启发式"):
        return "heuristic"   # a rounded incumbent found here; the node still branches or stops
    return None


class _LineWriter(io.TextIOBase):
    def __init__(self, rec: _Recorder) -> None:
        self.rec = rec
        self.buf = ""

    def write(self, s: str) -> int:
        self.buf += s
        while "\n" in self.buf:
            line, self.buf = self.buf.split("\n", 1)
            self.rec.on_line(line)
        return len(s)

    def flush(self) -> None:
        if self.buf:
            self.rec.on_line(self.buf)
            self.buf = ""


@contextlib.contextmanager
def _hooks(rec: _Recorder):
    base_engine, base_node, base_run = lpe.LPEngine, slv._Node, slv._Run

    class Engine(base_engine):  # type: ignore[misc, valid-type]
        @property
        def iters(self) -> int:
            return self._viz_iters

        @iters.setter
        def iters(self, v: int) -> None:
            old = getattr(self, "_viz_iters", None)
            self._viz_iters = v
            if old is not None and v == old + 1:
                rec.on_step(self)

        def solve(self, max_iters: int, cutoff: float = math.inf) -> int:
            st = super().solve(max_iters, cutoff)
            rec.on_lp(self, st)
            return st

        def _make_dual_feasible(self) -> bool:
            ok = super()._make_dual_feasible()
            if self.trace:
                rec.engine = self
            return ok

        def gomory_cuts(self, is_int_col, max_cuts):
            cuts = super().gomory_cuts(is_int_col, max_cuts)
            if self.trace:
                rec.on_cuts(cuts)
            return cuts

    class Node(base_node):  # type: ignore[misc, valid-type]
        def __init__(self, *a: Any) -> None:
            super().__init__(*a)
            self._viz_creator = rec.current

    class Run(base_run):  # type: ignore[misc, valid-type]
        def __init__(self, *a: Any) -> None:
            super().__init__(*a)
            rec.run = self

        def try_incumbent(self, x_in):
            res = super().try_incumbent(x_in)
            if res == 1:
                rec.on_incumbent(self)
            return res

    lpe.LPEngine, slv._Node, slv._Run = Engine, Node, Run
    try:
        yield
    finally:
        lpe.LPEngine, slv._Node, slv._Run = base_engine, base_node, base_run


def record(lp_text: str, presolve: bool = True, cuts: bool = True, branching: str = "pc",
           relax: bool = False) -> Dict[str, Any]:
    """Solve the model in CPLEX LP format and return everything the visualizer needs."""
    M = read_string(lp_text)
    P = Params(presolve=presolve, cut_rounds=2 if cuts else 0, relax_integrality=relax,
               branching=Branching(branching), trace=True, verbose=False, node_limit=NODE_LIMIT)
    rec = _Recorder(M.num_vars)
    out = _LineWriter(rec)
    with _hooks(rec), contextlib.redirect_stdout(out):
        R = slv.solve(M, P)
    out.flush()
    return {
        "model": _model_json(M),
        "events": rec.events,
        "nodes": rec.nodes,
        "truncated": rec.truncated,
        "result": {
            "status": str(R.status), "has_solution": R.has_solution,
            "objective": _num(R.objective) if R.has_solution else None,
            "best_bound": _num(R.best_bound) if R.has_solution else None,
            "x": [_num(v) for v in R.x], "duals": [_num(v) for v in R.duals],
            "nodes": R.nodes, "iterations": R.lp_iterations, "cuts": R.cuts,
        },
    }


def record_json(lp_text: str, presolve: bool = True, cuts: bool = True, branching: str = "pc",
                relax: bool = False) -> str:
    return json.dumps(record(lp_text, presolve, cuts, branching, relax), ensure_ascii=False)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python3 viz/recorder.py MODEL.lp   (run with python/ on PYTHONPATH)")
    with open(sys.argv[1], encoding="utf-8") as f:
        print(json.dumps(record(f.read()), ensure_ascii=False, indent=1))
