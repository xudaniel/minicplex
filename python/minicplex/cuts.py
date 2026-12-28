"""覆盖割：0-1 背包行上的最小 / 提升覆盖割。

逐行对应 C++ 的 detail::coverCuts（src/simplex.cpp）。
一行先改写成 sum a_j y_j <= b（a_j > 0，y_j 为 0-1）：
  * <= 行原样使用，>= 行乘 -1；
  * 负系数用补变量 y = 1 - x；
  * 已被全局界固定的变量并进右端项。
分离：系数和容量都是整数时，用 0-1 DP 找 sum (1 - y_j) 最小的覆盖；
否则按 y 从大到小贪心。然后做成最小覆盖，再顺序提升覆盖外的系数。
"""
from __future__ import annotations

import math
from typing import List, Sequence

from .model import INF, Constraint, Model, Sense

_isfinite = math.isfinite


def _is_int_coef(v: float) -> bool:
    return _isfinite(v) and abs(v - round(v)) <= 1e-9 * (1.0 + abs(v))


def _as_long(v: float) -> int:
    # C++ llround: halfway cases away from zero. Weights here are non-negative.
    return int(math.floor(v + 0.5)) if v >= 0 else int(math.ceil(v - 0.5))


def cover_cuts(M: Model, lb: Sequence[float], ub: Sequence[float], is_int: Sequence[bool],
               x: Sequence[float], max_cuts: int) -> List[Constraint]:
    n = M.num_vars
    cands = []  # (pi, rhs, eff)

    for con in M.constraints:
        # RANGE 是双边约束，不是单独的一条背包行
        if con.sense == Sense.EQ or con.sense == Sense.RANGE or not con.coefs:
            continue
        s = 1.0 if con.sense == Sense.LE else -1.0
        cap = s * con.rhs
        items = []  # (j, w, comp, y)
        ok = True
        for j, raw in sorted(con.coefs.items()):
            c = s * raw
            if abs(c) < 1e-12:
                continue
            if j < 0 or j >= n or not is_int[j]:
                ok = False
                break
            lj, uj = lb[j], ub[j]
            if not _isfinite(lj) or not _isfinite(uj) or lj < -1e-9 or uj > 1.0 + 1e-9:
                ok = False
                break
            lo = 1 if lj > 0.5 else 0
            hi = 0 if uj < 0.5 else 1
            if lo == 1 and hi == 1:
                cap -= c
                continue
            if lo == 0 and hi == 0:
                continue
            if lo != 0 or hi != 1:
                ok = False
                break
            if c > 0:
                items.append([j, c, 0, x[j]])
            else:
                items.append([j, -c, 1, 1.0 - x[j]])
                cap -= c
        if not ok or len(items) < 2 or not _isfinite(cap):
            continue

        cap_tol = 1e-9 * (1.0 + abs(cap))
        integral = _is_int_coef(cap) and cap >= -cap_tol
        iw = [0] * len(items)
        for t, it in enumerate(items):
            if not integral:
                break
            if not _is_int_coef(it[1]) or it[1] < 0:
                integral = False
            else:
                iw[t] = _as_long(it[1])
        cap_i = _as_long(cap) if integral else 0
        if integral and (cap_i < 0 or cap_i > 100000):
            integral = False

        cover: List[int] = []
        wsum = 0.0
        wmax = sum(iw) if integral else 0
        if integral and wmax > 200000:
            integral = False
        if integral:
            need = cap_i + 1
            k_inf = 1e100
            n_items = len(items)
            dp = [k_inf] * (wmax + 1)
            keep = [[0] * (wmax + 1) for _ in range(n_items)]
            dp[0] = 0.0
            for t in range(n_items):
                wt = iw[t]
                if wt <= 0:
                    continue
                cost = 1.0 - items[t][3]
                for w in range(wmax, wt - 1, -1):
                    if dp[w - wt] >= k_inf:
                        continue
                    nc = dp[w - wt] + cost
                    if nc < dp[w] - 1e-12:
                        dp[w] = nc
                        keep[t][w] = 1
            best_w = -1
            best_c = k_inf
            for w in range(need, wmax + 1):
                if dp[w] < best_c - 1e-12:
                    best_c = dp[w]
                    best_w = w
            if best_w >= 0:
                w = best_w
                for t in range(n_items - 1, -1, -1):
                    if w <= 0:
                        break
                    if not keep[t][w]:
                        continue
                    cover.append(t)
                    wsum += items[t][1]
                    w -= iw[t]
        if not cover or wsum <= cap + cap_tol:
            ord_ = list(range(len(items)))
            ord_.sort(key=lambda t: -items[t][3])  # stable
            cover = []
            wsum = 0.0
            for t in ord_:
                if items[t][3] <= 1e-9:
                    break
                cover.append(t)
                wsum += items[t][1]
                if wsum > cap + cap_tol:
                    break
        if not cover or wsum <= cap + cap_tol:
            continue

        by_small = list(cover)
        by_small.sort(key=lambda t: items[t][3])  # stable
        in_cover = [0] * len(items)
        for t in cover:
            in_cover[t] = 1
        cover_size = len(cover)
        for t in by_small:
            if cover_size <= 1:
                break
            if wsum - items[t][1] > cap + cap_tol:
                in_cover[t] = 0
                wsum -= items[t][1]
                cover_size -= 1
        cover = [t for t in range(len(items)) if in_cover[t]]
        C = len(cover)
        if C < 1:
            continue
        wsum = sum(items[t][1] for t in cover)
        if wsum <= cap + cap_tol:
            continue

        ysum = sum(items[t][3] for t in cover)
        if ysum <= (C - 1) + 1e-6 * (1.0 + C):
            continue

        alpha = [0.0] * len(items)
        for t in cover:
            alpha[t] = 1.0

        if integral:
            lifted = [[iw[t], 1] for t in cover]

            def max_score(remain: int) -> int:
                if remain < 0:
                    return -1
                dpv = [-1] * (remain + 1)
                dpv[0] = 0
                for wt, a in lifted:
                    if wt < 0 or a <= 0 or wt > remain:
                        continue
                    for c in range(remain, wt - 1, -1):
                        prev = dpv[c - wt]
                        if prev >= 0:
                            dpv[c] = max(dpv[c], prev + a)
                return max(dpv) if dpv else 0

            ord_ = [t for t in range(len(items)) if not in_cover[t]]
            ord_.sort(key=lambda t: -items[t][3])
            for t in ord_:
                z = max_score(cap_i - iw[t])
                ak = (C - 1) if z < 0 else ((C - 1) - z)
                if ak < 0:
                    ak = 0
                alpha[t] = float(ak)
                if ak > 0:
                    lifted.append([iw[t], ak])

        pi = [0.0] * n
        rhs_le = float(C - 1)
        for t, it in enumerate(items):
            if alpha[t] == 0.0:
                continue
            if not it[2]:
                pi[it[0]] += alpha[t]
            else:
                pi[it[0]] -= alpha[t]
                rhs_le -= alpha[t]
        pi = [-p for p in pi]
        rhs = -rhs_le

        max_abs = max((abs(p) for p in pi), default=0.0)
        if max_abs < 1e-9:
            continue
        clean = True
        min_abs = INF
        for k in range(n):
            p = pi[k]
            if p == 0.0:
                continue
            if abs(p) < 1e-9 * max_abs:
                hi = ub[k] if p > 0 else lb[k]
                if not _isfinite(hi):
                    clean = False
                    break
                rhs -= p * hi
                pi[k] = 0.0
                continue
            min_abs = min(min_abs, abs(p))
        if not clean or max_abs / min_abs > 1e6:
            continue

        act = sum(pi[k] * x[k] for k in range(n))
        norm2 = sum(pi[k] * pi[k] for k in range(n))
        viol = rhs - act
        eff = viol / math.sqrt(norm2)
        if viol <= 1e-6 * (1.0 + abs(rhs)) or eff < 1e-5:
            continue
        cands.append((pi, rhs, eff))

    cands.sort(key=lambda cd: -cd[2])  # stable
    out: List[Constraint] = []
    kept = []
    for pi, rhs, eff in cands:
        if len(out) >= max_cuts:
            break
        parallel = False
        for kp in kept:
            dot = na = nb = 0.0
            for j in range(n):
                dot += pi[j] * kp[j]
                na += pi[j] * pi[j]
                nb += kp[j] * kp[j]
            if na > 0 and nb > 0 and dot / math.sqrt(na * nb) > 0.98:
                parallel = True
                break
        if parallel:
            continue
        kept.append(pi)
        cut = Constraint()
        for j in range(n):
            if pi[j] != 0.0:
                cut.coefs[j] = pi[j]
        cut.sense = Sense.GE
        cut.rhs = rhs
        out.append(cut)
    return out
