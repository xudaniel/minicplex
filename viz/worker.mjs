// Runs the Python solver (Pyodide) in a Web Worker, so the page never freezes while it loads or solves.
// make_site.py fills in the Pyodide version (the same one the Python course uses) and the solver sources (py/bundle.json).
const VERSION = "__PYODIDE_VERSION__";
const SOURCES = [
  "../python/pyodide/",   // the copy published with the site (works where CDNs are blocked)
  `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`,
  `https://fastly.jsdelivr.net/npm/pyodide@${VERSION}/`,
  `https://unpkg.com/pyodide@${VERSION}/`,
];

let pyodide = null;

async function boot() {
  let lastError = null;
  for (const base of SOURCES) {
    try {
      const url = new URL(base, self.location.href).href;
      const { loadPyodide } = await import(url + "pyodide.mjs");
      pyodide = await loadPyodide({ indexURL: url });
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!pyodide) throw lastError || new Error("Pyodide failed to load");
  const bundle = await (await fetch(new URL("py/bundle.json", self.location.href))).json();
  for (const [path, text] of Object.entries(bundle)) {
    const full = "/viz/" + path;
    pyodide.FS.mkdirTree(full.slice(0, full.lastIndexOf("/")));
    pyodide.FS.writeFile(full, text);
  }
  pyodide.runPython(`
import sys
sys.path.insert(0, "/viz")
sys.dont_write_bytecode = True
from recorder import record_json
from minicplex import LpParseError
`);
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type === "boot") {
      await boot();
      postMessage({ type: "ready" });
    } else if (msg.type === "solve") {
      const o = msg.opts;
      pyodide.globals.set("_lp", msg.lp);
      const json = pyodide.runPython(`
try:
    _out = record_json(_lp, presolve=${o.presolve ? "True" : "False"}, cuts=${o.cuts ? "True" : "False"},
                       branching=${JSON.stringify(o.branching)}, relax=${o.relax ? "True" : "False"})
except LpParseError as e:
    import json
    _out = json.dumps({"error": str(e)}, ensure_ascii=False)
_out
`);
      postMessage({ type: "result", id: msg.id, json });
    }
  } catch (e) {
    postMessage({ type: "error", id: msg.id, message: String(e && e.message ? e.message : e) });
  }
};
