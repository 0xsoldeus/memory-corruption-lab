"""Offline structural checks for the browser-only teaching website.

No third-party test runner required. Run: python3 -m unittest discover -s tests -p 'test_*.py'
"""
from __future__ import annotations
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"

class Elements(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.scenarios = []
        self.scripts = []
        self.stylesheets = []
        self.links = []
    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if "id" in attributes:
            self.ids.append(attributes["id"])
        if "data-scenario" in attributes:
            self.scenarios.append(attributes["data-scenario"])
        if tag == "script" and "src" in attributes:
            self.scripts.append(attributes["src"])
        if tag == "link" and attributes.get("rel") == "stylesheet":
            self.stylesheets.append(attributes.get("href"))
        if tag == "a" and "href" in attributes:
            self.links.append(attributes["href"])

class WebsiteChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (SITE / "index.html").read_text(encoding="utf-8")
        cls.script = (SITE / "app.js").read_text(encoding="utf-8")
        cls.css = (SITE / "styles.css").read_text(encoding="utf-8")
        cls.doc = Elements()
        cls.doc.feed(cls.html)

    def test_unique_html_ids(self):
        self.assertEqual(len(self.doc.ids), len(set(self.doc.ids)))

    def test_four_modes_have_navigation_and_cards(self):
        for name in ("stack", "heap", "uaf", "integer"):
            self.assertEqual(self.doc.scenarios.count(name), 2, name)
            self.assertRegex(self.script, rf"\b{name}:\s*\{{")

    def test_all_javascript_targets_exist(self):
        targets = set(re.findall(r"byId\(['\"]([\w-]+)['\"]\)", self.script))
        self.assertFalse(targets - set(self.doc.ids),
                         "Missing interactive elements: " + str(targets - set(self.doc.ids)))

    def test_local_assets_exist(self):
        for src in self.doc.scripts + self.doc.stylesheets:
            self.assertTrue(src.startswith("./"), src)
            self.assertTrue((SITE / src[2:]).is_file(), src)

    def test_no_remote_execution_or_external_dependency(self):
        for dangerous in ("eval(", "new Function(", "innerHTML", "fetch(", "WebAssembly", "child_process"):
            self.assertNotIn(dangerous, self.script)
        self.assertIn("SIMULATED", self.html)
        self.assertIn("not a C compiler", self.html)

    def test_accessible_controls_and_small_screen_style(self):
        self.assertIn('aria-label="Select a memory-safety exercise"', self.html)
        self.assertIn('aria-live="polite"', self.html)
        self.assertIn("@media(max-width:720px)", self.css)
        self.assertIn("prefers-reduced-motion", self.css)

    @unittest.skipUnless(shutil.which("node"), "Node.js unavailable")
    def test_javascript_syntax(self):
        result = subprocess.run(["node", "--check", str(SITE / "app.js")],
                                text=True, capture_output=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)

if __name__ == "__main__":
    unittest.main()
