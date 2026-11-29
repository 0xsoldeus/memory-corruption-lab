# CI verification record

- Repository: `0xsoldeus/memory-corruption-lab`
- Verified commit: `26348f7c3c4e64cf24a8a193c965022ad8a4498e`
- Date: 2026-11-29
- Workflow run: https://github.com/0xsoldeus/memory-corruption-lab/actions/runs/46231456562

| Job | Checks |
|---|---|
| `ubuntu-22-04` | `make all`; `make help`; benign `run-safe` input; `demo-canary` output grep for `stack smashing detected`; oversized safe input nonzero; ASan output grep for `stack-buffer-overflow`. |
| `build-32bit` | Docker image build; `make all` inside container; `file(1)` confirms ELF 32-bit; ASan diagnostic check inside container. |

The following SUMMARY line was copied verbatim from the fetched log for job `build-32bit`:

```
SUMMARY: AddressSanitizer: stack-buffer-overflow ../../../../src/libsanitizer/asan/asan_interceptors.cpp:440 in __interceptor_strcpy
```

The GDB walkthrough and the hands-on parts of exercises 7 and 8 are manual and are not asserted by CI. Exercise 5's written analysis is manual, but CI does assert the ASan diagnostic.
