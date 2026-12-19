"""End-to-end UI, privacy and output checks for a freshly built file or published site."""
import os
import tempfile
import unittest
import zipfile
from io import BytesIO
from pathlib import Path

from PIL import Image
from pypdf import PdfReader
from playwright.sync_api import sync_playwright
from benchmark import APP, FIXTURE, download, launch, load

URL = os.getenv("SPLICE_URL", APP)


class ScrollSplice(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = sync_playwright().start()
        cls.browser = launch(cls.p)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.p.stop()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.page = self.browser.new_page(viewport={"width":1320,"height":860},accept_downloads=True)
        self.addCleanup(self.page.close)
        self.page.set_default_timeout(5000)
        self.errors = []
        self.requests = []
        self.page.on("pageerror",lambda err:self.errors.append(str(err)))
        self.page.on("request",lambda req:self.requests.append(req.url) if req.url.startswith("http") else None)
        self.page.goto(URL+"#en")
        self.page.wait_for_selector("#sample")
        self.requests.clear()

    def tearDown(self):
        self.assertEqual(self.errors,[])
        self.assertEqual(self.requests,[])

    def sample(self):
        self.page.click("#sample")
        self.page.wait_for_selector("#busy",state="hidden")
        self.assertEqual(self.page.evaluate("[W,H]"),[600,1848])
        self.assertEqual(self.page.evaluate("joins.map(j=>j.shift)"),[486,522])

    def fixture(self):
        source=self.browser.new_page(viewport={"width":390,"height":844})
        source.goto(FIXTURE)
        path=self.tmp/"private-output-12345.png"
        source.screenshot(path=path)
        source.close()
        return path

    def test_split_png_preserves_every_pixel(self):
        self.sample()
        page=self.page
        page.click("#export")
        page.select_option("#format","zip")
        page.select_option("#ratio","1")
        self.assertGreater(page.locator(".page").count(),2)
        page.click("#close")
        download(page,"png",self.tmp/"one.png")
        download(page,"zip",self.tmp/"many.zip")
        with zipfile.ZipFile(self.tmp/"many.zip") as z:
            self.assertIsNone(z.testzip())
            pieces=[Image.open(BytesIO(z.read(name))) for name in z.namelist()]
            self.assertTrue(all(im.width==600 and im.height<=800 for im in pieces))
            with Image.open(self.tmp/"one.png") as full:
                self.assertEqual(b"".join(im.tobytes() for im in pieces),full.tobytes())

    def test_cover_undo_pdf_and_png(self):
        self.sample()
        page=self.page
        page.click("#maskTab")
        rect=page.locator("#masks").bounding_box()
        page.mouse.move(rect["x"]+42,rect["y"]+56)
        page.mouse.down()
        page.mouse.move(rect["x"]+280,rect["y"]+240)
        page.mouse.up()
        self.assertEqual(page.locator("#masks div").count(),1)
        page.click("#undo")
        self.assertEqual(page.locator("#masks div").count(),0)
        page.click("#redo")
        page.click("#cropTab")
        self.assertTrue(page.locator('#panel input').first.is_disabled())
        download(page,"png",self.tmp/"masked.png")
        with Image.open(self.tmp/"masked.png") as img:
            self.assertEqual(img.getpixel((110,120))[:3],(16,17,26))
        download(page,"pdf",self.tmp/"masked.pdf")
        pdf=PdfReader(self.tmp/"masked.pdf",strict=True)
        self.assertGreater(len(pdf.pages),1)
        self.assertEqual(pdf.pages[0].extract_text(),"")
        bitmap=pdf.pages[0].images[0].image
        self.assertLess(max(bitmap.getpixel((110,120))[:3]),34)
        self.assertEqual(sum(pg.images[0].image.height for pg in pdf.pages),1848)

    def test_offline_copy_has_no_imported_content(self):
        path=self.fixture()
        page=self.page
        load(page,[path])
        with page.expect_download() as info:
            page.click("#offline")
        portable=self.tmp/"saved.html"
        info.value.save_as(portable)
        html=portable.read_text(encoding="utf-8")
        self.assertNotIn(path.name,html)
        self.assertNotIn("data:image/png;base64,",html)
        page.context.set_offline(True)
        page.goto(portable.as_uri())
        self.assertEqual(page.locator(".item").count(),0)
        self.sample()

    def test_duplicate_fallback_and_manual_trim(self):
        path=self.fixture()
        load(self.page,[path,path])
        p=self.page
        self.assertEqual(p.evaluate("[joins[0].state,H]"),["duplicate",1688])
        number=p.locator('#panel input[type="number"]').first
        number.fill("41")
        number.press("Enter")
        number.blur()
        self.assertEqual(p.evaluate("H"),1647)
        p.click("#undo")
        self.assertEqual(p.evaluate("H"),1688)

    def test_cropping_reorder_and_stacking(self):
        self.sample()
        p=self.page
        p.click("#stack")
        p.wait_for_selector("#busy",state="hidden")
        self.assertEqual(p.evaluate("H"),2520)
        p.click("#reverse")
        p.wait_for_selector("#busy",state="hidden")
        self.assertEqual(p.evaluate("shots[0].name"),"Fuji-03.png")
        p.click("#reverse")
        p.wait_for_selector("#busy",state="hidden")
        p.click("#cropTab")
        p.locator('#panel input[type="number"]').nth(2).fill("20")
        p.click("#cropTab")
        self.assertEqual(p.evaluate("[W,H]"),[580,1848])
        p.click("#undo")
        self.assertEqual(p.evaluate("W"),600)

    def test_mobile_and_chinese(self):
        p=self.page
        p.click("#lang")
        self.assertEqual(p.locator("html").get_attribute("lang"),"zh-CN")
        for w in [320,390,768,820,1024,1440]:
            p.set_viewport_size({"width":w,"height":830})
            self.assertTrue(p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        p.set_viewport_size({"width":390,"height":844})
        self.sample()
        for w in [320,390,768,820,1024,1440]:
            p.set_viewport_size({"width":w,"height":830})
            self.assertTrue(p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
            for el in ["joinTab","cropTab","maskTab"]:
                p.click("#"+el)
                self.assertTrue(p.locator("#export").is_visible())

    def test_paste_and_invalid_file(self):
        p=self.page
        p.set_input_files("#files",{"name":"test.svg","mimeType":"image/svg+xml","buffer":b"<svg/>"})
        p.wait_for_selector("#toast")
        self.assertTrue(p.locator("#home").is_visible())
        p.evaluate("""async () => {
          const cv=makeSample()[0], blob=await new Promise(r=>cv.toBlob(r));
          const dt=new DataTransfer();
          dt.items.add(new File([blob],'pasted.png',{type:'image/png'}));
          document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt}));
        }""")
        p.wait_for_selector(".item")
        self.assertEqual(p.evaluate("shots[0].name"),"pasted.png")


if __name__=="__main__":
    unittest.main()
