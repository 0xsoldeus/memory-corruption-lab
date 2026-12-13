# Memory Corruption Lab v0.2.0 — Heap and Sanitizer Expansion

This release extends the existing reproducible, local-only C teaching lab from stack-based buffer overflows to heap memory-safety and undefined-behavior diagnostics.

## New features

- Heap lifetime: read-after-free and its safe counterpart, checked by AddressSanitizer.
- Heap bounds: one-byte heap overflow and bounded null-terminated buffer, checked by AddressSanitizer.
- Signed integer overflow and widened safe arithmetic, checked by UndefinedBehaviorSanitizer.
- Eight automated test methods covering diagnostics, safe modes, invalid modes, and the previous safe stack input boundaries.
- `make report` writes `build/diagnostics.json`; CI uploads the report as an artifact.
- New learning guide: `docs/heap-and-sanitizers.md`.

## Quick verification

```bash
make all
make test-sanitizers
make report
```

The unsafe modes deliberately fail with specific sanitizer messages. The scripts verify both the process outcome and the diagnostic text.

## Release confidence

The implementation was locally tested with GCC and Python before publishing the feature branch. GitHub Actions must pass before this release is published. Recorded diagnostics verify only the instrumented examples, not general exploitability or host hardening.

## Safety

All examples operate in isolated local processes, with no shellcode, remote endpoints, or exploitation automation. Deliberately unsafe binaries are not suitable for production use.
