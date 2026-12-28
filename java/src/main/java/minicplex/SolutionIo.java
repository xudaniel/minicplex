package minicplex;

import java.util.Locale;
import java.util.Map;

/** Write a solve result as a CPLEX-style .sol file or as JSON. */
public final class SolutionIo {
    private SolutionIo() {}

    static String xmlEscape(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    static String jsonEscape(String s) {
        StringBuilder o = new StringBuilder();
        for (int i = 0; i < s.length(); ++i) {
            char c = s.charAt(i);
            if (c == '"') o.append("\\\"");
            else if (c == '\\') o.append("\\\\");
            else if (c == '\n') o.append("\\n");
            else if (c == '\r') o.append("\\r");
            else if (c == '\t') o.append("\\t");
            else o.append(c);
        }
        return o.toString();
    }

    static String num(double v) {
        if (Double.isNaN(v)) return "null";
        if (Double.isInfinite(v)) return v > 0 ? "1e30" : "-1e30";
        if (v == Math.floor(v) && Math.abs(v) < 1e15) return Long.toString((long) v);
        return String.format(Locale.ROOT, "%.16g", v);
    }

    static String statusSol(Status s) {
        return switch (s) {
            case OPTIMAL -> "optimal";
            case INFEASIBLE -> "infeasible";
            case UNBOUNDED -> "unbounded";
            case INFEASIBLE_OR_UNBOUNDED -> "infeasibleOrUnbounded";
            case NODE_LIMIT -> "abortLimit";
            case TIME_LIMIT -> "abortTimeLim";
            case ITERATION_LIMIT -> "abortIterationLimit";
        };
    }

    static double activity(Constraint c, double[] x) {
        double a = 0.0;
        for (Map.Entry<Integer, Double> t : c.coefs.entrySet()) a += t.getValue() * x[t.getKey()];
        return a;
    }

    public static String toSol(Model model, Result result, String problemName) {
        StringBuilder os = new StringBuilder();
        os.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        os.append("<CPLEXSolution version=\"1.2\">\n");
        os.append(" <header problemName=\"").append(xmlEscape(problemName)).append('"')
          .append(" solutionName=\"incumbent\"")
          .append(" objectiveValue=\"").append(result.hasSolution ? num(result.objective) : "0").append('"')
          .append(" solutionStatusString=\"").append(statusSol(result.status)).append('"')
          .append(" solutionStatusValue=\"").append(result.status == Status.OPTIMAL ? 1 : 0).append('"')
          .append(" primalFeasible=\"").append(result.hasSolution ? 1 : 0).append('"')
          .append(" simplexIterations=\"").append(result.lpIterations).append('"')
          .append(" nodes=\"").append(result.nodes).append("\"/>\n");
        if (result.hasSolution) {
            os.append(" <linearConstraints>\n");
            for (int i = 0; i < model.numConstrs(); ++i) {
                Constraint c = model.constraints.get(i);
                double act = activity(c, result.x);
                double[] lohi = new double[2];
                c.bounds(lohi);
                double slack = (c.sense == Sense.GE) ? act - lohi[0] : lohi[1] - act;
                os.append("  <constraint name=\"").append(xmlEscape(c.name)).append("\" index=\"").append(i)
                  .append("\" slack=\"").append(num(slack)).append("\"/>\n");
            }
            os.append(" </linearConstraints>\n <variables>\n");
            for (int j = 0; j < model.numVars(); ++j) {
                double v = result.x[j];
                if (Math.abs(v) < 1e-12) v = 0.0;
                os.append("  <variable name=\"").append(xmlEscape(model.vars.get(j).name)).append("\" index=\"")
                  .append(j).append("\" value=\"").append(num(v)).append("\"/>\n");
            }
            os.append(" </variables>\n");
            if (result.duals.length > 0) {
                os.append(" <linearConstraints duals=\"1\">\n");
                for (int i = 0; i < model.numConstrs(); ++i)
                    os.append("  <constraint name=\"").append(xmlEscape(model.constraints.get(i).name))
                      .append("\" index=\"").append(i).append("\" dual=\"").append(num(result.duals[i])).append("\"/>\n");
                os.append(" </linearConstraints>\n");
            }
        }
        os.append("</CPLEXSolution>\n");
        return os.toString();
    }

    public static String toJson(Model model, Result result, String problemName) {
        StringBuilder os = new StringBuilder();
        os.append("{\n");
        os.append("  \"problem\": \"").append(jsonEscape(problemName)).append("\",\n");
        os.append("  \"status\": \"").append(result.status).append("\",\n");
        os.append("  \"hasSolution\": ").append(result.hasSolution ? "true" : "false").append(",\n");
        os.append("  \"objective\": ").append(result.hasSolution ? num(result.objective) : "null").append(",\n");
        os.append("  \"bestBound\": ").append(result.hasSolution ? num(result.bestBound) : "null").append(",\n");
        os.append("  \"gap\": ").append(result.hasSolution ? num(result.gap) : "null").append(",\n");
        os.append("  \"nodes\": ").append(result.nodes).append(",\n");
        os.append("  \"iterations\": ").append(result.lpIterations).append(",\n");
        os.append("  \"cuts\": ").append(result.cuts).append(",\n");
        os.append("  \"variables\": [");
        if (result.hasSolution) {
            os.append('\n');
            for (int j = 0; j < model.numVars(); ++j) {
                double v = result.x[j];
                if (Math.abs(v) < 1e-12) v = 0.0;
                os.append("    {\"name\": \"").append(jsonEscape(model.vars.get(j).name))
                  .append("\", \"value\": ").append(num(v)).append('}');
                os.append(j + 1 < model.numVars() ? ",\n" : "\n");
            }
            os.append("  ");
        }
        os.append("],\n");
        os.append("  \"constraints\": [");
        if (result.hasSolution) {
            os.append('\n');
            for (int i = 0; i < model.numConstrs(); ++i) {
                Constraint c = model.constraints.get(i);
                os.append("    {\"name\": \"").append(jsonEscape(c.name)).append("\", \"activity\": ")
                  .append(num(activity(c, result.x)));
                if (result.duals.length > 0) os.append(", \"dual\": ").append(num(result.duals[i]));
                os.append('}');
                os.append(i + 1 < model.numConstrs() ? ",\n" : "\n");
            }
            os.append("  ");
        }
        os.append("]\n}\n");
        return os.toString();
    }
}
