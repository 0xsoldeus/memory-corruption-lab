# Memory Corruption Lab

> **Ethics & legal use:** This repository is for authorized, isolated, local education only. Run the deliberately vulnerable binaries only in a disposable environment that you control. Do not use these materials against third-party software, systems, services, or data. You are responsible for complying with applicable laws and rules.
>
> **Safety boundary:** This lab is intended for isolated, local learning. It demonstrates a bounds error and its consequences without weaponized payloads, shellcode, exploit automation, or remote targeting.

[![CI](https://github.com/0xsoldeus/memory-corruption-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/0xsoldeus/memory-corruption-lab/actions/workflows/ci.yml)

[CI verification record](docs/verification.md) · [**Interactive browser test drive**](site/)

A reproducible, local-only C memory-safety lab covering stack and heap corruption, use-after-free detection, sanitizer diagnostics, and secure rewrites.

## Interactive browser test drive

Try the [interactive website](site/) without installing software. It has four animated examples (stack overflow, heap overflow, use-after-free, and signed integer overflow), a safe-vs-vulnerable switch, adjustable stack input, step-through controls, and an illustrated diagnostic console. The browser experience is a **JavaScript teaching simulation**; for real C, GDB, ASan, and UBSan evidence use the local lab below.

When GitHub Pages is enabled, the expected hosted address is https://0xsoldeus.github.io/memory-corruption-lab/ . See [website setup](site/README.md) for deployment instructions.

## v0.2.0 — Heap and sanitizer expansion

The lab now includes opt-in heap lifetime, heap bounds, and signed integer overflow exercises, each paired with a safe counterpart. AddressSanitizer and UndefinedBehaviorSanitizer produce explicit diagnostics; eight automated tests check the expected results and existing safe-input boundaries.

```bash
make all
make test-sanitizers
make report
cat build/diagnostics.json
```

See [Heap and sanitizer walkthrough](docs/heap-and-sanitizers.md). The generated JSON report is also uploaded as a GitHub Actions artifact. This is local education only, not a remote exploit toolkit or a comprehensive security audit.

## Why this exists

Most buffer-overflow material hands you an offset and an address and asks you to paste them in. That works right up until the compiler version changes, the build flips to 64-bit, or someone edits a source file — and then the learner ends up debugging a remembered number instead of the concept underneath it. Every value in this lab is derived from the binary in front of you: the offset comes from the stack frame in your own GDB session, the <code>win()</code> address comes from the symbol table of the binary you just compiled, and every mitigation observation comes from commands run against that same file.

The exercises are graded on derivation and explanation, not on whether you reproduced a value from this page. The reference solution in [the exercise sheet](docs/exercises.md) is a dated record of one verified run against one exact binary, not a set of constants to copy: a different compiler version, a different flag set, or a 64-bit build moves the symbol and changes the frame layout.

## Learning objectives
- Identify heap use-after-free and heap buffer overflow diagnostics without relying on fixed addresses.
- Verify signed integer overflow with UBSan and compare safe, widened arithmetic.

- Explain how an out-of-bounds write can corrupt adjacent stack data.
- Compile a deliberately vulnerable C program and inspect it with GDB.
- Derive stack offsets and symbol addresses from the binary being studied rather than copying fixed values.
- Observe AddressSanitizer and stack-canary diagnostics.
- Compare ASLR, NX, PIE, RELRO, and FORTIFY.
- Replace unsafe string handling with bounds-aware code.

## Prerequisites

- Ubuntu 22.04 or a similar Linux environment
- GCC, GNU Make, GDB, and binutils (file, readelf, nm)
- Python 3 for demo helpers
- Optional: Python virtual environment support and pip for the pwntools cyclic-pattern helper

On Ubuntu, install the system tools with:

~~~bash
sudo apt-get update
sudo apt-get install -y build-essential gdb binutils python3 python3-venv python3-pip
~~~

Alternatively, run `make docker-shell` to open a shell in the canonical 32-bit environment, which builds the repository image with the 32-bit multilib toolchain and mounts this repository at `/lab`.

## Quick start

~~~bash
git clone https://github.com/0xsoldeus/memory-corruption-lab.git
cd memory-corruption-lab
make help
make all
printf 'learner\n' | make run-safe
~~~

To run the deliberately vulnerable target interactively, use <code>make run-vuln</code>. Keep it local and use only disposable test input.

The Makefile tests whether GCC can link a minimal 32-bit program. It selects <code>-m32</code> for the vulnerable target only when that test succeeds. Otherwise, it builds a 64-bit target and prints that choice in <code>make help</code>. The stock Ubuntu 22.04 CI runner does not have the 32-bit multilib toolchain, so the <code>ubuntu-22-04</code> job verifies the 64-bit fallback. The <code>build-32bit</code> job builds the Docker image and verifies the 32-bit target inside the container.

## Build targets

| Command | Purpose |
|---|---|
| <code>make all</code> | Build stack, heap, safe, ASan, and UBSan binaries |\n| <code>make heap</code> | Build heap-safety exercises with AddressSanitizer |\n| <code>make ubsan</code> | Build signed integer overflow UBSan exercise |\n| <code>make test-sanitizers</code> | Run eight memory-safety regression tests |\n| <code>make report</code> | Generate JSON diagnostic evidence |
| <code>make vuln</code> | Build the intentionally vulnerable local target |
| <code>make safe</code> | Build the hardened safe example |
| <code>make asan</code> | Build the AddressSanitizer-instrumented target |
| <code>make canary</code> | Build the stack-canary demonstration target |
| <code>make run-safe</code> | Run the safe program; input is read from stdin |
| <code>make run-vuln</code> | Run the vulnerable program; input is read from stdin |
| <code>make demo-canary</code> | Verify a local stack-canary diagnostic |
| <code>make demo-aslr</code> | Print PIE global-data and stack addresses across runs |
| <code>make clean</code> | Remove build output |
| <code>make docker-build</code> | Build the canonical 32-bit Docker image, tagged <code>mcl</code> |
| <code>make docker-shell</code> | Build that image and open a shell in it with the repository mounted at <code>/lab</code> |
| <code>make help</code> | Print target help and vulnerable-binary architecture choice |

### AddressSanitizer exercise

After <code>make all</code>, run the following command. It is expected to terminate unsuccessfully after reporting the deliberate stack overflow:

~~~bash
python3 -c 'print("A" * 200)' | ASAN_OPTIONS=detect_leaks=0:halt_on_error=1 ./build/asan
~~~

CI repeats this test and explicitly fails if the output does not contain <code>stack-buffer-overflow</code>.

### Optional cyclic-pattern helper

Install the pinned pwntools dependency in a virtual environment:

~~~bash
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 scripts/check_offset.py --length 200 --n 8
~~~

Use <code>--n 8</code> for a 64-bit target and <code>--n 4</code> for a 32-bit target. See [the GDB guide](docs/gdb.md) for deriving offsets from the current stack frame.

## Repository map

~~~text
.
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── release.yml
├── docs/
│   ├── exercises.md
│   ├── gdb.md
│   ├── known-issues.md
│   ├── mitigations.md
│   ├── secure-c.md
│   └── walkthrough.md
├── scripts/
│   └── check_offset.py
├── src/
│   ├── safe.c
│   └── vulnerable.c
├── .gitignore
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── Dockerfile
├── LICENSE
├── Makefile
├── README.md
├── RELEASE_NOTES.md
├── requirements.txt
└── SECURITY.md
~~~

## Learning path and documentation

1. [Heap and sanitizer exercises](docs/heap-and-sanitizers.md) — observe use-after-free, heap bounds and signed overflow.\n2. [End-to-end walkthrough](docs/walkthrough.md) — follow the bug from source to repair.
2. [GDB guide](docs/gdb.md) — inspect registers, stack frames, and derived offsets.
3. [Mitigations](docs/mitigations.md) — compare canary, ASLR, NX, PIE, RELRO, and FORTIFY.
4. [Secure C](docs/secure-c.md) — unsafe-to-safe API mapping and explicit length checks.
5. [Graded exercises](docs/exercises.md) — eight beginner, intermediate, and stretch exercises.
6. [Known issues](docs/known-issues.md) — defects found in the lab, their cause, and the commit that fixed them.

## Known issues

See [known-issues.md](docs/known-issues.md) for a recorded ASan diagnostic and fix.

## Topics

C memory safety · stack frames · out-of-bounds writes · GDB · cyclic patterns · local ret2win · AddressSanitizer · stack canaries · ASLR · NX · PIE · RELRO · FORTIFY · secure C APIs · compiler hardening

## Good first issues

- Add automated benign and boundary-length tests for the safe input path.
- Add a small Clang build job while retaining GCC on Ubuntu 22.04 as the required baseline.
- Improve the stack diagram with side-by-side x86 and x86-64 frame annotations.
- Add a UBSan build target and document which checks it adds beyond AddressSanitizer.
- Expand the secure C examples with a checked length-prefixed parsing routine.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Scope and limitations

The ret2win stretch exercise is a local demonstration that redirects control flow to the repository's own <code>win()</code> function. It uses no shellcode and does not target another program. The vulnerable target intentionally disables stack protection and marks its stack executable so learners can observe individual mitigation differences; do not reuse those build settings in production software.

Compiler output, addresses, register values, and stack offsets vary with architecture, compiler, and environment. Derive them from the binary being studied. The CI workflow verifies builds and the expected AddressSanitizer diagnostic on Ubuntu 22.04; it does not claim that every optional local demonstration behaves identically on every distribution.

## License

MIT — see [LICENSE](LICENSE).
