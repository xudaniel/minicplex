// MPS reader: free format (whitespace tokens) with a fixed-column fallback.
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <sstream>
#include <stdexcept>
#include <unordered_map>
#include <utility>
#include <vector>

#include "mps_reader.hpp"

namespace mcplex {
namespace {

std::string trim(std::string s) {
    size_t a = 0, b = s.size();
    while (a < b && std::isspace(static_cast<unsigned char>(s[a]))) ++a;
    while (b > a && std::isspace(static_cast<unsigned char>(s[b - 1]))) --b;
    return s.substr(a, b - a);
}

std::string upper(std::string s) {
    for (char& c : s) c = static_cast<char>(std::toupper(static_cast<unsigned char>(c)));
    return s;
}

std::string unquote(std::string s) {
    if (s.size() >= 2 && ((s.front() == '\'' && s.back() == '\'') || (s.front() == '"' && s.back() == '"')))
        return s.substr(1, s.size() - 2);
    return s;
}

[[noreturn]] void fail(int line, const std::string& msg) {
    throw std::runtime_error("MPS parse error (line " + std::to_string(line) + "): " + msg);
}

double parseNum(const std::string& s, int line) {
    char* end = nullptr;
    const double v = std::strtod(s.c_str(), &end);
    if (end == s.c_str() || (end && *end != '\0')) fail(line, "expected a number, got '" + s + "'");
    return v;
}

// Fixed MPS fields (1-based columns): 2-3, 5-12, 15-22, 25-36, 40-47, 50-61.
std::string field(const std::string& line, int a, int b) {
    if (static_cast<int>(line.size()) < a) return "";
    const int n = std::min(b, static_cast<int>(line.size())) - a + 1;
    if (n <= 0) return "";
    return trim(line.substr(static_cast<size_t>(a - 1), static_cast<size_t>(n)));
}

std::vector<std::string> tokenize(const std::string& line) {
    std::vector<std::string> t;
    std::istringstream in(line);
    std::string w;
    while (in >> w) t.push_back(unquote(w));
    return t;
}

enum class Sec { None, Name, ObjSense, ObjName, Rows, Columns, Rhs, Ranges, Bounds, End };

Sec sectionOf(const std::string& key) {
    const std::string k = upper(key);
    if (k == "NAME") return Sec::Name;
    if (k == "OBJSENSE") return Sec::ObjSense;
    if (k == "OBJNAME") return Sec::ObjName;
    if (k == "ROWS") return Sec::Rows;
    if (k == "COLUMNS") return Sec::Columns;
    if (k == "RHS") return Sec::Rhs;
    if (k == "RANGES") return Sec::Ranges;
    if (k == "BOUNDS") return Sec::Bounds;
    if (k == "ENDATA") return Sec::End;
    return Sec::None;
}

struct Row {
    char type = 'N';  // N, L, G, E
    std::string name;
};

class Reader {
public:
    Model parse(const std::string& text) {
        std::istringstream in(text);
        std::string raw;
        int lineNo = 0;
        while (std::getline(in, raw)) {
            ++lineNo;
            if (!raw.empty() && raw.back() == '\r') raw.pop_back();
            if (raw.empty()) continue;
            if (raw[0] == '*') continue;  // comment
            const bool header = !std::isspace(static_cast<unsigned char>(raw[0]));
            auto tok = tokenize(raw);
            if (tok.empty()) continue;
            if (header) {
                const Sec s = sectionOf(tok[0]);
                if (s == Sec::None) fail(lineNo, "unknown section '" + tok[0] + "'");
                sec_ = s;
                if (s == Sec::Name && tok.size() >= 2) problem_ = tok[1];
                if (s == Sec::ObjSense && tok.size() >= 2) setObjSense(tok[1], lineNo);
                if (s == Sec::ObjName && tok.size() >= 2) objNameWanted_ = tok[1];
                if (s == Sec::End) break;
                continue;
            }
            switch (sec_) {
                case Sec::ObjSense: setObjSense(tok[0], lineNo); break;
                case Sec::ObjName: objNameWanted_ = tok[0]; break;
                case Sec::Rows: parseRow(raw, tok, lineNo); break;
                case Sec::Columns: parseColumn(raw, tok, lineNo); break;
                case Sec::Rhs: parseRhsLike(raw, tok, lineNo, false); break;
                case Sec::Ranges: parseRhsLike(raw, tok, lineNo, true); break;
                case Sec::Bounds: parseBound(raw, tok, lineNo); break;
                case Sec::Name: break;
                default: fail(lineNo, "data line outside a section");
            }
        }
        return build();
    }

private:
    Sec sec_ = Sec::None;
    std::string problem_;
    std::string objNameWanted_;
    ObjSense objSense_ = ObjSense::Minimize;
    std::vector<Row> rows_;
    std::unordered_map<std::string, int> rowIndex_;
    std::vector<std::string> colNames_;
    std::unordered_map<std::string, int> colIndex_;
    std::vector<char> integer_;  // 1 if integer
    std::vector<std::unordered_map<int, double>> cols_;  // row -> coef, per column
    std::unordered_map<int, double> rhs_;
    std::unordered_map<int, double> ranges_;
    std::vector<double> lb_, ub_;
    std::vector<char> lbSet_, ubSet_;
    bool inInteger_ = false;
    std::string rhsName_, rangeName_, boundName_;

