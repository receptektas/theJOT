# What the timings measure

**Two questions matter while reading.** How long until familiar words appear? How much other work happens when you change one note? The timings below are local observations from synthetic content in temporary Chrome for Testing profiles on macOS. They are neither service targets nor a comparison with other extensions.

## Run the current workload

[Build locally](development.md), then run `node tests/measure.mjs` with the same browser setup as the tests. [Raw samples](measurements.json) record Chrome for Testing 159.0.8154.112, a 1200 × 800 viewport and 5,000 generated manual cards. Each row includes all nine samples, including the first. The two clocks start at different points.

| 1.10.1 task | Median | Start → stop |
| --- | ---: | --- |
| Find one card | 55.1 ms | Synthetic input event → one correct rendered card and one more animation frame. Includes the 30 ms debounce. |
| Show 600 matches | 65.1 ms | Navigation time origin → 600 registered automatic ranges and two frames. Includes a local intercepted response with 150 paragraphs and four phrases per paragraph. |

The second test keeps the block count under the rendering threshold. The matcher deliberately limits painted ranges on longer pages. Counting every offscreen range as a condition for readiness would measure the wrong thing. Animation frames approximate visibility. Neither clock measures physical display latency. Browser version, refresh rate, other processes and page structure matter.

## Why the implementation changed

Earlier instrumented runs compared 1.10.0 and 1.10.1 on the same machine. These are historical experiments with separate fixtures and timing boundaries. The current script above does not reconstruct the previous release. The results include slower cases.

| Synthetic workload | 1.10.0 | 1.10.1 |
| --- | ---: | ---: |
| Dense web scan, synchronous work | 664.5 ms | 52.7 ms |
| Blocks visited after one inline visibility change | 2,005 | 1 |
| Full rescans after three note edits across 25 visible tabs | 75 | 0 |
| Aggregate page task time for those edits | 258.86 ms | 13.49 ms |
| 25,000 cards, broad search after sorting | 49.5 ms | 5.0 ms |
| 25,000 cards, filter for repeated text | 2.8 ms | 3.5 ms |
| 25,000 cards, JS heap after forced collection | 10.237 MiB | 10.256 MiB |
| 8-page PDF, first open | 102.6 ms | 108.2 ms |
| 350-page PDF, median reopen | 146.6 ms | 137.9 ms |
| Same PDF, slowest of five reopens | 155.2 ms | 326.9 ms |

- **Web.** One warm-up and seven full scans with 2,000 paragraphs, 5,000 manual cards, 151 saved positions and 3,700 automatic hits. Median excludes dictionary setup, storage, network and painting. A sorted interval index reduces overlap checks. A separate single run used 51 paragraphs per tab and 1,000 cards. Note-only writes avoid rebuilding unrelated dictionaries. A color change can still affect every tab. Task time adds work across tabs and is not an elapsed-time or battery measure.
- **Library.** A 1200 × 820 viewport at 1×, one warm-up and seven synchronous samples per filter. The broad query matched about 98% of cards. Timings exclude debounce and subsequent frames. Reuse of ordering helps repeated searches. The first sort still cost 49.6 ms at 25,000 cards. Retained JS heap excludes browser processes, GPU and document buffers.
- **Reader.** Times run to the first visible text and save indicator. Each file had one first open and five reloads. Long-tail results here are too sparse for a trend. Reusing an immutable original reduced observed write transactions on reopen from two to one. After four password cancellations and three corrupt files, seven PDF worker targets remained in the earlier run and zero in the newer one. Counting targets does not measure RAM.

For changes, repeat both small and dense examples. Record the engine, sample counts, failed runs and exact stop conditions. Report first opens separately from repeat work. [Read about the trade-offs](architecture.md).
