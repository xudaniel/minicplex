"""Tests for viz/recorder.py (standard library only).

    PYTHONPATH=python python3 -m unittest discover -s viz -p "test_*.py" -v

The key promise: recording does not change the computation. Every model here is solved twice, once with
``solve()`` and once with ``record()``, and the status, objective, nodes and simplex iterations must match.
"""
import glob
import json
import os
import random
import re
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "python"))

import recorder  # noqa: E402
from minicplex import Branching, LpParseError, Params, read_string, solve  # noqa: E402
from minicplex import lp_engine as lpe  # noqa: E402
from minicplex import solver as slv  # noqa: E402

# every kind of trace line the solver prints; app.js has an English translation for each
KNOWN = [r"\[节点 \d+\] 深度 \d+", r"\[LP\] 当前基", r"\[LP\] 结果：", r"第 \d+ 步（原始单纯形", r"第 \d+ 步（对偶单纯形）",
         r"强分支试算 ", r"分支：", r"剪枝：", r"LP 解全是整数", r"取整启发式：", r"（下潜结束", r"\[割平面\] ", r"Presolve: "]



def read(path: str) -> str:
    with open(path, encoding="utf-8") as f:
        return f.read()


PRESETS = json.loads(read(os.path.join(HERE, "presets.json")))
SETTINGS = [dict(), dict(presolve=False, cuts=False), dict(cuts=False, branching="frac")]
# small enough to keep the test quick (the big benchmark LPs take seconds in pure Python)
FAST_MODELS = sorted(glob.glob(os.path.join(REPO, "examples", "*.lp"))) + [
    os.path.join(REPO, "bench", "models", n) for n in ("facility.lp", "knapsack.lp", "mixed.lp", "mixed_s11_0000.lp",
                                                        "mixed_s11_0001.lp", "mixed_s11_0002.lp", "production.lp")]


def random_mip(rng: random.Random) -> str:
    n, m = rng.randint(2, 5), rng.randint(1, 4)
    names = [f"x{j}" for j in range(n)]
    obj = " + ".join(f"{rng.randint(1, 9)} {v}" for v in names)
    rows = "".join(f" c{i}: " + " + ".join(f"{rng.randint(1, 9)} {v}" for v in names) + f" <= {rng.randint(10, 60)}\n"
                   for i in range(m))
    return f"Maximize\n obj: {obj}\nSubject To\n{rows}General\n {' '.join(names)}\nEnd\n"


def plain(lp: str, presolve=True, cuts=True, branching="pc", relax=False):
    return solve(read_string(lp), Params(presolve=presolve, cut_rounds=2 if cuts else 0, branching=Branching(branching),
                                         relax_integrality=relax, node_limit=recorder.NODE_LIMIT))


class RecorderTest(unittest.TestCase):
    def check(self, lp: str, **opts) -> dict:
        d = recorder.record(lp, **opts)
        R = plain(lp, **opts)
        r = d["result"]
        self.assertEqual(r["status"], str(R.status))
        self.assertEqual(r["nodes"], R.nodes)
        self.assertEqual(r["iterations"], R.lp_iterations)
        if R.has_solution:
            self.assertAlmostEqual(r["objective"], R.objective, places=9)
        json.dumps(d, allow_nan=False)  # the browser parses this: no NaN or Infinity allowed
        if not d["truncated"]:
            self.check_tree(d)
        for ev in d["events"]:
            if ev["t"] == "log":
                self.assertTrue(any(re.match(k, ev["text"].strip()) for k in KNOWN), ev["text"])
        return d

    def check_tree(self, d: dict) -> None:
        nodes = d["nodes"]
        self.assertEqual(len(nodes), d["result"]["nodes"])
        for k, n in enumerate(nodes):
            self.assertEqual(n["id"], k + 1)
            if k == 0:
                self.assertIsNone(n["parent"])
                self.assertIsNone(n["branch"])
            else:
                self.assertIsNotNone(n["parent"])
                self.assertLess(n["parent"], n["id"])
                self.assertIn(n["branch"]["op"], ("<=", ">="))
            if d["result"]["status"] in ("Optimal", "Infeasible"):
                self.assertIsNotNone(n["status"], f"node {n['id']} has no outcome")
        # node events appear once each, in order
        self.assertEqual([e["id"] for e in d["events"] if e["t"] == "node"], list(range(1, len(nodes) + 1)))

    def test_presets_match_expected_results(self):
        for p in PRESETS:
            with self.subTest(p["id"]):
                d = self.check(p["lp"], **p["options"])
                r, e = d["result"], p["expect"]
                self.assertEqual(r["status"], e["status"])
                self.assertEqual(r["nodes"], e["nodes"])
                self.assertEqual(r["iterations"], e["iterations"])
                if "objective" in e:
                    self.assertAlmostEqual(r["objective"], e["objective"], places=9)

    def test_example_models_under_several_settings(self):
        for path in FAST_MODELS:
            lp = read(path)
            for s in SETTINGS:
                with self.subTest(os.path.basename(path), **s):
                    self.check(lp, **s)

    def test_random_models(self):
        rng = random.Random(2026)
        for k in range(60):
            lp = random_mip(rng)
            with self.subTest(k):
                self.check(lp, **SETTINGS[k % len(SETTINGS)])

    def test_lp_relaxation_has_no_tree(self):
        d = self.check(PRESETS[1]["lp"], relax=True)
        self.assertEqual(d["nodes"], [])
        self.assertTrue(any(e["t"] == "step" for e in d["events"]))

    def test_steps_record_points_and_cuts(self):
        bakery = next(p for p in PRESETS if p["id"] == "bakery-bb")
        d = recorder.record(bakery["lp"], **bakery["options"])
        steps = [e["x"] for e in d["events"] if e["t"] == "step"]
        self.assertEqual([round(v, 9) for v in steps[0]], [4.0, 0.0])    # first pivot: cake up to the flour limit
        self.assertEqual([round(v, 9) for v in steps[1]], [3.0, 1.5])    # second: the LP optimum
        incs = [e for e in d["events"] if e["t"] == "incumbent"]
        self.assertEqual([i["obj"] for i in incs], [18.0, 19.0, 20.0])
        cut = recorder.record(next(p for p in PRESETS if p["id"] == "bakery")["lp"])
        self.assertTrue(any(e["t"] == "cut" for e in cut["events"]))

    def test_hooks_are_removed_afterwards(self):
        base = (lpe.LPEngine, slv._Node, slv._Run)
        recorder.record(PRESETS[0]["lp"])
        self.assertEqual((lpe.LPEngine, slv._Node, slv._Run), base)
        with self.assertRaises(LpParseError):
            recorder.record("Maximize\n obj: x +\nEnd\n")
        self.assertEqual((lpe.LPEngine, slv._Node, slv._Run), base)

    def test_event_limit(self):
        old = recorder.MAX_EVENTS
        recorder.MAX_EVENTS = 30
        try:
            d = recorder.record(next(p for p in PRESETS if p["id"] == "backpack")["lp"])
        finally:
            recorder.MAX_EVENTS = old
        self.assertTrue(d["truncated"])
        self.assertEqual(len(d["events"]), 30)
        self.assertEqual(d["result"]["objective"], 62.0)   # the solve itself still finishes


if __name__ == "__main__":
    unittest.main()
