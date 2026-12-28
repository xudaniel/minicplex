#include "solver.hpp"

#include <cmath>
#include <iostream>

using namespace mcplex;

int main() {
    Model m;
    Var cake = m.addVar(0, INF, VarType::Integer, "cake");
    Var bread = m.addVar(0, INF, VarType::Integer, "bread");
    m.addConstr(6 * cake + 4 * bread <= 24, "flour");
    m.addConstr(cake + 2 * bread <= 6, "labor");
    m.setObjective(5 * cake + 4 * bread, ObjSense::Maximize);
    Result r = solve(m);
    if (r.status != Status::Optimal || std::abs(r.objective - 20.0) > 1e-9) {
        std::cerr << "unexpected result\n";
        return 1;
    }
    std::cout << "ok " << r.objective << "\n";
    return 0;
}
