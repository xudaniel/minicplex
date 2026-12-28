package minicplex;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Reader for the MPS linear / mixed-integer programming format.
 *
 * <p>Supports free and fixed MPS: NAME, optional OBJSENSE / OBJNAME, ROWS, COLUMNS
 * (including INTORG / INTEND integer markers), RHS, RANGES, BOUNDS, ENDATA.
 */
public final class MpsReader {
    private MpsReader() {}

    public static Model readString(String text) { return new Reader().parse(text); }

    public static Model readFile(String path) {
        try {
            return readString(Files.readString(Path.of(path), StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new RuntimeException("cannot open file: " + path);
        }
    }

    private enum Sec { NONE, NAME, OBJSENSE, OBJNAME, ROWS, COLUMNS, RHS, RANGES, BOUNDS, END }

    private static final class Row {
        char type;
        String name;
        Row(char type, String name) { this.type = type; this.name = name; }
    }

    private static RuntimeException fail(int line, String msg) {
        throw new RuntimeException("MPS parse error (line " + line + "): " + msg);
    }

    private static String trim(String s) { return s.trim(); }

    private static String upper(String s) { return s.toUpperCase(Locale.ROOT); }

    private static String unquote(String s) {
        if (s.length() >= 2 && ((s.charAt(0) == '\'' && s.charAt(s.length() - 1) == '\'')
                || (s.charAt(0) == '"' && s.charAt(s.length() - 1) == '"')))
            return s.substring(1, s.length() - 1);
        return s;
    }

    private static double parseNum(String s, int line) {
        try { return Double.parseDouble(s); }
        catch (NumberFormatException e) { throw fail(line, "expected a number, got '" + s + "'"); }
    }

    /** Fixed MPS fields (1-based columns): 2-3, 5-12, 15-22, 25-36, 40-47, 50-61. */
    private static String field(String line, int a, int b) {
        if (line.length() < a) return "";
        int end = Math.min(b, line.length());
        return trim(line.substring(a - 1, end));
    }

    private static List<String> tokenize(String line) {
        List<String> t = new ArrayList<>();
        String s = line.trim();
        if (s.isEmpty()) return t;
        for (String w : s.split("\\s+"))
            if (!w.isEmpty()) t.add(unquote(w));
        return t;
    }

    private static Sec sectionOf(String key) {
        return switch (upper(key)) {
            case "NAME" -> Sec.NAME;
            case "OBJSENSE" -> Sec.OBJSENSE;
            case "OBJNAME" -> Sec.OBJNAME;
            case "ROWS" -> Sec.ROWS;
            case "COLUMNS" -> Sec.COLUMNS;
            case "RHS" -> Sec.RHS;
            case "RANGES" -> Sec.RANGES;
            case "BOUNDS" -> Sec.BOUNDS;
            case "ENDATA" -> Sec.END;
            default -> Sec.NONE;
        };
    }

    private static final class Reader {
        Sec sec = Sec.NONE;
        String objNameWanted = "";
        ObjSense objSense = ObjSense.MINIMIZE;
        final List<Row> rows = new ArrayList<>();
        final Map<String, Integer> rowIndex = new HashMap<>();
        final List<String> colNames = new ArrayList<>();
        final Map<String, Integer> colIndex = new HashMap<>();
        final List<Boolean> integer = new ArrayList<>();
        final List<Map<Integer, Double>> cols = new ArrayList<>();
        final Map<Integer, Double> rhs = new HashMap<>();
        final Map<Integer, Double> ranges = new HashMap<>();
        final List<Double> lb = new ArrayList<>(), ub = new ArrayList<>();
        final List<Boolean> lbSet = new ArrayList<>(), ubSet = new ArrayList<>();
        boolean inInteger = false;
        String rhsName = "", rangeName = "", boundName = "";

        Model parse(String text) {
            String[] lines = text.split("\n", -1);
            for (int i = 0; i < lines.length; ++i) {
                int lineNo = i + 1;
                String raw = lines[i];
                if (raw.endsWith("\r")) raw = raw.substring(0, raw.length() - 1);
                if (raw.isEmpty() || raw.charAt(0) == '*') continue;
                boolean header = !Character.isWhitespace(raw.charAt(0));
                List<String> tok = tokenize(raw);
                if (tok.isEmpty()) continue;
                if (header) {
                    Sec s = sectionOf(tok.get(0));
                    if (s == Sec.NONE) throw fail(lineNo, "unknown section '" + tok.get(0) + "'");
                    sec = s;
                    if (s == Sec.OBJSENSE && tok.size() >= 2) setObjSense(tok.get(1), lineNo);
                    if (s == Sec.OBJNAME && tok.size() >= 2) objNameWanted = tok.get(1);
                    if (s == Sec.END) break;
                    continue;
                }
                switch (sec) {
                    case OBJSENSE -> setObjSense(tok.get(0), lineNo);
                    case OBJNAME -> objNameWanted = tok.get(0);
                    case ROWS -> parseRow(raw, tok, lineNo);
                    case COLUMNS -> parseColumn(raw, tok, lineNo);
                    case RHS -> parseRhsLike(raw, tok, lineNo, false);
                    case RANGES -> parseRhsLike(raw, tok, lineNo, true);
                    case BOUNDS -> parseBound(raw, tok, lineNo);
                    case NAME -> {}
                    default -> throw fail(lineNo, "data line outside a section");
                }
            }
            return build();
        }

        void setObjSense(String w, int line) {
            String u = upper(w);
            if (u.equals("MAX") || u.equals("MAXIMIZE") || u.equals("MAXIMISE")) objSense = ObjSense.MAXIMIZE;
            else if (u.equals("MIN") || u.equals("MINIMIZE") || u.equals("MINIMISE")) objSense = ObjSense.MINIMIZE;
            else throw fail(line, "OBJSENSE must be MIN or MAX");
        }

        int ensureCol(String name) {
            Integer j = colIndex.get(name);
            if (j != null) return j;
            int id = colNames.size();
            colIndex.put(name, id);
            colNames.add(name);
            integer.add(inInteger);
            cols.add(new LinkedHashMap<>());
            lb.add(0.0);
            ub.add(Model.INF);
            lbSet.add(false);
            ubSet.add(false);
            return id;
        }

        void addCoef(int j, String row, double v, int line) {
            Integer r = rowIndex.get(row);
            if (r == null) throw fail(line, "unknown row '" + row + "'");
            cols.get(j).merge(r, v, Double::sum);
        }

        void parseRow(String raw, List<String> tok, int line) {
            String type, name;
            if (tok.size() >= 2) { type = tok.get(0); name = tok.get(1); }
            else { type = field(raw, 2, 3); name = field(raw, 5, 12); }
            if (type.isEmpty() || name.isEmpty()) throw fail(line, "ROWS entry needs a type and a name");
            char t = Character.toUpperCase(type.charAt(0));
            if (t != 'N' && t != 'L' && t != 'G' && t != 'E') throw fail(line, "unknown row type '" + type + "'");
            if (rowIndex.containsKey(name)) throw fail(line, "duplicate row '" + name + "'");
            rowIndex.put(name, rows.size());
            rows.add(new Row(t, name));
        }

        void parseColumn(String raw, List<String> tok, int line) {
            if (tok.size() >= 3 && upper(tok.get(1)).equals("MARKER")) {
                String m = upper(tok.get(2));
                if (m.equals("INTORG")) inInteger = true;
                else if (m.equals("INTEND")) inInteger = false;
                else throw fail(line, "unknown MARKER '" + tok.get(2) + "'");
                return;
            }
            String col, r1, r2 = "";
            double v1, v2 = 0;
            boolean two = false;
            if (tok.size() == 3 || tok.size() == 5) {
                col = tok.get(0); r1 = tok.get(1); v1 = parseNum(tok.get(2), line);
                if (tok.size() == 5) { r2 = tok.get(3); v2 = parseNum(tok.get(4), line); two = true; }
            } else {
                col = field(raw, 5, 12);
                r1 = field(raw, 15, 22);
                String f4 = field(raw, 25, 36);
                r2 = field(raw, 40, 47);
                String f6 = field(raw, 50, 61);
                if (col.isEmpty() || r1.isEmpty() || f4.isEmpty()) throw fail(line, "bad COLUMNS line");
                v1 = parseNum(f4, line);
                if (!r2.isEmpty() && !f6.isEmpty()) { v2 = parseNum(f6, line); two = true; }
            }
            int j = ensureCol(col);
            addCoef(j, r1, v1, line);
            if (two) addCoef(j, r2, v2, line);
        }

        void parseRhsLike(String raw, List<String> tok, int line, boolean isRange) {
            String set, r1, r2 = "";
            double v1, v2 = 0;
            boolean two = false;
            if (tok.size() == 3 || tok.size() == 5) {
                set = tok.get(0); r1 = tok.get(1); v1 = parseNum(tok.get(2), line);
                if (tok.size() == 5) { r2 = tok.get(3); v2 = parseNum(tok.get(4), line); two = true; }
            } else {
                set = field(raw, 5, 12);
                r1 = field(raw, 15, 22);
                String f4 = field(raw, 25, 36);
                r2 = field(raw, 40, 47);
                String f6 = field(raw, 50, 61);
                if (r1.isEmpty() || f4.isEmpty()) throw fail(line, isRange ? "bad RANGES line" : "bad RHS line");
                v1 = parseNum(f4, line);
                if (!r2.isEmpty() && !f6.isEmpty()) { v2 = parseNum(f6, line); two = true; }
            }
            if (isRange) {
                if (rangeName.isEmpty()) rangeName = set;
                if (!set.isEmpty() && !set.equals(rangeName)) return;
            } else {
                if (rhsName.isEmpty()) rhsName = set;
                if (!set.isEmpty() && !set.equals(rhsName)) return;
            }
            applyRhs(r1, v1, line, isRange);
            if (two) applyRhs(r2, v2, line, isRange);
        }

        void applyRhs(String row, double v, int line, boolean isRange) {
            Integer r = rowIndex.get(row);
            if (r == null) throw fail(line, "unknown row '" + row + "'");
            (isRange ? ranges : rhs).put(r, v);
        }

        void parseBound(String raw, List<String> tok, int line) {
            String type, set, col, val = "";
            if (tok.size() >= 3) {
                type = tok.get(0); set = tok.get(1); col = tok.get(2);
                if (tok.size() >= 4) val = tok.get(3);
            } else {
                type = field(raw, 2, 3); set = field(raw, 5, 12); col = field(raw, 15, 22); val = field(raw, 25, 36);
            }
            if (type.isEmpty() || col.isEmpty()) throw fail(line, "bad BOUNDS line");
            if (boundName.isEmpty()) boundName = set;
            if (!set.isEmpty() && !set.equals(boundName)) return;
            int j = ensureCol(col);
            String t = upper(type);
            if (t.equals("LO")) { lb.set(j, needVal(val, t, line)); lbSet.set(j, true); }
            else if (t.equals("UP")) { ub.set(j, needVal(val, t, line)); ubSet.set(j, true); }
            else if (t.equals("FX")) {
                double v = needVal(val, t, line);
                lb.set(j, v); ub.set(j, v); lbSet.set(j, true); ubSet.set(j, true);
            } else if (t.equals("FR")) {
                lb.set(j, -Model.INF); ub.set(j, Model.INF); lbSet.set(j, true); ubSet.set(j, true);
            } else if (t.equals("MI")) { lb.set(j, -Model.INF); lbSet.set(j, true); }
            else if (t.equals("PL")) { ub.set(j, Model.INF); ubSet.set(j, true); }
            else if (t.equals("BV")) {
                integer.set(j, true); lb.set(j, 0.0); ub.set(j, 1.0); lbSet.set(j, true); ubSet.set(j, true);
            } else if (t.equals("LI")) {
                integer.set(j, true); lb.set(j, needVal(val, t, line)); lbSet.set(j, true);
            } else if (t.equals("UI")) {
                integer.set(j, true); ub.set(j, needVal(val, t, line)); ubSet.set(j, true);
            } else throw fail(line, "unsupported bound type '" + type + "'");
        }

        double needVal(String val, String t, int line) {
            if (val.isEmpty()) throw fail(line, t + " bound needs a value");
            return parseNum(val, line);
        }

        Model build() {
            if (rows.isEmpty()) throw new RuntimeException("MPS parse error: no ROWS section");
            int obj = -1;
            if (!objNameWanted.isEmpty()) {
                Integer i = rowIndex.get(objNameWanted);
                if (i == null) throw new RuntimeException("MPS parse error: OBJNAME row not found");
                obj = i;
            } else {
                for (int i = 0; i < rows.size(); ++i) if (rows.get(i).type == 'N') { obj = i; break; }
            }
            if (obj < 0) throw new RuntimeException("MPS parse error: no objective (N) row");

            Model M = new Model();
            M.objSense = objSense;
            M.objName = rows.get(obj).name;
            for (int j = 0; j < colNames.size(); ++j) {
                double lo = lb.get(j), hi = ub.get(j);
                if (ubSet.get(j) && !lbSet.get(j) && hi < 0.0) lo = -Model.INF;
                VarType ty = integer.get(j) ? VarType.INTEGER : VarType.CONTINUOUS;
                if (ty == VarType.INTEGER && lo == 0.0 && hi == 1.0) ty = VarType.BINARY;
                M.addVar(lo, hi, ty, colNames.get(j));
            }
            for (int j = 0; j < colNames.size(); ++j) {
                Double v = cols.get(j).get(obj);
                if (v != null && v != 0.0) M.objective.terms.put(j, v);
            }
            if (rhs.containsKey(obj)) M.objective.constant = -rhs.get(obj);

            for (int i = 0; i < rows.size(); ++i) {
                if (i == obj || rows.get(i).type == 'N') continue;
                Constraint c = new Constraint();
                c.name = rows.get(i).name;
                for (int j = 0; j < colNames.size(); ++j) {
                    Double v = cols.get(j).get(i);
                    if (v != null && v != 0.0) c.coefs.put(j, v);
                }
                double b = rhs.getOrDefault(i, 0.0);
                boolean hasRange = ranges.containsKey(i);
                double r = hasRange ? ranges.get(i) : 0.0;
                char t = rows.get(i).type;
                if (!hasRange) {
                    c.sense = t == 'L' ? Sense.LE : t == 'G' ? Sense.GE : Sense.EQ;
                    c.rhs = b;
                } else {
                    double lo, hi;
                    if (t == 'L') { hi = b; lo = b - Math.abs(r); }
                    else if (t == 'G') { lo = b; hi = b + Math.abs(r); }
                    else if (r >= 0) { lo = b; hi = b + r; }
                    else { lo = b + r; hi = b; }
                    if (lo == hi) { c.sense = Sense.EQ; c.rhs = lo; }
                    else { c.sense = Sense.RANGE; c.rhs = lo; c.rhsHi = hi; }
                }
                M.addConstr(c, rows.get(i).name);
            }
            return M;
        }
    }
}
