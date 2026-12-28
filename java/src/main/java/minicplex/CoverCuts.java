package minicplex;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Cover cuts for binary knapsack rows: minimal covers plus sequential lifting.
 * Line-by-line port of {@code detail::coverCuts} in {@code src/simplex.cpp}.
 */
final class CoverCuts {
    private CoverCuts() {}

    private static final double INF = Double.POSITIVE_INFINITY;

    private static boolean finite(double v) { return !Double.isInfinite(v) && !Double.isNaN(v); }

    private static boolean isIntCoef(double v) {
        return finite(v) && Math.abs(v - Math.rint(v)) <= 1e-9 * (1.0 + Math.abs(v));
    }

    private static long asLong(double v) { return Math.round(v); }  // weights here are non-negative

    static List<Constraint> generate(Model M, double[] lb, double[] ub, boolean[] isInt, double[] x, int maxCuts) {
        int n = M.numVars();
        List<Cand> cands = new ArrayList<>();

        for (Constraint con : M.constraints) {
            // RANGE is two-sided, so it is not a single knapsack row.
            if (con.sense == Sense.EQ || con.sense == Sense.RANGE || con.coefs.isEmpty()) continue;
            double s = (con.sense == Sense.LE) ? 1.0 : -1.0;
            double cap = s * con.rhs;
            List<Item> items = new ArrayList<>();
            boolean ok = true;
            for (Map.Entry<Integer, Double> term : con.coefs.entrySet()) {
                int j = term.getKey();
                double c = s * term.getValue();
                if (Math.abs(c) < 1e-12) continue;
                if (j < 0 || j >= n || !isInt[j]) { ok = false; break; }
                double lj = lb[j], uj = ub[j];
                if (!finite(lj) || !finite(uj) || lj < -1e-9 || uj > 1.0 + 1e-9) { ok = false; break; }
                int lo = lj > 0.5 ? 1 : 0;
                int hi = uj < 0.5 ? 0 : 1;
                if (lo == 1 && hi == 1) { cap -= c; continue; }
                if (lo == 0 && hi == 0) continue;
                if (lo != 0 || hi != 1) { ok = false; break; }
                if (c > 0) items.add(new Item(j, c, false, x[j]));
                else {
                    items.add(new Item(j, -c, true, 1.0 - x[j]));
                    cap -= c;
                }
            }
            if (!ok || items.size() < 2 || !finite(cap)) continue;

            double capTol = 1e-9 * (1.0 + Math.abs(cap));
            boolean integral = isIntCoef(cap) && cap >= -capTol;
            long[] iw = new long[items.size()];
            for (int t = 0; t < items.size() && integral; ++t) {
                if (!isIntCoef(items.get(t).w) || items.get(t).w < 0) integral = false;
                else iw[t] = asLong(items.get(t).w);
            }
            long capI = integral ? asLong(cap) : 0;
            if (integral && (capI < 0 || capI > 100000)) integral = false;

            List<Integer> cover = new ArrayList<>();
            double wsum = 0.0;
            long wmax = 0;
            if (integral) for (long wt : iw) wmax += wt;
            if (integral && wmax > 200000) integral = false;
            if (integral) {
                long need = capI + 1;
                double kInf = 1e100;
                int nItems = items.size();
                double[] dp = new double[(int) wmax + 1];
                java.util.Arrays.fill(dp, kInf);
                boolean[][] keep = new boolean[nItems][(int) wmax + 1];
                dp[0] = 0.0;
                for (int t = 0; t < nItems; ++t) {
                    long wt = iw[t];
                    if (wt <= 0) continue;
                    double cost = 1.0 - items.get(t).y;
                    for (int w = (int) wmax; w >= wt; --w) {
                        if (dp[(int) (w - wt)] >= kInf) continue;
                        double nc = dp[(int) (w - wt)] + cost;
                        if (nc < dp[w] - 1e-12) {
                            dp[w] = nc;
                            keep[t][w] = true;
                        }
                    }
                }
                int bestW = -1;
                double bestC = kInf;
                for (int w = (int) need; w <= wmax; ++w) {
                    if (dp[w] < bestC - 1e-12) { bestC = dp[w]; bestW = w; }
                }
                if (bestW >= 0) {
                    int w = bestW;
                    for (int t = nItems - 1; t >= 0 && w > 0; --t) {
                        if (!keep[t][w]) continue;
                        cover.add(t);
                        wsum += items.get(t).w;
                        w -= (int) iw[t];
                    }
                }
            }
            if (cover.isEmpty() || wsum <= cap + capTol) {
                List<Integer> ord = new ArrayList<>();
                for (int t = 0; t < items.size(); ++t) ord.add(t);
                ord.sort((a, b) -> Double.compare(items.get(b).y, items.get(a).y));
                cover.clear();
                wsum = 0.0;
                for (int t : ord) {
                    if (items.get(t).y <= 1e-9) break;
                    cover.add(t);
                    wsum += items.get(t).w;
                    if (wsum > cap + capTol) break;
                }
            }
            if (cover.isEmpty() || wsum <= cap + capTol) continue;

            List<Integer> bySmall = new ArrayList<>(cover);
            bySmall.sort((a, b) -> Double.compare(items.get(a).y, items.get(b).y));
            boolean[] inCover = new boolean[items.size()];
            for (int t : cover) inCover[t] = true;
            int coverSize = cover.size();
            for (int t : bySmall) {
                if (coverSize <= 1) break;
                if (wsum - items.get(t).w > cap + capTol) {
                    inCover[t] = false;
                    wsum -= items.get(t).w;
                    --coverSize;
                }
            }
            cover.clear();
            for (int t = 0; t < items.size(); ++t) if (inCover[t]) cover.add(t);
            int C = cover.size();
            if (C < 1) continue;
            wsum = 0.0;
            for (int t : cover) wsum += items.get(t).w;
            if (wsum <= cap + capTol) continue;

            double ysum = 0.0;
            for (int t : cover) ysum += items.get(t).y;
            if (ysum <= (C - 1) + 1e-6 * (1.0 + C)) continue;

            double[] alpha = new double[items.size()];
            for (int t : cover) alpha[t] = 1.0;

            if (integral) {
                List<long[]> lifted = new ArrayList<>();
                for (int t : cover) lifted.add(new long[] {iw[t], 1});
                List<Integer> ord = new ArrayList<>();
                for (int t = 0; t < items.size(); ++t) if (!inCover[t]) ord.add(t);
                ord.sort((a, b) -> Double.compare(items.get(b).y, items.get(a).y));
                for (int t : ord) {
                    int z = maxScore(lifted, (int) (capI - iw[t]));
                    int ak = (z < 0) ? (C - 1) : ((C - 1) - z);
                    if (ak < 0) ak = 0;
                    alpha[t] = ak;
                    if (ak > 0) lifted.add(new long[] {iw[t], ak});
                }
            }

            double[] pi = new double[n];
            double rhsLE = C - 1;
            for (int t = 0; t < items.size(); ++t) {
                if (alpha[t] == 0.0) continue;
                Item it = items.get(t);
                if (!it.comp) pi[it.j] += alpha[t];
                else { pi[it.j] -= alpha[t]; rhsLE -= alpha[t]; }
            }
            for (int k = 0; k < n; ++k) pi[k] = -pi[k];
            double rhs = -rhsLE;

            double maxAbs = 0.0;
            for (double p : pi) maxAbs = Math.max(maxAbs, Math.abs(p));
            if (maxAbs < 1e-9) continue;
            boolean clean = true;
            double minAbs = INF;
            for (int k = 0; k < n && clean; ++k) {
                double p = pi[k];
                if (p == 0.0) continue;
                if (Math.abs(p) < 1e-9 * maxAbs) {
                    double hi = p > 0 ? ub[k] : lb[k];
                    if (!finite(hi)) { clean = false; break; }
                    rhs -= p * hi;
                    pi[k] = 0.0;
                    continue;
                }
                minAbs = Math.min(minAbs, Math.abs(p));
            }
            if (!clean || maxAbs / minAbs > 1e6) continue;

            double act = 0.0, norm2 = 0.0;
            for (int k = 0; k < n; ++k) { act += pi[k] * x[k]; norm2 += pi[k] * pi[k]; }
            double viol = rhs - act;
            double eff = viol / Math.sqrt(norm2);
            if (viol <= 1e-6 * (1.0 + Math.abs(rhs)) || eff < 1e-5) continue;
            cands.add(new Cand(pi, rhs, eff));
        }

        cands.sort((a, b) -> Double.compare(b.eff, a.eff));
        List<Constraint> out = new ArrayList<>();
        List<Cand> kept = new ArrayList<>();
        for (Cand c : cands) {
            if (out.size() >= maxCuts) break;
            boolean parallel = false;
            for (Cand k : kept) {
                double dot = 0, na = 0, nb = 0;
                for (int j = 0; j < n; ++j) {
                    dot += c.pi[j] * k.pi[j];
                    na += c.pi[j] * c.pi[j];
                    nb += k.pi[j] * k.pi[j];
                }
                if (na > 0 && nb > 0 && dot / Math.sqrt(na * nb) > 0.98) { parallel = true; break; }
            }
            if (parallel) continue;
            kept.add(c);
            Constraint cut = new Constraint();
            for (int j = 0; j < n; ++j) if (c.pi[j] != 0.0) cut.coefs.put(j, c.pi[j]);
            cut.sense = Sense.GE;
            cut.rhs = c.rhs;
            out.add(cut);
        }
        return out;
    }

    private static int maxScore(List<long[]> lifted, int remain) {
        if (remain < 0) return -1;
        int[] dp = new int[remain + 1];
        java.util.Arrays.fill(dp, -1);
        dp[0] = 0;
        for (long[] it : lifted) {
            int wt = (int) it[0], a = (int) it[1];
            if (wt < 0 || a <= 0 || wt > remain) continue;
            for (int c = remain; c >= wt; --c) {
                int prev = dp[c - wt];
                if (prev >= 0) dp[c] = Math.max(dp[c], prev + a);
            }
        }
        int best = 0;
        for (int v : dp) best = Math.max(best, v);
        return best;
    }

    private static final class Item {
        final int j;
        final double w;
        final boolean comp;
        final double y;
        Item(int j, double w, boolean comp, double y) { this.j = j; this.w = w; this.comp = comp; this.y = y; }
    }

    private static final class Cand {
        final double[] pi;
        final double rhs, eff;
        Cand(double[] pi, double rhs, double eff) { this.pi = pi; this.rhs = rhs; this.eff = eff; }
    }
}