    void setObjSense(const std::string& w, int line) {
        const std::string u = upper(w);
        if (u == "MAX" || u == "MAXIMIZE" || u == "MAXIMISE") objSense_ = ObjSense::Maximize;
        else if (u == "MIN" || u == "MINIMIZE" || u == "MINIMISE") objSense_ = ObjSense::Minimize;
        else fail(line, "OBJSENSE must be MIN or MAX");
    }

    int ensureCol(const std::string& name) {
        auto it = colIndex_.find(name);
        if (it != colIndex_.end()) return it->second;
        const int j = static_cast<int>(colNames_.size());
        colIndex_[name] = j;
        colNames_.push_back(name);
        integer_.push_back(inInteger_ ? 1 : 0);
        cols_.emplace_back();
        lb_.push_back(0.0);
        ub_.push_back(INF);
        lbSet_.push_back(0);
        ubSet_.push_back(0);
        return j;
    }

    void addCoef(int j, const std::string& row, double v, int line) {
        auto it = rowIndex_.find(row);
        if (it == rowIndex_.end()) fail(line, "unknown row '" + row + "'");
        cols_[j][it->second] += v;
    }

    void parseRow(const std::string& raw, const std::vector<std::string>& tok, int line) {
        std::string type, name;
        if (tok.size() >= 2) {
            type = tok[0];
            name = tok[1];
        } else {
            type = field(raw, 2, 3);
            name = field(raw, 5, 12);
        }
        if (type.empty() || name.empty()) fail(line, "ROWS entry needs a type and a name");
        const char t = static_cast<char>(std::toupper(static_cast<unsigned char>(type[0])));
        if (t != 'N' && t != 'L' && t != 'G' && t != 'E') fail(line, "unknown row type '" + type + "'");
        if (rowIndex_.count(name)) fail(line, "duplicate row '" + name + "'");
        rowIndex_[name] = static_cast<int>(rows_.size());
        rows_.push_back({t, name});
    }

