"""Measure known scroll offsets and compare exported PNG pixels to one tall render."""
from pathlib import Path
from io import BytesIO
import json
import os
import sys
import tempfile

from PIL import Image
from playwright.sync_api import sync_playwright, Error

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "docs/index.html").as_uri()
FIXTURE = (ROOT / "tests/fixture.html").as_uri()


def launch(p):
    if os.getenv("SPLICE_BROWSER") == "webkit":
        return p.webkit.launch()
    try:
        return p.chromium.launch()
    except Error:
        return p.chromium.launch(channel="chrome")


def new_page(browser, url=APP):
    page = browser.new_page(viewport={"width": 1250, "height": 860}, accept_downloads=True)
    page.set_default_timeout(7000)
    page.goto(url)
    return page


def load(page, paths):
    page.set_input_files("#files", paths)
    page.wait_for_selector("#busy", state="hidden")
    page.wait_for_selector(".item")


def download(page, fmt, path):
    page.click("#export")
    page.select_option("#format", fmt)
    with page.expect_download() as info:
        page.click("#download")
    info.value.save_as(path)
    page.wait_for_selector("#busy", state="hidden")


def run(browser, directory, mode, width, height, offsets, kind="png", start=0):
    ref = new_page(browser, FIXTURE + "#" + mode)
    files = []
    for i, shift in enumerate(offsets):
        ref.set_viewport_size({"width":width, "height":height})
        actual = ref.evaluate("y=>{window.scrollTo(0,y);return scrollY}", shift + start)
        assert actual == shift + start
        path = directory / f"{i}.{kind}"
        ref.screenshot(path=path, **({"quality":84} if kind=="jpeg" else {}))
        files.append(path)
    ref.set_viewport_size({"width":width, "height":height+offsets[-1]})
    ref.evaluate("y=>window.scrollTo(0,y)",start)
    truth = Image.open(BytesIO(ref.screenshot()))
    ref.close()
    page = new_page(browser)
    load(page, files)
    expected = [b-a for a,b in zip(offsets,offsets[1:])]
    result = page.evaluate("joins.map(j=>({shift:j.shift,state:j.state}))")
    detected = [j["shift"] for j in result]
    download(page,"png", directory / "stitched.png")
    with Image.open(directory / "stitched.png") as actual:
        identical = actual.size == truth.size and actual.mode == truth.mode and actual.tobytes() == truth.tobytes()
        max_delta = None
        if kind == "png" and actual.size == truth.size and actual.mode == truth.mode:
            max_delta = 0 if identical else max(abs(a-b) for a,b in zip(actual.tobytes(),truth.tobytes()))
    page.close()
    return dict(mode=mode, viewport=[width,height], encoding=kind, start=start, expected=expected,
                detected=detected, states=[j["state"] for j in result],
                exactPixels=identical if kind=="png" else None, maxChannelDifference=max_delta)


def non_overlapping(browser, directory):
    rows = []
    for mode in ["chat", "dark", "cards"]:
        for w,h in [(390,844),(1280,820)]:
            ref=new_page(browser, FIXTURE+"#"+mode)
            ref.set_viewport_size({"width":w,"height":h})
            files=[]
            offsets=[0,1600,3130,350]
            for i,shift in enumerate(offsets):
                assert ref.evaluate("y=>{scrollTo(0,y);return scrollY}",shift)==shift
                path=directory/f"disjoint-{i}.png"
                ref.screenshot(path=path)
                files.append(path)
            ref.close()
            page=new_page(browser)
            load(page,files)
            states=page.evaluate("joins.map(j=>[j.state,j.top+j.bottom])")
            page.close()
            rows.append(dict(mode=mode,viewport=[w,h],offsets=offsets,results=states))
    return rows


def main():
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        browser=launch(p)
        rows=[]
        for mode in ["chat","dark","cards"]:
            for w,h,shifts in [(390,844,[0,415,888,1401]),(768,980,[0,514,1017,1550]),(1280,820,[0,381,809,1238])]:
                for fmt in ["png","jpeg"]:
                    row=run(browser,Path(tmp),mode,w,h,shifts,fmt)
                    rows.append(row)
                    print(mode,w,fmt,row["detected"],row["exactPixels"],flush=True)
        good=sum(a==b for row in rows for a,b in zip(row["expected"],row["detected"]))
        exact=sum(r["exactPixels"] is True for r in rows)
        print("Exact offsets",good,"/ 54. Pixel-identical PNGs",exact,"/ 9.")
        controls=non_overlapping(browser,Path(tmp))
        kept=sum(trim==0 for row in controls for _,trim in row["results"])
        print("Disjoint pairs kept intact",kept,"/ 18.")
        if "--record" in sys.argv:
            data=dict(browser=browser.version,correctOffsets=good,exactPng=exact,runs=rows,
                      disjointIntact=kept,disjointControls=controls)
            (ROOT/"docs/benchmark.json").write_text(json.dumps(data,indent=2)+"\n",encoding="utf8",newline="\n")
        browser.close()
        if "--strict" in sys.argv:
            assert good==54 and kept==18


if __name__=="__main__":
    main()
