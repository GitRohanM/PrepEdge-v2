# Applicant list benchmark

Opening the Candidates page used to return every application. With 10,000 synthetic applications, the **initial response size fell from 5,112,279 bytes to 10,748 bytes** (99.79% smaller). The company still sees totals for every stage.

## Reproduce it

From the project root after `npm ci`, run

```sh
npm run bench:applicants
```

The first run may download MongoDB 7.0.24. The [benchmark](response.bench.js) starts a temporary database and supplies a test company ID. It needs no running app, database credentials or AI key. It runs separately from the regular test suite.

## What the command compares

Both handlers receive the same unfiltered `GET /api/company/applicants` request against the same database.

| Version | Response |
| --- | --- |
| [Before pagination at `91e444d`](https://github.com/GitRohanM/PrepEdge-v2/blob/91e444d92fd63cc731c29d7d9bb5299f2637123b/app/api/company/applicants/route.js) | All 10,000 applications, each with its job title. [The saved handler](before.js) keeps this runnable in a shallow clone. |
| [Paginated route at `3cbd444`](https://github.com/GitRohanM/PrepEdge-v2/blob/3cbd4446d2666ad6894498742eeeb3d888180662/app/api/company/applicants/route.js) | The newest 20 applications, pagination metadata and a summary. [MongoDB aggregates](../../lib/hiring/applicants.js) counts across all matching jobs. |

The command runs the saved handler and the [route in your checkout](../../app/api/company/applicants/route.js) with the same models and dependencies. The links above identify the route versions used for the recorded result. Later changes to the current route can change the output.

The [fixture](fixture.js) generates four jobs and 10,000 applications for one company. Seed 42 controls the job, message and shared score. IDs and timestamps are fixed, and every 100 records have the same stage mix. Distinct timestamps keep the newest-first order unambiguous.

Before reporting a result, the benchmark checks the first 20 IDs and full records in order, both totals, all six current stage counts, the four jobs and the hiring funnel. The funnel counts everyone who reached each milestone, so someone hired also counts as shortlisted and interviewed.

## Recorded output

Two local runs with Node.js 24.22.3 and MongoDB 7.0.24 produced the same output.

```json
{
  "seed": 42,
  "before": {
    "rows": 10000,
    "bytes": 5112279
  },
  "after": {
    "rows": 20,
    "bytes": 10748
  },
  "reductionPercent": 99.79,
  "total": 10000,
  "stages": {
    "applied": 4000,
    "reviewed": 2000,
    "shortlisted": 1500,
    "interviewed": 1000,
    "hired": 500,
    "rejected": 1000
  },
  "funnel": [
    10000,
    3000,
    1500,
    500
  ]
}
```

## How to read the result

The test counts UTF-8 bytes directly from each serialized response body before compression, including the summary and pagination fields. The README uses decimal KB and MB. The measurement excludes HTTP headers and later pages. It says nothing about latency or how long MongoDB takes to count the records.

The earlier README reported 8.7 MB and 18 KB without a matching fixture. Message lengths and included fields affect byte counts. The figures above replace that estimate using the published dataset.
