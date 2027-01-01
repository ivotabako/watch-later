"""Exercise both distributions without contacting YouTube or GitHub."""

import json
import os
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
APP_ORIGIN = "https://appassets.androidplatform.net"
WEB_ORIGIN = "https://example.test"
VIDEO_ID = "abcdefghijk"


def exercise(browser, android, width):
    origin = APP_ORIGIN if android else WEB_ORIGIN
    context = browser.new_context(
        viewport={"width": width, "height": 800},
        color_scheme="dark", has_touch=True, is_mobile=True,
        permissions=["clipboard-read", "clipboard-write"],
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)

    def serve(route):
        url = route.request.url
        if url.startswith(("https://unavatar.io/youtube/", "https://yt3.ggpht.com/")):
            return route.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="32"/></svg>')
        if not url.startswith(origin + "/"):
            return route.abort()
        path = url[len(origin) + 1:]
        if android and path.startswith("profile?") and "TED" in path:
            return route.fulfill(json={"name": "TED Talks", "image": "https://yt3.ggpht.com/test"})
        if path != "index.html":
            return route.abort()
        source = (ROOT / path).read_bytes()
        if android:
            with ZipFile(ROOT / "Later.apk") as apk:
                assert apk.read("assets/" + path) == source
        mime = {".js": "text/javascript", ".html": "text/html", ".css": "text/css"}
        route.fulfill(body=source, content_type=mime[Path(path).suffix])

    page.route("**/*", serve)
    if android:
        page.add_init_script("window.LaterFiles = { save(text) { window.backup = text }, open() { window.receiveChannels(window.backup) } }")
    page.goto(origin + "/index.html")
    expect(page.locator(".download")).to_have_count(0 if android else 1)
    # Never share the WebView origin, current query string or a saved item.
    manifest = ElementTree.parse(ROOT / "android/AndroidManifest.xml").getroot()
    version = manifest.attrib["{http://schemas.android.com/apk/res/android}versionName"]
    expect(page.locator("footer .copyright")).to_contain_text("© Ivaylo Tabakov · All rights reserved")
    expect(page.locator("footer .release")).to_have_text("v" + version)
    public_url = "https://ivotabako.github.io/watch-later/"
    expect(page.locator("#download-page")).to_have_attribute("href", public_url)
    page.locator("#copy-download").tap()
    expect(page.locator("#copy-result")).to_have_text("Link copied!")
    assert page.evaluate("navigator.clipboard.readText()") == public_url
    field = page.locator("#link-input")
    expect(page.locator("form .primary")).to_have_css("background-color", "rgb(255, 207, 66)")
    url = "https://youtu.be/" + VIDEO_ID + "?t=30"
    page.evaluate("(url) => navigator.clipboard.writeText(url)", url)
    field.tap()
    page.keyboard.press("Control+v")
    expect(field).to_have_value(url)
    if not android:
        field.clear()
        page.locator("#paste").tap()
        expect(field).to_have_value(url)
    field.press("Enter")
    expect(page.locator("#count")).to_have_text("1")
    page.reload()
    link = page.locator(".address")
    expect(link).to_have_attribute("href", "https://youtu.be/" + VIDEO_ID + "?t=30")
    assert link.get_attribute("target") == (None if android else "_blank")
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")

    field.fill("unfinished")
    page.locator("#channels").tap()
    expect(field).to_have_value("")
    for handle in ["TED", "NASA", "ted"]:
        field.fill("youtube.com/@" + handle + "/videos?si=x")
        field.press("Enter")
    rows = page.locator("#channel-list li")
    expect(rows).to_have_count(2)
    if android:
        expect(rows.last.locator("a")).to_contain_text("TED Talks")
    expect(rows.first.locator("img")).to_have_attribute("src", "https://unavatar.io/youtube/NASA?fallback=false")
    page.wait_for_function("document.querySelector('#channel-list img')?.naturalWidth === 64")
    rows.first.locator(":scope > button").nth(1).tap()
    page.reload()
    page.locator("#channels").tap()
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@TED")
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    rows.first.get_by_text("Move to Fun").tap()
    expect(rows).to_have_count(1)
    page.locator("#fun").tap()
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@TED")
    field.fill("@Space")
    field.press("Enter")
    expect(rows).to_have_count(2)
    rows.first.locator(":scope > button").nth(1).tap()
    page.reload()
    page.locator("#channels").tap()
    expect(rows).to_have_count(1)
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@NASA")
    page.locator("#fun").tap()
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@TED")
    rows.first.locator("button").last.tap()
    page.locator("#keep").tap()
    expect(rows).to_have_count(2)
    rows.first.locator("button").last.tap()
    page.locator("#remove-channel").tap()
    expect(rows).to_have_count(1)
    if android:
        page.locator("#export").tap()
        backup = page.evaluate("window.backup")
    else:
        with page.expect_download() as download:
            page.locator("#export").tap()
        backup = download.value.path().read_text()
    assert json.loads(backup) == {"version": 1, "work": ["https://www.youtube.com/@NASA"],
                                  "fun": ["https://www.youtube.com/@Space"]}
    page.locator("#wipe").tap()
    page.locator("#cancel-wipe").tap()
    expect(rows).to_have_count(1)
    page.locator("#wipe").tap()
    page.locator("#confirm-wipe").tap()
    expect(rows).to_have_count(0)
    assert page.evaluate("localStorage.getItem('later.channels.v1')") == "[]"
    if android:
        page.locator("#import").tap()
    else:
        page.locator("#channel-file").set_input_files(
            {"name": "channels.json", "mimeType": "application/json", "buffer": backup.encode()})
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@Space")
    page.locator("#work").tap()
    expect(rows.first.locator("a")).to_have_attribute("href", "https://www.youtube.com/@NASA")
    page.locator("#later").tap()
    expect(link).to_be_visible()

    document = "https://example.org/guide.pdf?lang=en#page=3"
    field.fill(document)
    page.locator("form .primary").tap()
    page.reload()
    expect(page.locator("#count")).to_have_text("2")
    expect(page.locator("#items img")).to_have_count(1)
    address = page.locator(".address").first
    expect(address).to_have_attribute("href", document)
    assert address.get_attribute("target") == (None if android else "_blank")
    if not android:
        context.route("https://example.org/**", lambda route: route.fulfill(body="Document"))
        with page.expect_popup() as opened:
            address.click()
        expect(opened.value).to_have_url(document)
        opened.value.close()
    page.locator(".link-card button").first.click()
    field.fill("youtube.com/shorts/" + VIDEO_ID)
    field.press("Enter")
    expect(page.locator("#notice")).to_have_text("Already in your queue")
    page.locator(".link-card button").click()
    page.get_by_text("Undo").click()
    page.locator("#clearAll").click()
    page.locator("#cancel").click()
    expect(link).to_be_visible()
    page.locator("#clearAll").click()
    page.locator("#confirmClear").click()
    page.reload()
    expect(page.locator("#count")).to_have_text("0")
    assert page.evaluate("localStorage.getItem('later.youtube.v1')") == "[]"
    # Simulate a fresh installation with external requests blocked.
    page.evaluate("localStorage.clear()")
    page.reload()
    page.route("**/*", lambda route: route.abort())
    page.locator("#channels").tap()
    expect(rows).to_have_count(0)
    assert page.evaluate("localStorage.getItem('later.channels.v1')") is None
    defaults = json.loads((ROOT / "defaults/channels.json").read_text())
    for _ in range(2):
        page.locator("#defaults").tap()
        saved = json.loads(page.evaluate("localStorage.getItem('later.channels.v1')"))
        assert len(saved) == len(defaults["work"]) + len(defaults["fun"])
        for category in ("Work", "Fun"):
            assert [c["url"] for c in saved if c["category"] == category] == defaults[category.lower()]
    # Switch in place without losing the active list, draft, or stored categories.
    field.fill("@Draft")
    page.locator("#theme").tap()
    page.locator("#language").tap()
    expect(page.locator("html")).to_have_attribute("lang", "es")
    expect(page.locator("body")).to_have_css("background-color", "rgb(22, 24, 22)")
    expect(page.locator("#work")).to_have_text("Trabajo")
    expect(page.locator("#fun")).to_have_text("Ocio")
    expect(page.locator("#action")).to_have_text("Añadir canal")
    expect(field).to_have_value("@Draft")
    expect(rows.first.locator("div button")).to_have_text("Mover a Ocio")
    page.locator("#wipe").tap()
    expect(page.locator("#wipe-title")).to_have_text("¿Borrar todos los canales?")
    page.locator("#cancel-wipe").tap()
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    page.unroute_all()
    page.route("**/*", serve)
    page.reload()
    expect(page.locator("#later")).to_have_text("Ver más tarde")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.locator("#language").tap()
    page.locator("#theme").tap()
    expect(page.locator("#later")).to_have_text("Watch later")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    assert json.loads(page.evaluate("localStorage.getItem('later.channels.v1')")) == saved
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        exercise(browser, android=False, width=360)
        exercise(browser, android=False, width=1100)
        exercise(browser, android=True, width=360)
        browser.close()
        print("Web and packaged Android UI checks passed")