    void parseColumn(const std::string& raw, std::vector<std::string> tok, int line) {
        if (tok.size() >= 3 && upper(tok[1]) == "MARKER") {
            const std::string m = upper(tok[2]);
            if (m == "INTORG") inInteger_ = true;
            else if (m == "INTEND") inInteger_ = false;
            else fail(line, "unknown MARKER '" + tok[2] + "'");
            return;
        }
        std::string col, r1, r2;
        double v1 = 0, v2 = 0;
        bool two = false;
        if (tok.size() == 3 || tok.size() == 5) {
            col = tok[0];
            r1 = tok[1];
            v1 = parseNum(tok[2], line);
            if (tok.size() == 5) {
                r2 = tok[3];
                v2 = parseNum(tok[4], line);
                two = true;
            }
        } else {
            col = field(raw, 5, 12);
            r1 = field(raw, 15, 22);
            const std::string f4 = field(raw, 25, 36);
            r2 = field(raw, 40, 47);
            const std::string f6 = field(raw, 50, 61);
            if (col.empty() || r1.empty() || f4.empty()) fail(line, "bad COLUMNS line");
            v1 = parseNum(f4, line);
            if (!r2.empty() && !f6.empty()) {
                v2 = parseNum(f6, line);
                two = true;
            }
        }
        const int j = ensureCol(col);
        addCoef(j, r1, v1, line);
        if (two) addCoef(j, r2, v2, line);
    }

    void parseRhsLike(const std::string& raw, const std::vector<std::string>& tok, int line, bool ranges) {
        std::string set, r1, r2;
        double v1 = 0, v2 = 0;
        bool two = false;
        if (tok.size() == 3 || tok.size() == 5) {
            set = tok[0];
            r1 = tok[1];
            v1 = parseNum(tok[2], line);
            if (tok.size() == 5) {
                r2 = tok[3];
                v2 = parseNum(tok[4], line);
                two = true;
            }
        } else {
            set = field(raw, 5, 12);
            r1 = field(raw, 15, 22);
            const std::string f4 = field(raw, 25, 36);
            r2 = field(raw, 40, 47);
            const std::string f6 = field(raw, 50, 61);
            if (r1.empty() || f4.empty()) fail(line, ranges ? "bad RANGES line" : "bad RHS line");
            v1 = parseNum(f4, line);
            if (!r2.empty() && !f6.empty()) {
                v2 = parseNum(f6, line);
                two = true;
            }
        }
        std::string& chosen = ranges ? rangeName_ : rhsName_;
        if (chosen.empty()) chosen = set;
        if (!set.empty() && set != chosen) return;  // keep the first RHS / RANGES vector
        auto apply = [&](const std::string& row, double v) {
            auto it = rowIndex_.find(row);
            if (it == rowIndex_.end()) fail(line, "unknown row '" + row + "'");
            (ranges ? ranges_ : rhs_)[it->second] = v;
        };
        apply(r1, v1);
        if (two) apply(r2, v2);
    }

    void parseBound(const std::string& raw, const std::vector<std::string>& tok, int line) {
        std::string type, set, col, val;
        if (tok.size() >= 3) {
            type = tok[0];
            set = tok[1];
            col = tok[2];
            if (tok.size() >= 4) val = tok[3];
        } else {
            type = field(raw, 2, 3);
            set = field(raw, 5, 12);
            col = field(raw, 15, 22);
            val = field(raw, 25, 36);
        }
        if (type.empty() || col.empty()) fail(line, "bad BOUNDS line");
        if (boundName_.empty()) boundName_ = set;
        if (!set.empty() && set != boundName_) return;
        const int j = ensureCol(col);
        const std::string t = upper(type);
        auto needVal = [&]() {
            if (val.empty()) fail(line, t + " bound needs a value");
            return parseNum(val, line);
        };
        if (t == "LO") {
            lb_[j] = needVal();
            lbSet_[j] = 1;
        } else if (t == "UP") {
            ub_[j] = needVal();
            ubSet_[j] = 1;
        } else if (t == "FX") {
            lb_[j] = ub_[j] = needVal();
            lbSet_[j] = ubSet_[j] = 1;
        } else if (t == "FR") {
            lb_[j] = -INF;
            ub_[j] = INF;
            lbSet_[j] = ubSet_[j] = 1;
        } else if (t == "MI") {
            lb_[j] = -INF;
            lbSet_[j] = 1;
        } else if (t == "PL") {
            ub_[j] = INF;
            ubSet_[j] = 1;
        } else if (t == "BV") {
            integer_[j] = 1;
            lb_[j] = 0.0;
            ub_[j] = 1.0;
            lbSet_[j] = ubSet_[j] = 1;
        } else if (t == "LI") {
            integer_[j] = 1;
            lb_[j] = needVal();
            lbSet_[j] = 1;
        } else if (t == "UI") {
            integer_[j] = 1;
            ub_[j] = needVal();
            ubSet_[j] = 1;
        } else {
            fail(line, "unsupported bound type '" + type + "'");
        }
    }

