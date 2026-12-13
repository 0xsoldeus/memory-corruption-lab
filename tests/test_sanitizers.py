"""Executable contract: safe cases succeed; vulnerable cases fail for the right reason."""
from __future__ import annotations
import os
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
ENV = dict(os.environ)
ENV["ASAN_OPTIONS"] = "detect_leaks=0:halt_on_error=1"
ENV["UBSAN_OPTIONS"] = "print_stacktrace=1:halt_on_error=1"

def invoke(program: str, mode: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(BUILD / program), mode], cwd=ROOT, env=ENV,
        capture_output=True, text=True, timeout=12, check=False,
    )

class SanitizerContract(unittest.TestCase):
    def test_heap_safe_lifetime(self):
        p = invoke("heap-asan", "safe-lifetime")
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn("SAFE_LIFETIME:", p.stdout)

    def test_heap_safe_bounds(self):
        p = invoke("heap-asan", "safe-bounds")
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn("SAFE_BOUNDS: length=31", p.stdout)

    def test_heap_use_after_free_detected(self):
        p = invoke("heap-asan", "uaf")
        self.assertNotEqual(p.returncode, 0, "UAF unexpectedly exited successfully")
        self.assertIn("heap-use-after-free", p.stderr, p.stderr)

    def test_heap_overflow_detected(self):
        p = invoke("heap-asan", "overflow")
        self.assertNotEqual(p.returncode, 0, "overflow unexpectedly exited successfully")
        self.assertIn("heap-buffer-overflow", p.stderr, p.stderr)

    def test_integer_safe(self):
        p = invoke("integer-ubsan", "safe")
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn("SAFE_INTEGER:", p.stdout)

    def test_integer_overflow_detected(self):
        p = invoke("integer-ubsan", "overflow")
        self.assertNotEqual(p.returncode, 0, "integer UB unexpectedly exited successfully")
        self.assertIn("signed integer overflow", p.stderr, p.stderr)

    def test_existing_safe_input_boundaries(self):
        for length in (0, 1, 31, 62, 63, 64, 65, 255):
            with self.subTest(length=length):
                p = subprocess.run([str(BUILD / "safe"), "A" * length],
                                   cwd=ROOT, capture_output=True, text=True,
                                   check=False, timeout=12)
                if length <= 63:
                    self.assertEqual(p.returncode, 0, p.stderr)
                    self.assertIn("You entered:", p.stdout)
                else:
                    self.assertEqual(p.returncode, 2, p.stderr)
                    self.assertIn("Input too long", p.stderr)

    def test_unknown_mode_fails_cleanly(self):
        for program in ("heap-asan", "integer-ubsan"):
            with self.subTest(program=program):
                p = invoke(program, "not-a-mode")
                self.assertEqual(p.returncode, 2, p.stderr)
                self.assertIn("usage:", p.stderr)

if __name__ == "__main__":
    unittest.main()
