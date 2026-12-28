// Load a model from an .lp or .mps file (extension, or an explicit format).
#pragma once

#include <string>

#include "model.hpp"

namespace mcplex {

enum class ModelFormat { Auto, LP, MPS };

Model readModelFile(const std::string& path, ModelFormat format = ModelFormat::Auto);

}  // namespace mcplex
