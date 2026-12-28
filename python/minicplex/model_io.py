"""按扩展名（或指定格式）读取 .lp / .mps 模型。"""
from .lp_reader import read_file as read_lp_file
from .model import Model
from .mps_reader import read_file as read_mps_file


def read_model_file(path: str, format: str = "auto") -> Model:
    fmt = format.lower()
    if fmt == "mps":
        return read_mps_file(path)
    if fmt == "lp":
        return read_lp_file(path)
    if path.lower().endswith(".mps"):
        return read_mps_file(path)
    return read_lp_file(path)
