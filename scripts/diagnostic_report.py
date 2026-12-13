#!/usr/bin/env python3
"""Produce an evidence-based JSON report for sanitizer demonstrations."""
from __future__ import annotations
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
CASE_SPEC = (
    ("heap_safe_lifetime", "heap-asan", "safe-lifetime", 0, "SAFE_LIFETIME:"),
    ("heap_safe_bounds", "heap-asan", "safe-bounds", 0, "SAFE_BOUNDS: length=31"),
    ("heap_use_after_free", "heap-asan", "uaf", 1, "heap-use-after-free"),
    ("heap_buffer_overflow", "heap-asan", "overflow", 1, "heap-buffer-overflow"),
    ("integer_safe", "integer-ubsan", "safe", 0, "SAFE_INTEGER:"),
    ("signed_integer_overflow", "integer-ubsan", "overflow", 1, "signed integer overflow"),
)

def run_cases() -> dict:
    env = dict(os.environ)
    env["ASAN_OPTIONS"] = "detect_leaks=0:halt_on_error=1"
    env["UBSAN_OPTIONS"] = "print_stacktrace=1:halt_on_error=1"
    cases = []
    for name, binary, argument, expect_error, signature in CASE_SPEC:
        target = ROOT / "build" / binary
        if not target.is_file():
            cases.append({"name": name, "passed": False, "reason": f"missing binary {binary}"})
            continue
        try:
            process = subprocess.run([str(target), argument], cwd=ROOT,
                                     env=env, capture_output=True, text=True,
                                     check=False, timeout=12)
            combined = process.stdout + process.stderr
            exit_ok = process.returncode != 0 if expect_error else process.returncode == 0
            passed = exit_ok and signature in combined
            cases.append({"name": name, "passed": passed,
                          "exit_code": process.returncode,
                          "expected_diagnostic": signature,
                          "observed_diagnostic": signature in combined})
        except subprocess.TimeoutExpired:
            cases.append({"name": name, "passed": False, "reason": "timeout"})
    return {
        "schema_version": 1,
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "platform": platform.platform(),
        "python": platform.python_version(),
        "scope": "local sanitizer demonstrations; not an exploitability or host-hardening assessment",
        "passed": all(item["passed"] for item in cases),
        "cases": cases,
    }

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="build/diagnostics.json")
    args = parser.parse_args()
    report = run_cases()
    output = ROOT / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "cases": len(report["cases"]),
                      "report": str(output.relative_to(ROOT))}))
    return 0 if report["passed"] else 1

if __name__ == "__main__":
    sys.exit(main())