    Model build() {
        if (rows_.empty()) throw std::runtime_error("MPS parse error: no ROWS section");
        int obj = -1;
        if (!objNameWanted_.empty()) {
            auto it = rowIndex_.find(objNameWanted_);
            if (it == rowIndex_.end()) throw std::runtime_error("MPS parse error: OBJNAME row not found");
            obj = it->second;
        } else {
            for (int i = 0; i < static_cast<int>(rows_.size()); ++i)
                if (rows_[i].type == 'N') { obj = i; break; }
        }
        if (obj < 0) throw std::runtime_error("MPS parse error: no objective (N) row");

        Model M;
        M.objSense = objSense_;
        M.objName = rows_[obj].name;
        for (int j = 0; j < static_cast<int>(colNames_.size()); ++j) {
            double lo = lb_[j], hi = ub_[j];
            // MPS default for a negative UP with no LO is lb = -inf.
            if (ubSet_[j] && !lbSet_[j] && hi < 0.0) lo = -INF;
            VarType ty = integer_[j] ? VarType::Integer : VarType::Continuous;
            if (ty == VarType::Integer && lo == 0.0 && hi == 1.0) ty = VarType::Binary;
            M.addVar(lo, hi, ty, colNames_[j]);
        }
        for (int j = 0; j < static_cast<int>(colNames_.size()); ++j) {
            auto it = cols_[j].find(obj);
            if (it != cols_[j].end() && it->second != 0.0) M.objective.terms[j] = it->second;
        }
        if (rhs_.count(obj)) M.objective.constant = -rhs_[obj];  // MPS objective RHS is subtracted

        for (int i = 0; i < static_cast<int>(rows_.size()); ++i) {
            if (i == obj || rows_[i].type == 'N') continue;
            Constraint c;
            c.name = rows_[i].name;
            for (int j = 0; j < static_cast<int>(colNames_.size()); ++j) {
                auto it = cols_[j].find(i);
                if (it != cols_[j].end() && it->second != 0.0) c.coefs[j] = it->second;
            }
            const double b = rhs_.count(i) ? rhs_[i] : 0.0;
            const bool hasRange = ranges_.count(i) != 0;
            const double r = hasRange ? ranges_[i] : 0.0;
            const char t = rows_[i].type;
            if (!hasRange) {
                c.sense = t == 'L' ? Sense::LE : t == 'G' ? Sense::GE : Sense::EQ;
                c.rhs = b;
            } else {
                // MPS RANGES:
                //   L: b-|r| .. b     G: b .. b+|r|
                //   E: r>=0 -> b .. b+r ; r<0 -> b+r .. b
                double lo, hi;
                if (t == 'L') { hi = b; lo = b - std::abs(r); }
                else if (t == 'G') { lo = b; hi = b + std::abs(r); }
                else if (r >= 0) { lo = b; hi = b + r; }
                else { lo = b + r; hi = b; }
                if (lo == hi) { c.sense = Sense::EQ; c.rhs = lo; }
                else { c.sense = Sense::RANGE; c.rhs = lo; c.rhsHi = hi; }
            }
            M.addConstr(std::move(c), rows_[i].name);
        }
        return M;
    }
};

}  // namespace

Model readMPSString(const std::string& text) { return Reader{}.parse(text); }

Model readMPSFile(const std::string& path) {
    std::ifstream in(path);
    if (!in) throw std::runtime_error("cannot open file: " + path);
    std::stringstream ss;
    ss << in.rdbuf();
    return readMPSString(ss.str());
}

}  // namespace mcplex
