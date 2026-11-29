"""End-to-end test of the solver visualizer in a real browser.

    python3 viz/make_site.py --out _site            # after python/tutorial/make_web.py has put Pyodide in _site
    (cd _site && python3 -m http.server 8765 &)
    python3 viz/test_viz.py http://localhost:8765/viz/

For every example model: solve it in the page, check the result against presets.json, step to the end, and check
that the tree has one circle per node and that the English trace has no untranslated (Chinese) line left.
Then: the Chinese page, a model with a syntax error, keyboard stepping, and the phone layout.
Set CHROMIUM=/path/to/chrome to use a browser other than Playwright's own.
"""
import json
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "presets.json"), encoding="utf-8") as f:
    PRESETS = json.load(f)
CJK = re.compile(r"[一-鿿]")
fails = []


def check(ok, msg):
    print(("  ok   " if ok else "  FAIL ") + msg)
    if not ok:
        fails.append(msg)


def fmt(v):
    r = round(v * 1e4) / 1e4
    return str(int(r)) if r == int(r) else str(r)


def solve_preset(page, pid):
    before = page.evaluate("document.body.dataset.solved || '0'")
    page.select_option("#preset", pid)
    page.wait_for_function(f"(document.body.dataset.solved || '0') !== '{before}'", timeout=60000)


with sync_playwright() as p:
    exe = os.environ.get("CHROMIUM")
    b = p.chromium.launch(**({"executable_path": exe} if exe else {}))
    page = b.new_page(viewport={"width": 1366, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    t0 = time.time()
    page.goto(BASE + "?lang=en&model=" + PRESETS[0]["id"])
    page.wait_for_function("document.body.dataset.solved", timeout=180000)
    print(f"Python ready and first model solved in {time.time() - t0:.1f}s")

    for pr in PRESETS:
        print(pr["id"])
        if pr["id"] != PRESETS[0]["id"]:
            solve_preset(page, pr["id"])
        e = pr["expect"]
        summary = page.inner_text("#summary")
        check(f"\n{e['nodes']}" in summary.replace("\t", "\n") or f" {e['nodes']}" in summary, f"summary shows {e['nodes']} nodes")
        if "objective" in e:
            check(fmt(e["objective"]) in summary, f"summary shows objective {fmt(e['objective'])}")
        page.keyboard.press("End")
        counter = page.inner_text("#counter")
        a, z = counter.split(" / ")
        check(a == z and int(z) > 2, f"End jumps to the last step ({counter})")
        now = page.inner_text("#now")
        check(now.startswith("Done") and ("optimal" in now or "infeasible" in now), f"last step says it is finished: {now[:60]!r}")
        n_circles = page.locator("#tree .node").count()
        check(n_circles == e["nodes"], f"tree has {n_circles} nodes (expected {e['nodes']})")
        lines = page.locator("#log li").all_inner_texts()
        left = [s for s in lines if CJK.search(s)]
        check(not left, f"all {len(lines)} trace lines are in English" + (f"; untranslated: {left[0]!r}" if left else ""))
        check(page.locator("#plot svg").count() == 1, "the left panel has a drawing")
        page.keyboard.press("Home")
        check(page.inner_text("#counter").startswith("0 /"), "Home goes back to the start")
        for _ in range(3):
            page.keyboard.press("ArrowRight")
        check(page.inner_text("#counter").startswith("3 /"), "arrow keys step forward")

    print("next node button")
    solve_preset(page, "workshop")
    page.click("#next-node")
    check("Node 1" in page.inner_text("#now"), "Next node jumps to node 1")
    page.click("#next-node")
    check("Node 2" in page.inner_text("#now"), "and then to node 2")
    page.locator("#tree .node").first.click()
    check("Node 1" in page.inner_text("#now"), "clicking a tree node jumps to it")

    print("syntax error")
    page.click("#editor-box summary")
    page.fill("#lp", "Maximize\n obj: 2 x +\nEnd\n")
    page.click("#solve")
    page.wait_for_function("document.getElementById('status').classList.contains('err')", timeout=30000)
    check("Could not read the model" in page.inner_text("#status"), "a broken model gives a readable error")

    print("Chinese page")
    page.click("#lang")
    check(page.inner_text("h1") == "看求解器怎么想", "the language button switches to Chinese")
    solve_preset(page, "bakery-bb")
    page.keyboard.press("End")
    check(page.inner_text("#now").startswith("完成"), "Chinese narration at the end")
    check(any(CJK.search(s) for s in page.locator("#log li").all_inner_texts()), "Chinese trace shown as the solver prints it")
    page.click("#lang")
    check(page.inner_text("h1") == "Watch a solver think", "and back to English")

    print("phone layout")
    phone = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
    phone.on("pageerror", lambda e: errors.append(str(e)))
    phone.goto(BASE + "?model=workshop")
    phone.wait_for_function("document.body.dataset.solved", timeout=180000)
    width = phone.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    check(width[0] <= width[1], f"no sideways scrolling on a phone ({width})")
    order = phone.evaluate("[document.querySelector('.stage').getBoundingClientRect().top, document.querySelector('.opts').getBoundingClientRect().top]")
    check(order[0] < order[1], "on a phone the animation comes before the settings")

    check(not errors, "no errors in the browser console" + (f": {errors[:3]}" if errors else ""))
    b.close()

print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'all passed'}")
sys.exit(1 if fails else 0)
