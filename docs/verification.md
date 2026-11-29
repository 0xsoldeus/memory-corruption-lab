# CI verification record

## Latest main CI run

- Repository: `0xsoldeus/memory-corruption-lab`
- Verified commit: `86f21906a8127141e888921f8dc9a71571a859df`
- Date: 2026-11-29
- Workflow run: https://github.com/0xsoldeus/memory-corruption-lab/actions/runs/46234151334 (CI run #33, conclusion `success`)

| Job | Checks |
|---|---|
| `ubuntu-22-04` | `make all`; `make help`; benign `run-safe` input; ASan output grep for `stack-buffer-overflow`. |

The following SUMMARY line was copied verbatim from the fetched log for job `ubuntu-22-04`:

```
SUMMARY: AddressSanitizer: stack-buffer-overflow ../../../../src/libsanitizer/asan/asan_interceptors.cpp:440 in __interceptor_strcpy
```

The fetched run has one job, `ubuntu-22-04`. At this revision the workflow does **not** assert the stack-canary diagnostic, oversized-safe-input rejection, or the 32-bit Docker build. Those three checks were present and passed in run #22 on commit `26348f7c3c4e64cf24a8a193c965022ad8a4498e`, but commit `7239c34` removed them from `ci.yml`. The restoration patch must be applied and pushed before this repository can describe those checks as part of current CI.

## Previously verified single-job run

- Verified commit: `f735d7e061fed7d8b4803ee2d7e30b178a34387e`
- Date: 2026-11-29
- Workflow run: https://github.com/0xsoldeus/memory-corruption-lab/actions/runs/46233421631 (CI run #31, conclusion `success`)

| Job | Checks |
|---|---|
| `ubuntu-22-04` | `make all`; `make help`; benign `run-safe` input; ASan output grep for `stack-buffer-overflow`. |

The following SUMMARY line was copied verbatim from the fetched log for job `ubuntu-22-04`:

```
SUMMARY: AddressSanitizer: stack-buffer-overflow ../../../../src/libsanitizer/asan/asan_interceptors.cpp:440 in __interceptor_strcpy
```

The same log records that the CI runner has no 32-bit multilib toolchain, so the vulnerable target is built with the 64-bit fallback there:

```text
cc -Wall -Wextra -Wpedantic -std=c11 -O0 -g -fno-omit-frame-pointer -fno-stack-protector -fno-pie -z execstack -no-pie  -o build/vuln src/vulnerable.c
Vulnerable target architecture: 64-bit (32-bit multilib unavailable)
```

## The 32-bit job

The `build-32bit` job builds the canonical Docker image and verifies the 32-bit target inside the container. It was verified by this run:

- Verified commit: `26348f7c3c4e64cf24a8a193c965022ad8a4498e`
- Date: 2026-11-29
- Workflow run: https://github.com/0xsoldeus/memory-corruption-lab/actions/runs/46231456562 (CI run #22, conclusion `success`)

| Job | Checks |
|---|---|
| `ubuntu-22-04` | `make all`; `make help`; benign `run-safe` input; `demo-canary` output grep for `stack smashing detected`; oversized safe input nonzero; ASan output grep for `stack-buffer-overflow`. |
| `build-32bit` | Docker image build; `make all` inside container; `file(1)` confirms ELF 32-bit; ASan diagnostic check inside container. |

The following SUMMARY line was copied verbatim from the fetched log for job `build-32bit`:

```
SUMMARY: AddressSanitizer: stack-buffer-overflow ../../../../src/libsanitizer/asan/asan_interceptors.cpp:440 in __interceptor_strcpy
```

Commit `7239c34` (*docs: document ASan strcpy-param-overlap diagnosis*) removed the `demo-canary` step, the oversized-safe-input step, and the whole `build-32bit` job from `ci.yml` while it was editing `docs/known-issues.md`. The run above is the evidence for those checks on the workflow as it stood at `26348f7`.

## Local 32-bit reproduction

The canonical container in `Dockerfile` was built and exercised locally, so the 32-bit path and the Exercise 7 values are reproducible without waiting for CI:

```text
OS        Ubuntu 22.04.5 LTS (Docker image mcl, gcc-multilib)
gcc       gcc (Ubuntu 11.4.0-1ubuntu1~22.04.3) 11.4.0
commit    7c576cfd79a46112ca89d75033676f29f08a18f2
file      build/vuln: ELF 32-bit LSB executable, Intel 80386, version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux.so.2, BuildID[sha1]=d9da02a05418b3c6587c9335464ba5a18f46d8b2, for GNU/Linux 3.2.0, with debug_info, not stripped
nm        0804921f T win
gdb       (char *)($ebp + 4) - (char *)&buf  ->  76
```

In that container the Exercise 7 driver reached `win()` and exited 0, `make demo-canary` printed `*** stack smashing detected ***`, the ASan target reported `stack-buffer-overflow`, and the safe target rejected oversized input with exit status 2 and `Input too long: maximum accepted length is 63 bytes.`

The GDB walkthrough and the hands-on parts of exercises 7 and 8 are manual and are not asserted by CI. Exercise 5's written analysis is manual, but CI does assert the ASan diagnostic.
