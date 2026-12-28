// minicplex — reader for the MPS linear / mixed-integer programming format.
//
// Supports free and fixed MPS: NAME, optional OBJSENSE / OBJNAME, ROWS,
// COLUMNS (including INTORG / INTEND integer markers), RHS, RANGES, BOUNDS,
// ENDATA. Extra N-rows besides the objective are treated as free rows.
#pragma once

#include <string>

#include "model.hpp"

namespace mcplex {

Model readMPSString(const std::string& text);
Model readMPSFile(const std::string& path);

}  // namespace mcplex
