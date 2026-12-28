"""读取 MPS 线性 / 混合整数规划格式。

支持自由格式和固定列格式：NAME、可选的 OBJSENSE / OBJNAME、ROWS、COLUMNS
（含 INTORG / INTEND 整数标记）、RHS、RANGES、BOUNDS、ENDATA。
逐行移植自 Java 版 MpsReader.java。
"""
from __future__ import annotations

from typing import Dict, List, Tuple

from .model import INF, Constraint, Model, ObjSense, Sense, VarType


class MpsParseError(ValueError):
    """MPS 文件格式错误。"""


def read_string(text: str) -> Model:
    return _Reader().parse(text)


def read_file(path: str) -> Model:
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except OSError:
        raise MpsParseError(f"cannot open file: {path}") from None
    return read_string(text)


def _fail(line: int, msg: str) -> "None":
    raise MpsParseError(f"MPS parse error (line {line}): {msg}")


def _unquote(s: str) -> str:
    if len(s) >= 2 and ((s[0] == "'" and s[-1] == "'") or (s[0] == '"' and s[-1] == '"')):
        return s[1:-1]
    return s


def _parse_num(s: str, line: int) -> float:
    try:
        return float(s)
    except ValueError:
        _fail(line, f"expected a number, got '{s}'")
        raise  # unreachable


def _field(line: str, a: int, b: int) -> str:
    """固定 MPS 列（1 起）：2-3, 5-12, 15-22, 25-36, 40-47, 50-61。"""
    if len(line) < a:
        return ""
    return line[a - 1:min(b, len(line))].strip()


def _tokenize(line: str) -> List[str]:
    return [_unquote(w) for w in line.split()]


_SECTIONS = {
    "NAME": "NAME", "OBJSENSE": "OBJSENSE", "OBJNAME": "OBJNAME", "ROWS": "ROWS",
    "COLUMNS": "COLUMNS", "RHS": "RHS", "RANGES": "RANGES", "BOUNDS": "BOUNDS", "ENDATA": "END",
}


