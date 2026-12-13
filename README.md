# Last Transfer · Isla Clara

Two departures show **00:04** at the same quay. On Dec 13 the right one is E8. One second of delay moves the rider to R9, seven minutes later. On Dec 20 the right 00:04 is W3. Can a host show exactly which schedule rows changed its answer?

**[Open the offline explorer](index.html)** locally in a browser. Switch languages, change Sunday, drag the delay, or withhold the exception receipt. The standalone page uses captured records. To verify them independently, run the commands below.

This Apache-2.0 example for [Knolo challenge #294, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294) includes a V5 image, 12 portable MCP receipts, their CLI outputs, and a deterministic answer checker. The data is synthetic and the example uses no hosted model. OpenAI Codex generated the code and fixtures and ran the checks.

## Reproduce

Use Node 24 or newer with npm. Tested on Windows with Node 26.13.1. Only installation requires package registry access. Run from this directory.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm run replay
node read.mjs 2026-12-13 0 en
node read.mjs 2026-12-13 1 es
node read.mjs 2026-12-13 0 en exceptions
```

The first two queries give E8 and R9 respectively. The last deliberately removes one valid read and returns an incomplete result. The language selects the retrieval queries. The CLI column names stay in English. For Spanish explanations choose Español in the browser.

[Replay](replay.mjs) copies six allowlisted UTF-8 files into a fresh directory, explicitly empties the skills, memory and transcript roots, builds and exports with Box, compares the rebuilt bytes, and starts a real stdio server. It searches the pinned mount twice per table, exports with caller redaction, then invokes verify and cite on every result. Fresh artifacts stay under ignored `.runs/`. Receipt IDs, timestamps and bundle digests can change across runs. The image and cited row ranges must agree. Run `npm run view` to regenerate the page after checking the recorded files.

## Pin and recorded CLI results

| Field | Value |
| --- | --- |
| Image | [evidence/files.v5](evidence/files.v5) |
| sha256 | `b6cfd9300325e0a18f14ade7cca9f7ccc0ba895f60467809af1e1dda2f26294b` |
| stateRoot | `sha256-d5ebf00fc86a20116d1b48cb76546abafc09167845edb958242f47c30d00d74e` |
| Query outputs | [English](evidence/en/output.json) · [Español](evidence/es/output.json) |
| Packages | Box 0.1.2, MCP 0.2.4, CLI 6.2.11, Core 6.2.4, Tools 0.2.2 |

Check a single row source with the installed CLI.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/en/exceptions.json --pack evidence/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/en/exceptions.json --pack evidence/files.v5
```

## Why the result changes

L1 arrives at A at 00:01. The walk to B takes 180 seconds. X6 leaves 30 seconds too soon. N2 is drop-off only. Both of the following departures display 00:04 on Sunday.

| Trip | Source clock | Relevant service date on Dec 13 | Decision |
| --- | --- | --- | --- |
| W3 | 24:04:00 | Saturday Dec 12 | Service removed |
| E8 | 00:04:00 | Sunday Dec 13 | Service added, zero seconds to spare |

The next boardable trip, R9, leaves at 00:11. With 420 seconds of delay it remains reachable. At 421 seconds the connection is gone. For Dec 27 neither early service runs. A complete exception table is essential to distinguish an absent entry from a missing read.

## Trust boundary

The six cards use a small, unquoted subset of [GTFS Schedule](https://gtfs.org/documentation/schedule/reference/), including service-day times, weekly schedules, date exceptions, pickup flags and minimum transfer time. They describe an invented fixed UTC−04:00 network, four Sundays in December 2026 and one transfer. Every listed stop time is exact. Only the inbound trip can be delayed. The objective is earliest boardable departure, then earliest arrival. This fixture makes no claims about live transit or daylight-saving changes.

[proof.mjs](proof.mjs) checks the expected image pin, replays the receipt, binds the expected question and table path to the returned chunk and requires full byte coverage. The solver consumes only rows parsed from those bytes. Traces include the Box header and use half-open UTF-8 byte offsets. To infer absence, the solver relies on the complete verified calendar and exception tables and the declared completeness of the fixture. Trust in that declaration and the initial pin is external. A valid receipt establishes integrity. Schedule semantics still need an independent check.

[Eight tests](test.mjs) cover all 4,808 language, date and delay combinations, 27 matching row spans, six leave-one-out cases, substituting another valid receipt, and mismatched pins, inputs and dates.

Based on the Knolo [mount](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [portable receipt](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) workflows. Code and original data are distributed under [Apache-2.0](LICENSE).
