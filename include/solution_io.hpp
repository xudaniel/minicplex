// Write a solve result as a CPLEX-style .sol file or as JSON.
#pragma once

#include <iosfwd>
#include <string>

#include "model.hpp"
#include "solver.hpp"

namespace mcplex {

void writeSol(std::ostream& os, const Model& model, const Result& result, const std::string& problemName);
void writeJson(std::ostream& os, const Model& model, const Result& result, const std::string& problemName);
std::string toSol(const Model& model, const Result& result, const std::string& problemName);
std::string toJson(const Model& model, const Result& result, const std::string& problemName);

}  // namespace mcplex
