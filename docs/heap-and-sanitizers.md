# Heap lifetime, bounds, and undefined-behavior laboratory (v0.2.0)

The original stack-overflow exercises remain unchanged. This module adds **three new diagnostic cases** with safe counterparts, all local-only. No remote target, exploit payload, or shellcode is involved.

## Build and run

```bash
make all
./build/heap-asan safe-lifetime
./build/heap-asan safe-bounds
./build/integer-ubsan safe
make test-sanitizers
make report
```

These unsafe modes are **expected to terminate with a sanitizer error**:

```bash
./build/heap-asan uaf             # heap-use-after-free
./build/heap-asan overflow        # heap-buffer-overflow
./build/integer-ubsan overflow    # signed integer overflow
```

Only run the intentionally invalid modes under their instrumented binaries in a disposable local environment. A nonzero exit by itself is not evidence: the named sanitizer signature must also appear.

## What each lesson demonstrates

| Case | Intentional mistake | Safe counterpart | Detector |
|---|---|---|---|
| Heap lifetime | Reading after `free` | Read before releasing the allocation | ASan |
| Heap bounds | Writing at index 32 of a 32-byte allocation | Use index 31 for the null terminator | ASan |
| Signed overflow | Adding one to `INT_MAX` as `int` | Widen to `long long` before addition | UBSan |

A heap allocation has both a capacity and a lifetime. A pointer can retain its numeric address after `free`, but dereferencing it is undefined. Nulling one pointer does not invalidate other aliases. For a 32-byte allocation, valid indices are 0 through 31, not 32. Signed overflow is undefined behavior in C and may not reliably wrap; widened arithmetic avoids the example's overflow.

## Regression tests and evidence

`make test-sanitizers` checks the safe examples, intentionally unsafe diagnostic signatures, invalid mode handling, and boundary lengths of the existing safe stack target. `make report` writes `build/diagnostics.json`. CI uploads that report as the `sanitizer-diagnostics` artifact; a missing or wrong diagnostic fails the check.

The JSON captures case outcomes and environment metadata rather than hardcoding addresses or asserting a vulnerability is exploitable.

## Limitations

- These are deliberately small, local educational examples. They do not model allocator-specific attacks, concurrency races, arbitrary-write primitives, or remote exploitation.
- Sanitizers can vary with compiler, runtime, host kernel, and architecture. Exact traces and addresses are not stable.
- No sanitizer run proves a whole program safe. Docker shares the host kernel, so container results should not be presented as independent host-kernel mitigation validation.
- The signed-overflow exercise concerns undefined behavior, not specifically heap corruption.

## Practice questions

1. Why does the unsafe use-after-free access remain invalid even if the freed bytes have not changed?
2. Which indices are valid in a 32-byte allocation?
3. Why must the conversion to `long long` happen before the addition?
4. Which data in `diagnostics.json` demonstrates that the expected failure was detected?
5. What claims would still be unjustified after all automated checks pass?
