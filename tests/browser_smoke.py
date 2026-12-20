"""Exercise the scorecard, timeline, saved comparisons and archive in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import csv
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE") or os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector("#plot a")
                assert "decision" in page.locator("#headline").inner_text()
                slider = page.locator("#cursor")
                inspector = page.locator("#inspect")
                assert page.locator("#pathway .dot").count()==page.locator("#plot a").count()
                slider.press("Home")
                assert page.input_value("#cursor")=="0"
                assert "March 2023" in inspector.inner_text()
                assert "target=2023-03" in inspector.get_attribute("href")
                assert page.inner_text("#bank")=="4.50%"
                slider.press("ArrowRight")
                assert "April 2023" in slider.get_attribute("aria-valuetext")
                inspector.click()
                page.wait_for_selector("#plot a")
                assert page.input_value("#target")=="2023-04"
                assert page.locator("#ranking").is_hidden()
                page.select_option("#view","latest")
                page.select_option("#year","2024")
                assert page.locator("#plot a").count()==8
                score=page.locator("#scores").inner_text()
                page.check("#largest")
                assert "sort=gap" in page.url and "sort=gap" in page.locator("#share").get_attribute("href")
                assert page.locator("#scores").inner_text()==score
                page.reload()
                page.wait_for_selector("#plot a")
                assert page.is_checked("#largest")
                assert "2024 / Last public forecast" in page.locator("#selection").text_content()
                assert page.locator("#plot a").nth(0).get_attribute("href")=="?target=2024-12#results"
                assert page.locator("#plot a").nth(1).get_attribute("href")=="?target=2024-10#results"
                gaps=[abs(int(cell.split()[0])) for cell in page.locator("#rows td:last-child").all_text_contents()]
                assert len(gaps)==8 and gaps==sorted(gaps,reverse=True)
                with page.expect_download() as ranked:
                    page.click("#download")
                with ranked.value.path().open(newline="") as f:
                    assert [abs(int(row["error_bp"])) for row in csv.DictReader(f)]==gaps
                page.uncheck("#largest")
                assert "sort=" not in page.url
                page.locator('#plot a[href*="2024-12"]').click()
                page.wait_for_selector("#plot a")
                assert "3.25%" in page.inner_text("#reading")
                assert "3.75%" in page.inner_text("#reading")
                assert page.inner_text("#bank")=="3.25%"
                assert page.inner_text("#median")=="3.75%"
                page.reload()
                page.wait_for_selector("#plot a")
                assert page.input_value("#target")=="2024-12"
                page.select_option("#view","90")
                page.locator("#numbers summary").click()
                assert all(int(c.inner_text())>=90 for c in page.locator("#rows td:nth-child(2)").all())
                page.select_option("#year","")
                page.select_option("#view","first")
                assert page.locator("#rows tr").count()>=30
                assert page.locator("#rows tr a").first.get_attribute("href").startswith("https://www.bankofcanada.ca/")
                page.locator("#view").select_option("latest")
                assert "matched" in page.locator("#headline").inner_text()
                assert page.locator("#target").is_disabled()
                assert page.locator("#rows tr").count() >= 12
                with page.expect_download() as event:
                    page.locator("#download").click()
                assert event.value.suggested_filename == "policy-rate-history.csv"
                page.locator("#view").select_option("target")
                page.locator("#target").select_option(index=0)
                assert "Pending" in page.locator("#rows").text_content()
                assert not page.locator("#actual-key").is_visible()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.set_viewport_size({"width":320,"height":760})
                page.select_option("#view","latest")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                slider.scroll_into_view_if_needed()
                cursor=slider.bounding_box()
                page.mouse.click(cursor["x"]+1,cursor["y"]+30)
                assert page.input_value("#cursor")=="0"
                page.select_option("#view","90")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                static = browser.new_page(java_script_enabled=False,viewport={"width":320,"height":760})
                static.goto(f"http://127.0.0.1:{server.server_port}/example-tool/history/")
                assert static.locator("tbody tr").count()>=30
                assert static.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, date filters, pending records, CSV export and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