class _Reader:
    def __init__(self) -> None:
        self.sec = ""
        self.obj_name_wanted = ""
        self.obj_sense = ObjSense.MINIMIZE
        self.rows: List[Tuple[str, str]] = []
        self.row_index: Dict[str, int] = {}
        self.col_names: List[str] = []
        self.col_index: Dict[str, int] = {}
        self.integer: List[bool] = []
        self.cols: List[Dict[int, float]] = []
        self.rhs: Dict[int, float] = {}
        self.ranges: Dict[int, float] = {}
        self.lb: List[float] = []
        self.ub: List[float] = []
        self.lb_set: List[bool] = []
        self.ub_set: List[bool] = []
        self.in_integer = False
        self.rhs_name = self.range_name = self.bound_name = ""

    def parse(self, text: str) -> Model:
        for i, raw in enumerate(text.split("\n")):
            line_no = i + 1
            if raw.endswith("\r"):
                raw = raw[:-1]
            if not raw or raw[0] == "*":
                continue
            header = not raw[0].isspace()
            tok = _tokenize(raw)
            if not tok:
                continue
            if header:
                s = _SECTIONS.get(tok[0].upper())
                if s is None:
                    _fail(line_no, f"unknown section '{tok[0]}'")
                self.sec = s or ""
                if s == "OBJSENSE" and len(tok) >= 2:
                    self.set_obj_sense(tok[1], line_no)
                if s == "OBJNAME" and len(tok) >= 2:
                    self.obj_name_wanted = tok[1]
                if s == "END":
                    break
                continue
            if self.sec == "OBJSENSE":
                self.set_obj_sense(tok[0], line_no)
            elif self.sec == "OBJNAME":
                self.obj_name_wanted = tok[0]
            elif self.sec == "ROWS":
                self.parse_row(raw, tok, line_no)
            elif self.sec == "COLUMNS":
                self.parse_column(raw, tok, line_no)
            elif self.sec == "RHS":
                self.parse_rhs_like(raw, tok, line_no, False)
            elif self.sec == "RANGES":
                self.parse_rhs_like(raw, tok, line_no, True)
            elif self.sec == "BOUNDS":
                self.parse_bound(raw, tok, line_no)
            elif self.sec == "NAME":
                pass
            else:
                _fail(line_no, "data line outside a section")
        return self.build()

    def set_obj_sense(self, w: str, line: int) -> None:
        u = w.upper()
        if u in ("MAX", "MAXIMIZE", "MAXIMISE"):
            self.obj_sense = ObjSense.MAXIMIZE
        elif u in ("MIN", "MINIMIZE", "MINIMISE"):
            self.obj_sense = ObjSense.MINIMIZE
        else:
            _fail(line, "OBJSENSE must be MIN or MAX")

    def ensure_col(self, name: str) -> int:
        j = self.col_index.get(name)
        if j is not None:
            return j
        j = len(self.col_names)
        self.col_index[name] = j
        self.col_names.append(name)
        self.integer.append(self.in_integer)
        self.cols.append({})
        self.lb.append(0.0)
        self.ub.append(INF)
        self.lb_set.append(False)
        self.ub_set.append(False)
        return j

    def add_coef(self, j: int, row: str, v: float, line: int) -> None:
        r = self.row_index.get(row)
        if r is None:
            _fail(line, f"unknown row '{row}'")
            return
        self.cols[j][r] = self.cols[j].get(r, 0.0) + v

    def parse_row(self, raw: str, tok: List[str], line: int) -> None:
        if len(tok) >= 2:
            typ, name = tok[0], tok[1]
        else:
            typ, name = _field(raw, 2, 3), _field(raw, 5, 12)
        if not typ or not name:
            _fail(line, "ROWS entry needs a type and a name")
        t = typ[0].upper()
        if t not in "NLGE":
            _fail(line, f"unknown row type '{typ}'")
        if name in self.row_index:
            _fail(line, f"duplicate row '{name}'")
        self.row_index[name] = len(self.rows)
        self.rows.append((t, name))

    def parse_column(self, raw: str, tok: List[str], line: int) -> None:
        if len(tok) >= 3 and tok[1].upper() == "MARKER":
            m = tok[2].upper()
            if m == "INTORG":
                self.in_integer = True
            elif m == "INTEND":
                self.in_integer = False
            else:
                _fail(line, f"unknown MARKER '{tok[2]}'")
            return
        two = False
        r2, v2 = "", 0.0
        if len(tok) in (3, 5):
            col, r1, v1 = tok[0], tok[1], _parse_num(tok[2], line)
            if len(tok) == 5:
                r2, v2, two = tok[3], _parse_num(tok[4], line), True
        else:
            col, r1 = _field(raw, 5, 12), _field(raw, 15, 22)
            f4, r2, f6 = _field(raw, 25, 36), _field(raw, 40, 47), _field(raw, 50, 61)
            if not col or not r1 or not f4:
                _fail(line, "bad COLUMNS line")
            v1 = _parse_num(f4, line)
            if r2 and f6:
                v2, two = _parse_num(f6, line), True
        j = self.ensure_col(col)
        self.add_coef(j, r1, v1, line)
        if two:
            self.add_coef(j, r2, v2, line)

    def parse_rhs_like(self, raw: str, tok: List[str], line: int, is_range: bool) -> None:
        two = False
        r2, v2 = "", 0.0
        if len(tok) in (3, 5):
            set_, r1, v1 = tok[0], tok[1], _parse_num(tok[2], line)
            if len(tok) == 5:
                r2, v2, two = tok[3], _parse_num(tok[4], line), True
        else:
            set_, r1 = _field(raw, 5, 12), _field(raw, 15, 22)
            f4, r2, f6 = _field(raw, 25, 36), _field(raw, 40, 47), _field(raw, 50, 61)
            if not r1 or not f4:
                _fail(line, "bad RANGES line" if is_range else "bad RHS line")
            v1 = _parse_num(f4, line)
            if r2 and f6:
                v2, two = _parse_num(f6, line), True
        if is_range:
            if not self.range_name:
                self.range_name = set_
            if set_ and set_ != self.range_name:
                return
        else:
            if not self.rhs_name:
                self.rhs_name = set_
            if set_ and set_ != self.rhs_name:
                return
        self._apply_rhs(r1, v1, line, is_range)
        if two:
            self._apply_rhs(r2, v2, line, is_range)

    def _apply_rhs(self, row: str, v: float, line: int, is_range: bool) -> None:
        r = self.row_index.get(row)
        if r is None:
            _fail(line, f"unknown row '{row}'")
            return
        (self.ranges if is_range else self.rhs)[r] = v

    def parse_bound(self, raw: str, tok: List[str], line: int) -> None:
        val = ""
        if len(tok) >= 3:
            typ, set_, col = tok[0], tok[1], tok[2]
            if len(tok) >= 4:
                val = tok[3]
        else:
            typ, set_, col, val = _field(raw, 2, 3), _field(raw, 5, 12), _field(raw, 15, 22), _field(raw, 25, 36)
        if not typ or not col:
            _fail(line, "bad BOUNDS line")
        if not self.bound_name:
            self.bound_name = set_
        if set_ and set_ != self.bound_name:
            return
        j = self.ensure_col(col)
        t = typ.upper()

        def need() -> float:
            if not val:
                _fail(line, f"{t} bound needs a value")
            return _parse_num(val, line)

        if t == "LO":
            self.lb[j], self.lb_set[j] = need(), True
        elif t == "UP":
            self.ub[j], self.ub_set[j] = need(), True
        elif t == "FX":
            v = need()
            self.lb[j] = self.ub[j] = v
            self.lb_set[j] = self.ub_set[j] = True
        elif t == "FR":
            self.lb[j], self.ub[j] = -INF, INF
            self.lb_set[j] = self.ub_set[j] = True
        elif t == "MI":
            self.lb[j], self.lb_set[j] = -INF, True
        elif t == "PL":
            self.ub[j], self.ub_set[j] = INF, True
        elif t == "BV":
            self.integer[j] = True
            self.lb[j], self.ub[j] = 0.0, 1.0
            self.lb_set[j] = self.ub_set[j] = True
        elif t == "LI":
            self.integer[j] = True
            self.lb[j], self.lb_set[j] = need(), True
        elif t == "UI":
            self.integer[j] = True
            self.ub[j], self.ub_set[j] = need(), True
        else:
            _fail(line, f"unsupported bound type '{typ}'")

    def build(self) -> Model:
        if not self.rows:
            raise MpsParseError("MPS parse error: no ROWS section")
        obj = -1
        if self.obj_name_wanted:
            if self.obj_name_wanted not in self.row_index:
                raise MpsParseError("MPS parse error: OBJNAME row not found")
            obj = self.row_index[self.obj_name_wanted]
        else:
            for i, (t, _) in enumerate(self.rows):
                if t == "N":
                    obj = i
                    break
        if obj < 0:
            raise MpsParseError("MPS parse error: no objective (N) row")

        M = Model()
        M.obj_sense = self.obj_sense
        M.obj_name = self.rows[obj][1]
        for j, name in enumerate(self.col_names):
            lo, hi = self.lb[j], self.ub[j]
            if self.ub_set[j] and not self.lb_set[j] and hi < 0.0:
                lo = -INF
            ty = VarType.INTEGER if self.integer[j] else VarType.CONTINUOUS
            if ty == VarType.INTEGER and lo == 0.0 and hi == 1.0:
                ty = VarType.BINARY
            M.add_var(lo, hi, ty, name)
        for j in range(len(self.col_names)):
            v = self.cols[j].get(obj)
            if v is not None and v != 0.0:
                M.objective.terms[j] = v
        if obj in self.rhs:
            M.objective.constant = -self.rhs[obj]

        for i, (t, name) in enumerate(self.rows):
            if i == obj or t == "N":
                continue
            c = Constraint()
            c.name = name
            for j in range(len(self.col_names)):
                v = self.cols[j].get(i)
                if v is not None and v != 0.0:
                    c.coefs[j] = v
            c.coefs = dict(sorted(c.coefs.items()))
            b = self.rhs.get(i, 0.0)
            has_range = i in self.ranges
            r = self.ranges[i] if has_range else 0.0
            if not has_range:
                c.sense = Sense.LE if t == "L" else Sense.GE if t == "G" else Sense.EQ
                c.rhs = b
            else:
                if t == "L":
                    hi, lo = b, b - abs(r)
                elif t == "G":
                    lo, hi = b, b + abs(r)
                elif r >= 0:
                    lo, hi = b, b + r
                else:
                    lo, hi = b + r, b
                if lo == hi:
                    c.sense, c.rhs = Sense.EQ, lo
                else:
                    c.sense, c.rhs, c.rhs_hi = Sense.RANGE, lo, hi
            M.add_constr(c, name)
        return M
