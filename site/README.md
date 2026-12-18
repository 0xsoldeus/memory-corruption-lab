# Interactive Memory Safety Test Drive

This static website visualizes four errors from Memory Corruption Lab: stack overflows, heap overflows, use-after-free, and signed integer overflow. Visit `site/index.html` directly in a modern browser or use `python3 -m http.server 8000` from the repository root and open `http://localhost:8000/site/`.

Choose a lesson, toggle vulnerable vs safe, run or single-step the animation, and inspect the simulated diagnostic output. Stack input length can be adjusted.

**Important:** This is an explanatory JavaScript simulation, not a C compiler or a real execution of the vulnerable examples. The diagnostic messages in the web console are simulated. The stack model shows eight cells while the actual source uses a 64-byte stack buffer; the heap model is also compacted from 32 bytes. No unsafe native code runs in the browser.

To run the real local C tests, use `make all && make test-sanitizers && make report` in a disposable environment under your control.

`python3 -m unittest discover -s tests -p 'test_web_ui.py' -v` checks website structure and JavaScript syntax when Node is installed.

GitHub Pages deployment is configured in `.github/workflows/pages.yml`. To activate Pages, select **Settings > Pages > Build and deployment > Source: GitHub Actions**. The expected URL once enabled and deployed is `https://0xsoldeus.github.io/memory-corruption-lab/`.