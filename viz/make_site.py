#!/usr/bin/env python3
"""Build the solver visualizer into a static site folder.

    python3 viz/make_site.py --out _site                 # writes _site/viz/
    python3 viz/make_site.py --out _site --pyodide DIR   # also copies Pyodide to _site/python/pyodide/ (for local preview)

The page loads Pyodide from ../python/pyodide/ (the copy the Python course already publishes), falling back to CDNs,
so it uses the same Pyodide version as the course. The solver's Python sources and viz/recorder.py go into
viz/py/bundle.json, read by the worker.

Local preview of the whole site:

    python3 python/tutorial/make_web.py --out /tmp/site --pyodide /path/to/pyodide/package
    python3 viz/make_site.py --out /tmp/site
    (cd /tmp/site && python3 -m http.server 8000)      # open http://localhost:8000/viz/
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import shutil

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent
SOLVER = ["__init__.py", "cuts.py", "fmt.py", "jmath.py", "lp_engine.py", "lp_reader.py", "model.py", "model_io.py",
          "mps_reader.py", "presolve.py", "solution_io.py", "solver.py"]
PAGE = ["index.html", "app.js", "app.css", "presets.json"]
PYODIDE_FILES = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]


def pyodide_version() -> str:
    """The version the Python course pins (python/tutorial/web/worker.mjs), so both share one copy."""
    src = (REPO / "python" / "tutorial" / "web" / "worker.mjs").read_text(encoding="utf-8")
    return re.search(r'const VERSION = "([^"]+)"', src).group(1)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", default=str(HERE / "_site"), help="site folder; the page goes into OUT/viz/")
    ap.add_argument("--pyodide", help="unpacked pyodide npm package to copy into OUT/python/pyodide/")
    args = ap.parse_args()
    out = pathlib.Path(args.out)
    dst = out / "viz"
    if dst.exists():
        shutil.rmtree(dst)
    (dst / "py").mkdir(parents=True)
    for name in PAGE:
        shutil.copy(HERE / name, dst / name)
    version = pyodide_version()
    worker = (HERE / "worker.mjs").read_text(encoding="utf-8").replace("__PYODIDE_VERSION__", version)
    (dst / "worker.mjs").write_text(worker, encoding="utf-8")
    bundle = {f"minicplex/{n}": (REPO / "python" / "minicplex" / n).read_text(encoding="utf-8") for n in SOLVER}
    bundle["recorder.py"] = (HERE / "recorder.py").read_text(encoding="utf-8")
    (dst / "py" / "bundle.json").write_text(json.dumps(bundle, ensure_ascii=False), encoding="utf-8")
    if args.pyodide:
        pdst = out / "python" / "pyodide"
        pdst.mkdir(parents=True, exist_ok=True)
        for name in PYODIDE_FILES:
            shutil.copy(pathlib.Path(args.pyodide) / name, pdst / name)
    size = sum(p.stat().st_size for p in dst.rglob("*") if p.is_file())
    print(f"visualizer built: {dst} ({size / 1e3:.0f} kB, Pyodide {version})")


if __name__ == "__main__":
    main()
