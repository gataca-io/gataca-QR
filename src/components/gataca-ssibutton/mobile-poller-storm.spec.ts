/**
 * DEV-5281 falsifiable proof (same model as scripts/dev-5281-poller-storm-demo.mjs).
 *
 * Broken if fixed path still multiplies loops under READ/ONGOING re-render churn.
 * Fixed if one loop and checkStatusCalls === 1 + floor(window/interval).
 *
 * Run without Stencil Jest mismatch:
 *   node scripts/dev-5281-poller-storm-demo.mjs
 */

type Status = 'ONGOING' | 'READ' | 'SUCCESS';

type RunStats = {
    checkStatusCalls: number;
    loopsStarted: number;
    peakConcurrentLoops: number;
    statusTransitions: number;
    expectedSingleLoopCalls: number;
};

function runPollerScenario(mode: 'broken' | 'fixed', opts: {intervalMs: number; windowMs: number; readAtMs: number; maxLoops?: number}): RunStats {
    type Ev = {due: number; seq: number; fn: () => void};
    const queue: Ev[] = [];
    let seq = 0;
    let now = 0;
    let concurrentLoops = 0;
    let peakConcurrentLoops = 0;
    let loopsStarted = 0;
    let checkStatusCalls = 0;
    let statusTransitions = 0;
    let result: Status = 'ONGOING';
    let pollingActive = false;
    const maxLoops = opts.maxLoops ?? 200;

    const schedule = (fn: () => void, delay: number) => {
        queue.push({due: now + delay, seq: seq++, fn});
    };

    const onRender = () => {
        if (mode === 'broken') startLoop();
    };

    const setResult = (next: Status) => {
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
            if (now >= opts.readAtMs && result !== 'READ' && result !== 'SUCCESS') {
                if (mode === 'fixed') {
                    setResult('READ');
                } else {
                    result = 'READ';
                    statusTransitions += 1;
                    onRender();
                }
            } else if (result === 'READ' && mode === 'broken') {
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
            schedule(tick, opts.intervalMs);
        };
        schedule(tick, 0);
    };

    if (mode === 'fixed') startLoop();
    onRender();

    while (queue.length) {
        queue.sort((a, b) => a.due - b.due || a.seq - b.seq);
        const due = queue[0].due;
        if (due > opts.windowMs) break;
        now = due;
        const batch: Ev[] = [];
        while (queue.length && queue[0].due === due) batch.push(queue.shift()!);
        for (const ev of batch) ev.fn();
    }

    return {
        checkStatusCalls,
        loopsStarted,
        peakConcurrentLoops,
        statusTransitions,
        expectedSingleLoopCalls: 1 + Math.floor(opts.windowMs / opts.intervalMs)
    };
}

describe('DEV-5281 mobile status poller storm', () => {
    const opts = {intervalMs: 100, windowMs: 1000, readAtMs: 150};

    it('broken model storms; fixed model stays at one loop', () => {
        const broken = runPollerScenario('broken', opts);
        const fixed = runPollerScenario('fixed', opts);
        const ratio = broken.checkStatusCalls / Math.max(fixed.checkStatusCalls, 1);

        // eslint-disable-next-line no-console
        console.log(JSON.stringify({demo: 'DEV-5281', broken, fixed, ratio}, null, 2));

        expect(broken.peakConcurrentLoops).toBeGreaterThan(1);
        expect(broken.checkStatusCalls).toBeGreaterThan(fixed.expectedSingleLoopCalls * 3);

        expect(fixed.loopsStarted).toBe(1);
        expect(fixed.peakConcurrentLoops).toBe(1);
        expect(fixed.checkStatusCalls).toBe(fixed.expectedSingleLoopCalls);
        expect(ratio).toBeGreaterThan(5);
    });
});
