# Where the data and fonts come from

No government data file and no real client's record is in this folder.

| What | Source | Terms |
|---|---|---|
| Lists used to test the reader | [Oklahoma Insurance Department](https://www.oid.ok.gov/property-and-casualty-rate-changes/), rate change reports for 2025 and 2026 | Public records. Not copied here |
| Lists used to test the reader | [Mississippi Insurance Department](https://www.mid.ms.gov/), monthly rate filing bulletins | Public records. Not copied here |
| Lists used in the automated tests | Drawn by `tests/api/papers.ts` in the same layout, with made-up companies | Ours |
| Sample agency, clients, carriers and filings | Made up for this product | Ours |
| Bricolage Grotesque | @fontsource-variable package | SIL Open Font License 1.1 |
| pdf-lib | npm | MIT |
| pdf.js (pdfjs-dist) | npm, Mozilla | Apache-2.0 |

The rest of the packages are listed in `package.json` with their own licences.
