# English receipts

Each named JSON file records one query against the same pinned image. The query language changes the search terms. It does not change the timetable. [output.json](output.json) pairs the six searches with recorded verification and citation results.

To check what is missing, run the following from the project root after installation.

```sh
node read.mjs 2026-12-13 0 en
node read.mjs 2026-12-13 0 en exceptions
```

The first result selects E8. The second withholds one receipt. Five valid checks are insufficient to decide whether the Saturday departure was canceled.
