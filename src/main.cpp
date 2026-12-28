// minicplex command-line solver:  minicplex [options] model.lp|model.mps
#include <cctype>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <string>

#include "model_io.hpp"
#include "solution_io.hpp"
#include "solver.hpp"

using namespace mcplex;

static void usage() {
    std::puts(
        "usage: minicplex [options] model.lp|model.mps\n"
        "  --relax         solve the LP relaxation only\n"
        "  --gap G         relative MIP gap (default 1e-6)\n"
        "  --absgap G      absolute MIP gap (default 1e-6)\n"
        "  --nodes N       node limit\n"
        "  --time T        time limit in seconds\n"
        "  --quiet         no node log\n"
        "  --all           print zero-valued variables too\n"
        "  --duals         LP: print shadow prices of constraints and reduced costs\n"
        "  --write FILE    write the parsed model back out in LP format\n"
        "  --sol FILE      write the solution in CPLEX .sol (XML) format\n"
        "  --json [FILE]   write the solution as JSON (stdout if FILE is omitted)\n"
        "  --lp            read the input as CPLEX LP format\n"
        "  --mps           read the input as MPS format\n"
        "  --branch R      branching rule: pc (pseudo-cost, default) | frac (most fractional)\n"
        "  --cuts K        rounds of root cuts, Gomory + cover (default 2, 0 = off)\n"
        "  --no-presolve   skip presolve\n"
        "  --trace         print every simplex pivot and branching decision (for learning)");
}

static bool endsWithJson(const std::string& s) {
    if (s.size() < 5) return false;
    std::string t = s.substr(s.size() - 5);
    for (char& c : t) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return t == ".json";
}

int main(int argc, char** argv) {
    Params P;
    P.verbose = true;
    std::string path, writePath, solPath, jsonPath;
    bool printAll = false;
    bool printDuals = false;
    bool jsonStdout = false;
    ModelFormat format = ModelFormat::Auto;
    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        auto next = [&]() -> const char* {
            if (i + 1 >= argc) { usage(); std::exit(2); }
            return argv[++i];
        };
        if (a == "-h" || a == "--help") { usage(); return 0; }
        else if (a == "--relax") P.relaxIntegrality = true;
        else if (a == "--gap") P.mipGap = std::atof(next());
        else if (a == "--absgap") P.mipAbsGap = std::atof(next());
        else if (a == "--nodes") P.nodeLimit = std::atol(next());
        else if (a == "--time") P.timeLimit = std::atof(next());
        else if (a == "--quiet") P.verbose = false;
        else if (a == "--all") printAll = true;
        else if (a == "--duals") printDuals = true;
        else if (a == "--branch") P.branching = std::string(next()) == "frac" ? Branching::MostFractional : Branching::PseudoCost;
        else if (a == "--cuts") P.cutRounds = std::atoi(next());
        else if (a == "--no-presolve") P.presolve = false;
        else if (a == "--trace") { P.trace = true; P.verbose = false; }
        else if (a == "--write") writePath = next();
        else if (a == "--sol") solPath = next();
        else if (a == "--json") {
            if (i + 1 < argc && endsWithJson(argv[i + 1])) jsonPath = argv[++i];
            else jsonStdout = true;
        }
        else if (a == "--lp") format = ModelFormat::LP;
        else if (a == "--mps") format = ModelFormat::MPS;
        else if (!a.empty() && a[0] == '-') { usage(); return 2; }
        else path = a;
    }
    if (path.empty()) { usage(); return 2; }

    try {
        Model M = readModelFile(path, format);
        if (!jsonStdout) {
            std::printf("minicplex 2.0 | %s\n", path.c_str());
            std::printf("  %d variables (%d integer), %d constraints, %s\n\n", M.numVars(),
                        M.numIntegers(), M.numConstrs(),
                        M.objSense == ObjSense::Maximize ? "maximize" : "minimize");
        }
        if (!writePath.empty()) {
            std::ofstream out(writePath);
            M.writeLP(out);
        }

        if (jsonStdout) P.verbose = false;
        Result R = solve(M, P);

        if (!jsonStdout) {
            std::printf("\nStatus:       %s\n", toString(R.status));
            if (R.hasSolution) {
                std::printf("Objective:    %.10g\n", R.objective);
                if (M.numIntegers() > 0 && !P.relaxIntegrality)
                    std::printf("Best bound:   %.10g   (gap %.4f%%)\n", R.bestBound, 100.0 * R.gap);
            }
            std::printf("Nodes:        %ld\nIterations:   %ld\nTime:         %.3f s\n", R.nodes,
                        R.lpIterations, R.seconds);
            if (R.hasSolution) {
                std::printf("\n%-20s %16s\n", "Variable", "Value");
                for (int j = 0; j < M.numVars(); ++j) {
                    double v = R.x[j];
                    if (std::abs(v) < 1e-9) v = 0.0;
                    if (v != 0.0 || printAll) std::printf("%-20s %16.10g\n", M.vars[j].name.c_str(), v);
                }
            }
            if (printDuals && !R.duals.empty()) {
                std::printf("\n%-20s %14s %14s %16s\n", "Constraint", "Activity", "RHS", "Shadow price");
                for (int i = 0; i < M.numConstrs(); ++i) {
                    const auto& c = M.constraints[i];
                    double act = 0.0;
                    for (const auto& [k, a] : c.coefs) act += a * R.x[k];
                    if (c.sense == Sense::RANGE)
                        std::printf("%-20s %14.8g %6.8g..%-6.8g %16.8g\n", c.name.c_str(), act, c.rhs, c.rhsHi, R.duals[i]);
                    else
                        std::printf("%-20s %14.8g %14.8g %16.8g\n", c.name.c_str(), act, c.rhs, R.duals[i]);
                }
                std::printf("\n%-20s %14s %16s\n", "Variable", "Value", "Reduced cost");
                for (int j = 0; j < M.numVars(); ++j)
                    std::printf("%-20s %14.8g %16.8g\n", M.vars[j].name.c_str(), R.x[j], R.reducedCosts[j]);
            } else if (printDuals) {
                std::printf("\n(shadow prices are only defined for LPs; use --relax for the LP relaxation)\n");
            }
        }
        if (!solPath.empty()) {
            std::ofstream out(solPath);
            if (!out) throw std::runtime_error("cannot write file: " + solPath);
            writeSol(out, M, R, path);
        }
        if (!jsonPath.empty() || jsonStdout) {
            if (jsonStdout) writeJson(std::cout, M, R, path);
            if (!jsonPath.empty()) {
                std::ofstream out(jsonPath);
                if (!out) throw std::runtime_error("cannot write file: " + jsonPath);
                writeJson(out, M, R, path);
            }
        }
        return R.hasSolution ? 0 : 1;
    } catch (const std::exception& e) {
        std::fprintf(stderr, "error: %s\n", e.what());
        return 2;
    }
}
