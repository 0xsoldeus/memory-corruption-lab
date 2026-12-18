/* Memory Corruption Lab | offline browser-only educational simulation.
 * All logs are illustrative. No C code is compiled or executed in the browser.
 */
'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const scenarios = {
    stack: {
      title: 'Stack buffer overflow', description: 'A fixed-size buffer receives more data than it can hold.',
      number: '01', size: 8, kind: 'memory', file: 'src/vulnerable.c / src/safe.c',
      unsafeCode: 'char buf[64];\nstrcpy(buf, input); // No size check',
      safeCode: 'char buf[64];\nint n = snprintf(buf, sizeof buf, "%s", input);\nif (n < 0 || (size_t)n >= sizeof buf) {\n    return 2; // Reject oversized input\n}',
      steps: [
        { text: 'A program reserves eight example slots for a small stack buffer.', note: 'The real C demonstration reserves 64 bytes. This visualization uses 8 slots for clarity.', log: '[info] stack allocation: 8 visual slots' },
        { text: 'Input begins copying into the allocated slots.', note: 'Each slot is a simplified stand-in for bytes in memory.', log: '[copy] input bytes enter the buffer' },
        { text: 'The requested input is compared with the buffer boundary.', note: 'Safe code detects when input exceeds the maximum allowed size.', log: '[check] boundary evaluation in progress' },
        { text: 'Result: the program either stays within its limit or crosses into invalid memory.', note: 'A real unsafe copy can corrupt adjacent stack data; actual effects vary by environment.', log: '[result] boundary check complete' }
      ]
    },
    heap: {
      title: 'Heap buffer overflow', description: 'An allocation is valid only between its first and last byte.',
      number: '02', size: 8, kind: 'memory', file: 'src/heap_lab.c',
      unsafeCode: 'char *buffer = malloc(32);\nmemset(buffer, \'B\', 32);\nbuffer[32] = \'\\0\'; // Outside allocation',
      safeCode: 'char *buffer = malloc(32);\nmemset(buffer, \'B\', 31);\nbuffer[31] = \'\\0\'; // Inside allocation\nfree(buffer);',
      steps: [
        { text: 'The program borrows a block of heap memory.', note: 'The real exercise allocates 32 bytes. Valid indices are 0 to 31.', log: '[alloc] malloc(32) returns a heap block' },
        { text: 'The block is filled with example data.', note: 'The animation condenses 32 byte positions into 8 cells.', log: '[write] values placed in allocated bytes' },
        { text: 'The program approaches the last valid index.', note: 'One-past-the-end is not a writable position.', log: '[check] final valid index is 31' },
        { text: 'Result: unsafe code writes past the allocation; safe code stays inside.', note: 'ASan flags the real invalid write as heap-buffer-overflow.', log: '[result] heap boundary check complete' }
      ]
    },
    uaf: {
      title: 'Use-after-free', description: 'Even an old, familiar address becomes invalid after release.',
      number: '03', size: 8, kind: 'lifetime', file: 'src/heap_lab.c',
      unsafeCode: 'unsigned char *buffer = malloc(32);\nfree(buffer);\nunsigned char value = buffer[0]; // Invalid',
      safeCode: 'unsigned char *buffer = malloc(32);\nunsigned char value = buffer[0]; // Valid\nfree(buffer);\nbuffer = NULL;',
      steps: [
        { text: 'The program requests an allocation and stores a pointer to it.', note: 'Memory is valid while allocated and accessed within bounds.', log: '[alloc] new heap allocation' },
        { text: 'The program uses the allocated space.', note: 'In the safe example, all reads happen before free.', log: '[read] valid access inside allocation' },
        { text: 'The allocation is released with free().', note: 'The previous address may still exist in a pointer, but the lifetime is over.', log: '[free] allocation released' },
        { text: 'Result: accessing it after free is invalid; a safe program does not do so.', note: 'The real unsafe case is reported by ASan as heap-use-after-free.', log: '[result] lifetime check complete' }
      ]
    },
    integer: {
      title: 'Signed integer overflow', description: 'Some number types have a largest value they can hold.',
      number: '04', size: 8, kind: 'integer', file: 'src/ub_lab.c',
      unsafeCode: 'volatile int value = INT_MAX;\nvolatile int result = value + 1; // Undefined',
      safeCode: 'long long result = (long long)INT_MAX + 1LL;\n// Wider type safely holds the result',
      steps: [
        { text: 'A signed 32-bit integer has a maximum value.', note: 'On the common 32-bit int model, INT_MAX is 2,147,483,647.', log: '[number] value = INT_MAX' },
        { text: 'The program tries to add one more.', note: 'The destination type matters when doing arithmetic.', log: '[add] INT_MAX + 1 requested' },
        { text: 'The result is checked against the type’s range.', note: 'Signed integer overflow is undefined behavior in C, not a promised wraparound.', log: '[check] arithmetic type bounds evaluated' },
        { text: 'Result: the original type overflows; widening first avoids this example’s bug.', note: 'The real invalid arithmetic is reported by UndefinedBehaviorSanitizer.', log: '[result] integer range check complete' }
      ]
    }
  };

  let scenario = 'stack', safe = false, stage = 0, playing = false, playbackId = null;
  let inputLen = 12, events = 0;
  const allScenarioButtons = [...document.querySelectorAll('[data-scenario]')];
  const logContainer = byId('terminalLines');
  function log(message, type = '') {
    const el = document.createElement('div');
    el.className = 'log-line ' + type;
    el.textContent = message;
    logContainer.appendChild(el);
    while (logContainer.children.length > 12) logContainer.removeChild(logContainer.firstChild);
    events += 1;
    byId('consoleCount').textContent = String(events).padStart(2, '0') + ' EVENTS';
    logContainer.scrollTop = logContainer.scrollHeight;
  }
  function activeBadge(label, mode) {
    const el = byId('stateBadge');
    el.className = 'sim-state state-' + mode;
    el.textContent = label;
  }
  function isInvalid() {
    return !safe && ((scenario === 'stack' && inputLen > 8) || scenario !== 'stack');
  }
  function maxStage() { return scenarios[scenario].steps.length; }
  function renderMemory() {
    const visual = byId('memoryVisual');
    visual.replaceChildren();
    const spec = scenarios[scenario];
    const row = document.createElement('div');
    row.className = 'slots';
    const hasFailure = isInvalid();
    if (spec.kind === 'integer') {
      for (let i = 0; i < 8; i++) {
        const cell = document.createElement('div');
        cell.className = 'slot' + (stage >= 1 ? ' written' : '') + (stage === 4 && hasFailure && i === 7 ? ' invalid' : '');
        const b = document.createElement('b'); b.textContent = stage >= 1 ? '1' : '0';
        const small = document.createElement('small'); small.textContent = String(i);
        cell.append(b, small); row.appendChild(cell);
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const cell = document.createElement('div');
        cell.className = 'slot';
        if (i === 7) cell.classList.add('limit-mark');
        if (stage >= 2 && i < 8) {
          if (spec.kind === 'lifetime') cell.classList.add(stage >= 3 ? 'freed' : 'written');
          else if (scenario === 'stack') {
            if (i < Math.min(8, inputLen)) cell.classList.add('written');
          } else cell.classList.add('written');
        }
        if (stage === 4 && hasFailure && i === 8 && spec.kind !== 'lifetime') cell.classList.add('invalid');
        if (stage === 4 && hasFailure && spec.kind === 'lifetime' && i === 0) cell.classList.add('invalid');
        if (stage === 4 && safe && spec.kind === 'lifetime') cell.classList.remove('freed');
        if (i === 8 && !(stage === 4 && hasFailure && spec.kind !== 'lifetime')) cell.style.opacity = '0.35';
        const b = document.createElement('b');
        if (stage >= 2 && i < 8) b.textContent = spec.kind === 'lifetime' ? (stage >= 3 ? '×' : 'U') : (scenario === 'heap' ? 'B' : (i < inputLen ? 'A' : '·'));
        else if (stage === 4 && hasFailure && i === 8 && spec.kind !== 'lifetime') b.textContent = '!';
        else b.textContent = '·';
        const small = document.createElement('small'); small.textContent = i === 8 ? 'OUT' : String(i);
        cell.append(b, small);
        row.appendChild(cell);
      }
    }
    visual.appendChild(row);
    const caption = document.createElement('div');
    caption.className = 'memory-caption';
    if (stage === 0) caption.textContent = '▶ Press RUN SIMULATION to begin the guided walkthrough.';
    else if (stage < 4) caption.textContent = spec.steps[stage - 1].text;
    else {
      caption.classList.toggle('alert', hasFailure);
      caption.textContent = hasFailure ? (
        scenario === 'integer' ? '✕ Signed integer overflow — undefined behavior.' :
        scenario === 'uaf' ? '✕ Invalid read — heap memory was already freed.' :
        scenario === 'stack' ? '✕ Copy crossed the stack buffer boundary.' : '✕ Write crossed the heap allocation boundary.'
      ) : '✓ Safe path — this demonstrated invalid access is prevented.';
    }
    visual.appendChild(caption);
  }
  function snippet() {
    byId('sourceSnippet').textContent = safe ? scenarios[scenario].safeCode : scenarios[scenario].unsafeCode;
    byId('snippetLabel').textContent = 'SIMPLIFIED FROM ' + (safe && scenario === 'stack' ? 'src/safe.c' : scenarios[scenario].file.split(' / ')[0]);
  }
  function refresh() {
    const s = scenarios[scenario];
    byId('scenarioNum').textContent = 'EXPERIMENT ' + s.number + ' / 04';
    byId('scenarioTitle').textContent = s.title;
    byId('scenarioDescription').textContent = s.description;
    byId('stepCounter').textContent = 'STEP ' + String(stage).padStart(2, '0') + ' / 04';
    byId('memorySizeLabel').textContent = scenario === 'integer' ? 'SIGNED INTEGER · SCHEMATIC' : (scenario === 'stack' ? '8 VISIBLE SLOTS · REAL BUFFER: 64 BYTES' : '8 VISIBLE SLOTS · REAL HEAP: 32 BYTES');
    byId('payloadControl').hidden = scenario !== 'stack';
    byId('payloadValue').textContent = String(inputLen);
    byId('unsafeBtn').classList.toggle('active', !safe);
    byId('safeBtn').classList.toggle('active', safe);
    byId('unsafeBtn').setAttribute('aria-pressed', String(!safe));
    byId('safeBtn').setAttribute('aria-pressed', String(safe));
    for (const btn of allScenarioButtons) {
      const selected = btn.dataset.scenario === scenario;
      btn.classList.toggle(btn.classList.contains('module-link') ? 'active' : 'selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
    if (stage === 0) {
      activeBadge('READY', 'ready');
      byId('explanationText').textContent = 'Choose a run mode, then press Run Simulation to see each step.';
      byId('learningNote').textContent = 'Switch between vulnerable code and its safer counterpart.';
    } else {
      const issue = stage === maxStage() && isInvalid();
      activeBadge(stage < maxStage() ? 'RUNNING' : issue ? 'BUG FOUND' : 'SAFE PATH', issue ? 'alert' : 'active');
      byId('explanationText').textContent = s.steps[stage - 1].text;
      byId('learningNote').textContent = s.steps[stage - 1].note;
    }
    byId('playText').textContent = playing ? 'PAUSE SIMULATION' : stage >= maxStage() ? 'REPLAY SIMULATION' : 'RUN SIMULATION';
    byId('stepBtn').disabled = playing;
    renderMemory();
    snippet();
  }
  function stop() {
    playing = false;
    if (playbackId !== null) { window.clearInterval(playbackId); playbackId = null; }
  }
  function reset() {
    stop(); stage = 0; events = 0; logContainer.replaceChildren();
    log('[init] ' + scenarios[scenario].title.toLowerCase() + ' selected', 'note');
    log('[mode] ' + (safe ? 'safe fix' : 'deliberately vulnerable') + ' — visual model only');
    refresh();
  }
  function advance() {
    if (stage >= maxStage()) { stop(); refresh(); return; }
    stage += 1;
    const item = scenarios[scenario].steps[stage - 1];
    log(item.log, stage === maxStage() && isInvalid() ? 'bad' : 'ok');
    if (stage === maxStage()) {
      const issue = isInvalid();
      if (issue) {
        const tag = scenario === 'stack' ? 'stack-buffer-overflow' :
                    scenario === 'heap' ? 'heap-buffer-overflow' :
                    scenario === 'uaf' ? 'heap-use-after-free' : 'signed integer overflow';
        log('[SIMULATED ' + (scenario === 'integer' ? 'UBSan' : 'ASan') + '] ' + tag, 'bad');
      } else log('[simulated] no illustrated invalid access on this path', 'ok');
      stop();
    }
    refresh();
  }
  function select(next) {
    if (!Object.prototype.hasOwnProperty.call(scenarios, next)) return;
    scenario = next; inputLen = 12; byId('payloadRange').value = String(inputLen);
    safe = false; reset();
  }
  allScenarioButtons.forEach(btn => btn.addEventListener('click', () => {
    select(btn.dataset.scenario);
    if (btn.classList.contains('scenario-card')) byId('lab-title').scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',block:'start'});
  }));
  byId('unsafeBtn').addEventListener('click', () => { safe = false; reset(); });
  byId('safeBtn').addEventListener('click', () => { safe = true; reset(); });
  byId('payloadRange').addEventListener('input', event => {
    const value = Number(event.target.value);
    inputLen = Math.max(1, Math.min(16, Number.isFinite(value) ? value : 12));
    reset();
  });
  byId('resetBtn').addEventListener('click', reset);
  byId('stepBtn').addEventListener('click', advance);
  byId('playBtn').addEventListener('click', () => {
    if (playing) { stop(); refresh(); return; }
    if (stage >= maxStage()) reset();
    playing = true; advance();
    if (playing) playbackId = window.setInterval(() => {
      if (!playing) return;
      advance();
    }, 950);
    refresh();
  });
  byId('copyBtn').addEventListener('click', async () => {
    const command = 'make all && make test-sanitizers && make report';
    const btn = byId('copyBtn');
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(command);
      btn.textContent = 'COPIED';
    } catch {
      btn.textContent = 'SELECT TEXT';
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.command-line code'));
      const sel = window.getSelection();
      if (sel) { sel.removeAllRanges(); sel.addRange(range); }
    }
    window.setTimeout(() => { btn.textContent = 'COPY'; }, 1800);
  });
  reset();
})();