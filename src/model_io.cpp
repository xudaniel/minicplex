#include <cctype>
#include <string>

#include "lp_reader.hpp"
#include "model_io.hpp"
#include "mps_reader.hpp"

namespace mcplex {
namespace {

std::string lowerExt(const std::string& path) {
    auto dot = path.find_last_of('.');
    if (dot == std::string::npos) return "";
    std::string e = path.substr(dot);
    for (char& c : e) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return e;
}

}  // namespace

Model readModelFile(const std::string& path, ModelFormat format) {
    if (format == ModelFormat::MPS) return readMPSFile(path);
    if (format == ModelFormat::LP) return readLPFile(path);
    const std::string ext = lowerExt(path);
    if (ext == ".mps") return readMPSFile(path);
    return readLPFile(path);
}

}  // namespace mcplex
