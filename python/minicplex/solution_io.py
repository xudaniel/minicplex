"""把求解结果写成 CPLEX 风格的 .sol 文件或 JSON。"""
from __future__ import annotations

import math
from typing import List

from .model import Constraint, Model, Sense
from .solver import Result, Status


def _xml_escape(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def _json_escape(s: str) -> str:
    return (s.replace("\\", "\\\\").replace('"', '\\"')
            .replace("\n", "\\n").replace("\r", "\\r").replace("\t", "\\t"))


def _num(v: float) -> str:
    if math.isnan(v):
        return "null"
    if math.isinf(v):
        return "1e30" if v > 0 else "-1e30"
    if v == math.floor(v) and abs(v) < 1e15:
        return str(int(v))
    return "%.16g" % v


def _status_sol(s: Status) -> str:
    return {
        Status.OPTIMAL: "optimal",
        Status.INFEASIBLE: "infeasible",
        Status.UNBOUNDED: "unbounded",
        Status.INFEASIBLE_OR_UNBOUNDED: "infeasibleOrUnbounded",
        Status.NODE_LIMIT: "abortLimit",
        Status.TIME_LIMIT: "abortTimeLim",
        Status.ITERATION_LIMIT: "abortIterationLimit",
    }.get(s, "unknown")


def _activity(c: Constraint, x: List[float]) -> float:
    a = 0.0
    for k, v in c.coefs.items():
        a += v * x[k]
    return a


def to_sol(model: Model, result: Result, problem_name: str) -> str:
    out = ['<?xml version="1.0" encoding="UTF-8"?>\n', '<CPLEXSolution version="1.2">\n']
    out.append(
        ' <header problemName="%s" solutionName="incumbent" objectiveValue="%s"'
        ' solutionStatusString="%s" solutionStatusValue="%d" primalFeasible="%d"'
        ' simplexIterations="%d" nodes="%d"/>\n' % (
            _xml_escape(problem_name),
            _num(result.objective) if result.has_solution else "0",
            _status_sol(result.status),
            1 if result.status == Status.OPTIMAL else 0,
            1 if result.has_solution else 0,
            result.lp_iterations, result.nodes))
    if result.has_solution:
        out.append(" <linearConstraints>\n")
        for i, c in enumerate(model.constraints):
            act = _activity(c, result.x)
            lo, hi = c.bounds()
            slack = act - lo if c.sense == Sense.GE else hi - act
            out.append('  <constraint name="%s" index="%d" slack="%s"/>\n' % (
                _xml_escape(c.name), i, _num(slack)))
        out.append(" </linearConstraints>\n <variables>\n")
        for j, vi in enumerate(model.vars):
            v = result.x[j]
            if abs(v) < 1e-12:
                v = 0.0
            out.append('  <variable name="%s" index="%d" value="%s"/>\n' % (
                _xml_escape(vi.name), j, _num(v)))
        out.append(" </variables>\n")
        if result.duals:
            out.append(' <linearConstraints duals="1">\n')
            for i, c in enumerate(model.constraints):
                out.append('  <constraint name="%s" index="%d" dual="%s"/>\n' % (
                    _xml_escape(c.name), i, _num(result.duals[i])))
            out.append(" </linearConstraints>\n")
    out.append("</CPLEXSolution>\n")
    return "".join(out)


def to_json(model: Model, result: Result, problem_name: str) -> str:
    out = ["{\n"]
    out.append('  "problem": "%s",\n' % _json_escape(problem_name))
    out.append('  "status": "%s",\n' % str(result.status))
    out.append('  "hasSolution": %s,\n' % ("true" if result.has_solution else "false"))
    out.append('  "objective": %s,\n' % (_num(result.objective) if result.has_solution else "null"))
    out.append('  "bestBound": %s,\n' % (_num(result.best_bound) if result.has_solution else "null"))
    out.append('  "gap": %s,\n' % (_num(result.gap) if result.has_solution else "null"))
    out.append('  "nodes": %d,\n' % result.nodes)
    out.append('  "iterations": %d,\n' % result.lp_iterations)
    out.append('  "cuts": %d,\n' % result.cuts)
    out.append('  "variables": [')
    if result.has_solution:
        out.append("\n")
        n = model.num_vars
        for j, vi in enumerate(model.vars):
            v = result.x[j]
            if abs(v) < 1e-12:
                v = 0.0
            out.append('    {"name": "%s", "value": %s}' % (_json_escape(vi.name), _num(v)))
            out.append(",\n" if j + 1 < n else "\n")
        out.append("  ")
    out.append("],\n")
    out.append('  "constraints": [')
    if result.has_solution:
        out.append("\n")
        n = model.num_constrs
        for i, c in enumerate(model.constraints):
            out.append('    {"name": "%s", "activity": %s' % (_json_escape(c.name), _num(_activity(c, result.x))))
            if result.duals:
                out.append(', "dual": %s' % _num(result.duals[i]))
            out.append("}")
            out.append(",\n" if i + 1 < n else "\n")
        out.append("  ")
    out.append("]\n}\n")
    return "".join(out)
