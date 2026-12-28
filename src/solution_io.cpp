#include <cmath>
#include <iomanip>
#include <sstream>

#include "solution_io.hpp"

namespace mcplex {
namespace {

std::string xmlEscape(const std::string& s) {
    std::string o;
    o.reserve(s.size());
    for (char c : s) {
        if (c == '&') o += "&amp;";
        else if (c == '<') o += "&lt;";
        else if (c == '>') o += "&gt;";
        else if (c == '"') o += "&quot;";
        else o += c;
    }
    return o;
}

std::string jsonEscape(const std::string& s) {
    std::string o;
    o.reserve(s.size() + 2);
    for (unsigned char c : s) {
        if (c == '"') o += "\\\"";
        else if (c == '\\') o += "\\\\";
        else if (c == '\n') o += "\\n";
        else if (c == '\r') o += "\\r";
        else if (c == '\t') o += "\\t";
        else o += static_cast<char>(c);
    }
    return o;
}

std::string num(double v) {
    if (std::isnan(v)) return "null";
    if (std::isinf(v)) return v > 0 ? "1e30" : "-1e30";
    std::ostringstream o;
    if (v == std::floor(v) && std::abs(v) < 1e15) o << static_cast<long long>(v);
    else o << std::setprecision(16) << v;
    return o.str();
}

std::string statusSol(Status s) {
    switch (s) {
        case Status::Optimal: return "optimal";
        case Status::Infeasible: return "infeasible";
        case Status::Unbounded: return "unbounded";
        case Status::InfeasibleOrUnbounded: return "infeasibleOrUnbounded";
        case Status::NodeLimit: return "abortLimit";
        case Status::TimeLimit: return "abortTimeLim";
        case Status::IterationLimit: return "abortIterationLimit";
    }
    return "unknown";
}

double activity(const Constraint& c, const std::vector<double>& x) {
    double a = 0.0;
    for (const auto& [k, v] : c.coefs) a += v * x[k];
    return a;
}

}  // namespace

void writeSol(std::ostream& os, const Model& model, const Result& result, const std::string& problemName) {
    os << "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
    os << "<CPLEXSolution version=\"1.2\">\n";
    os << " <header problemName=\"" << xmlEscape(problemName) << "\""
       << " solutionName=\"incumbent\""
       << " objectiveValue=\"" << (result.hasSolution ? num(result.objective) : "0") << "\""
       << " solutionStatusString=\"" << statusSol(result.status) << "\""
       << " solutionStatusValue=\"" << (result.status == Status::Optimal ? 1 : 0) << "\""
       << " primalFeasible=\"" << (result.hasSolution ? 1 : 0) << "\""
       << " simplexIterations=\"" << result.lpIterations << "\""
       << " nodes=\"" << result.nodes << "\"/>\n";
    if (result.hasSolution) {
        os << " <linearConstraints>\n";
        for (int i = 0; i < model.numConstrs(); ++i) {
            const auto& c = model.constraints[i];
            const double act = activity(c, result.x);
            double lo = 0.0, hi = 0.0;
            constraintBounds(c, lo, hi);
            const double slack = (c.sense == Sense::GE) ? act - lo : hi - act;
            os << "  <constraint name=\"" << xmlEscape(c.name) << "\" index=\"" << i
               << "\" slack=\"" << num(slack) << "\"/>\n";
        }
        os << " </linearConstraints>\n <variables>\n";
        for (int j = 0; j < model.numVars(); ++j) {
            double v = result.x[j];
            if (std::abs(v) < 1e-12) v = 0.0;
            os << "  <variable name=\"" << xmlEscape(model.vars[j].name) << "\" index=\"" << j
               << "\" value=\"" << num(v) << "\"/>\n";
        }
        os << " </variables>\n";
        if (!result.duals.empty()) {
            os << " <linearConstraints duals=\"1\">\n";
            for (int i = 0; i < model.numConstrs(); ++i)
                os << "  <constraint name=\"" << xmlEscape(model.constraints[i].name) << "\" index=\"" << i
                   << "\" dual=\"" << num(result.duals[i]) << "\"/>\n";
            os << " </linearConstraints>\n";
        }
    }
    os << "</CPLEXSolution>\n";
}

void writeJson(std::ostream& os, const Model& model, const Result& result, const std::string& problemName) {
    os << "{\n";
    os << "  \"problem\": \"" << jsonEscape(problemName) << "\",\n";
    os << "  \"status\": \"" << toString(result.status) << "\",\n";
    os << "  \"hasSolution\": " << (result.hasSolution ? "true" : "false") << ",\n";
    os << "  \"objective\": " << (result.hasSolution ? num(result.objective) : "null") << ",\n";
    os << "  \"bestBound\": " << (result.hasSolution ? num(result.bestBound) : "null") << ",\n";
    os << "  \"gap\": " << (result.hasSolution ? num(result.gap) : "null") << ",\n";
    os << "  \"nodes\": " << result.nodes << ",\n";
    os << "  \"iterations\": " << result.lpIterations << ",\n";
    os << "  \"cuts\": " << result.cuts << ",\n";
    os << "  \"variables\": [";
    if (result.hasSolution) {
        os << "\n";
        for (int j = 0; j < model.numVars(); ++j) {
            double v = result.x[j];
            if (std::abs(v) < 1e-12) v = 0.0;
            os << "    {\"name\": \"" << jsonEscape(model.vars[j].name) << "\", \"value\": " << num(v) << "}";
            os << (j + 1 < model.numVars() ? ",\n" : "\n");
        }
        os << "  ";
    }
    os << "],\n";
    os << "  \"constraints\": [";
    if (result.hasSolution) {
        os << "\n";
        for (int i = 0; i < model.numConstrs(); ++i) {
            const auto& c = model.constraints[i];
            os << "    {\"name\": \"" << jsonEscape(c.name) << "\", \"activity\": " << num(activity(c, result.x));
            if (!result.duals.empty()) os << ", \"dual\": " << num(result.duals[i]);
            os << "}";
            os << (i + 1 < model.numConstrs() ? ",\n" : "\n");
        }
        os << "  ";
    }
    os << "]\n}\n";
}

std::string toSol(const Model& model, const Result& result, const std::string& problemName) {
    std::ostringstream os;
    writeSol(os, model, result, problemName);
    return os.str();
}

std::string toJson(const Model& model, const Result& result, const std::string& problemName) {
    std::ostringstream os;
    writeJson(os, model, result, problemName);
    return os.str();
}

}  // namespace mcplex
