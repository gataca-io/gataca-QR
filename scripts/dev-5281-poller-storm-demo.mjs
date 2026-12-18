/**
 * DEV-5281 demonstration (no Stencil/Jest required).
 *
 * Discrete-event model of pre-fix vs fixed gataca-ssibutton mobile polling
 * under READ/ONGOING re-render churn. Prints JSON evidence to stdout.
 *
 * Broken: startLoop on every "render" (including @State READ/ONGOING updates).
 * Fixed: start once; render never starts; skip same-value READ writes.
 *
 * Falsify broken: peakConcurrentLoops == 1 and checkStatusCalls ≈ single-loop budget.
 * Falsify fixed: peakConcurrentLoops > 1 or checkStatusCalls >> single-loop budget.
 */

const intervalMs = 100;
const windowMs = 1000;
const readAtMs = 150;

function run(mode) {
    /** @type {{due:number, seq:number, fn:Function}[]} */
    const queue = [];
    let seq = 0;
    let now = 0;
    let concurrentLoops = 0;
    let peakConcurrentLoops = 0;
    let loopsStarted = 0;
    let checkStatusCalls = 0;
    let statusTransitions = 0;
    let result = 'ONGOING';
    let pollingActive = false;
    /** Cap runaway broken spawns so the demo always terminates. */
    const maxLoops = 200;

    const schedule = (fn, delay) => {
        // delay 0 → next event-loop turn (due = now), drained after current callback batch.
        queue.push({due: now + delay, seq: seq++, fn});
    };

    const setResult = (next) => {
        if (result === next) return;
        result = next;
        statusTransitions += 1;
        onRender();
    };

    const startLoop = () => {
        if (mode === 'fixed' && pollingActive) return;
        if (loopsStarted >= maxLoops) return;
        pollingActive = true;
        loopsStarted += 1;
        concurrentLoops += 1;
        peakConcurrentLoops = Math.max(peakConcurrentLoops, concurrentLoops);

        const tick = () => {
            checkStatusCalls += 1;
            if (now >= readAtMs && result !== 'READ' && result !== 'SUCCESS') {
                if (mode === 'fixed') {
                    setResult('READ');
                } else {
                    // Pre-fix always wrote @State READ ⇒ re-render ⇒ new loop.
                    result = 'READ';
                    statusTransitions += 1;
                    onRender();
                }
            } else if (result === 'READ' && mode === 'broken') {
                // Later status flips that re-assign state (ONGOING↔READ) multiply loops further.
                result = 'ONGOING';
                statusTransitions += 1;
                onRender();
                result = 'READ';
                statusTransitions += 1;
                onRender();
            }
            if (result === 'SUCCESS') {
                concurrentLoops -= 1;
                pollingActive = false;
                return;
            }
            schedule(tick, intervalMs);
        };
        // First status check is effectively immediate (matches poll()'s first checkCondition).
        schedule(tick, 0);
    };

    const onRender = () => {
        if (mode === 'broken') startLoop();
    };

    if (mode === 'fixed') startLoop();
    onRender();

    // Discrete event loop: at each timestamp, drain only events already queued for that due
    // (snapshot), so delay-0 schedules from a tick run on the next pass / same due batch once.
    while (true) {
        if (!queue.length) break;
        queue.sort((a, b) => a.due - b.due || a.seq - b.seq);
        const due = queue[0].due;
        if (due > windowMs) break;
        now = due;
        const batch = [];
        while (queue.length && queue[0].due === due) {
            batch.push(queue.shift());
        }
        for (const ev of batch) {
            ev.fn();
        }
    }

    const expectedSingleLoopCalls = 1 + Math.floor(windowMs / intervalMs);
    return {
        mode,
        intervalMs,
        windowMs,
        expectedSingleLoopCalls,
        checkStatusCalls,
        loopsStarted,
        peakConcurrentLoops,
        statusTransitions,
        hitLoopCap: loopsStarted >= maxLoops
    };
}

const broken = run('broken');
const fixed = run('fixed');
const ratio = broken.checkStatusCalls / Math.max(fixed.checkStatusCalls, 1);

const proof = {
    demo: 'DEV-5281 FAE status poller storm — before/after model',
    mapsTo: {
        broken: 'renderMobileButton() → startMobilePolling() every Stencil re-render (pre-fix)',
        fixed: 'componentDidLoad/@Watch + pollingActive guard; no start from render (PR #59)'
    },
    broken,
    fixed,
    ratio: Number(ratio.toFixed(2)),
    criteria: {
        stillBrokenIf: 'fixed.peakConcurrentLoops > 1 OR fixed.checkStatusCalls > expectedSingleLoopCalls * 2',
        fixedIf: 'fixed.peakConcurrentLoops === 1 AND fixed.checkStatusCalls === expectedSingleLoopCalls AND broken.checkStatusCalls / fixed.checkStatusCalls > 5'
    },
    pass:
        fixed.peakConcurrentLoops === 1 &&
        fixed.checkStatusCalls === fixed.expectedSingleLoopCalls &&
        ratio > 5 &&
        broken.peakConcurrentLoops > 1
};

console.log(JSON.stringify(proof, null, 2));
process.exit(proof.pass ? 0 : 1);
