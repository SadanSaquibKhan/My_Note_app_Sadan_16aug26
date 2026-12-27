# Cloudflare Free-plan limits (checked 27 Dec 2026)
Read via a fetch tool that summarises pages (some copies stored 26 Dec 2026), so wording is not verbatim.

Sources:
- [W] https://developers.cloudflare.com/workers/platform/limits/ (updated 22 Dec 2026)
- [DL] https://developers.cloudflare.com/d1/platform/limits/ (updated 23 Dec 2026)
- [DP] https://developers.cloudflare.com/d1/platform/pricing/ (updated 30 Oct 2026)
- [DF] https://developers.cloudflare.com/d1/reference/faq/ (search snippet only)
- [RP] https://developers.cloudflare.com/r2/pricing/ (updated 15 Dec 2026)
- [RS] https://developers.cloudflare.com/r2/get-started/ (updated 12 Nov 2026)
- [RA] https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ (updated 8 Dec 2026)
- [BA] https://developers.cloudflare.com/billing/manage/budget-alerts/ (search snippet)
- [SM] https://developers.cloudflare.com/billing/manage/spend-management/ (search snippet)
- [TT] https://developers.cloudflare.com/d1/reference/time-travel/ (updated 8 Dec 2026)
- [RB] https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/ (updated 19 Nov 2026)

## 1. Workers Free
| Item | Value | Src |
|---|---|---|
| Requests | 100,000/day, resets 00:00 UTC; over = Error 1027 | W |
| CPU per request | 10 ms; waiting on network/database calls not counted | W |
| Memory | 128 MB per isolate | W |
| Request body | 100 MB (set by the Cloudflare zone plan) | W |
| Subrequests | 50 per invocation (redirect hops count) | W |
| Internal-service subrequests | 1,000 on Free | W |
| D1/R2 binding calls | Are subrequests (page names R2, KV, D1) | W |

Note: W's definition lists D1/R2 as subrequests and gives both 50 and 1,000. The reading that bindings fall under the 1,000 "internal services" cap is an inference; "internal services" for R2 is not confirmed. DL gives 1,000 D1 queries/invocation on Free, consistent with it.

## 2. D1 Free
| Item | Value | Src |
|---|---|---|
| Rows read / written | 5,000,000 / 100,000 per day | DP |
| Database size / account storage | 500 MB / 5 GB; 10 databases | DL, DP |
| Queries per Worker invocation | 1,000 | DL |
| db.batch() | A whole batch counts as ONE query; other limits apply to each statement; 30 s duration applies to the whole batch | DL |
| Bound parameters per query | 100 | DL |
| SQL statement length | 100,000 bytes | DL |
| String / BLOB / row | 2,000,000 bytes | DL |
| Columns | 100 | DL |
| Query duration | 30 s | DL |
| Rows read, definition | Rows scanned, not rows returned; full scan of 5,000 rows = 5,000 | DP |
| Indexed range query | Reads only the subset scanned (exact count incl. index entries: not confirmed) | DP |
| SELECT MAX(indexed col) | Not confirmed. Check meta.rows_read on a real query | - |
| Extra index on write | +1 written row per index when the write includes the indexed column | DP, DF |
| Daily limit hit | Queries return errors until 00:00 UTC. Storage full: must delete before inserting | DP |

## 3. R2 Standard free tier
| Item | Value | Src |
|---|---|---|
| Storage | 10 GB-month | RP |
| Class A / Class B per month | 1,000,000 / 10,000,000 | RP |
| put / list | Class A (PutObject, ListObjects; multipart calls too) | RP |
| get / head | Class B | RP |
| delete | Free (DeleteObject) | RP |
| Egress | Free (Workers API, S3 API, r2.dev) | RP |
| Price beyond 10 GB | $0.0185/GB-month from 1 Jan 2027; existing pay-as-you-go subscriptions keep $0.015 until 15 Mar 2027 | RP |
| Payment method | R2 subscription needed via a checkout flow, even for free use. Whether a card is mandatory: not confirmed | RS |
| Alert | Budget alerts by email (account-wide, processed daily); they do not cap usage | BA |
| Spending cap | Spending limits exist only for Workers and Durable Objects, not R2 | SM |

## 4. R2 Workers binding (RA)
- put(): ReadableStream, ArrayBuffer, ArrayBufferView, string, null, Blob. A stream must have known length (request body with Content-Length, or FixedLengthStream), else TypeError.
- sha256: option (ArrayBuffer or hex string) used to check integrity of the received object; one hash per put. Behaviour on mismatch (expected: put fails): not confirmed.
- get() range: {offset, length?}, {offset?, length}, {suffix}, or Headers with Range.
- list(): default and max 1,000; check `truncated`.
- Strongly consistent: once put()/delete() resolves, later reads see it globally.

## 5. D1 Time Travel (TT)
- Free: 7 days (Paid 30).
- `wrangler d1 time-travel info DB [--timestamp=...]`
- `wrangler d1 time-travel restore DB --timestamp=UNIX_TS` (or `--bookmark=...`)
- Dashboard restore: not confirmed.

## 6. Workers rollback (RB)
- Dashboard: Workers & Pages > Worker > Deployments > three dots > Rollback. Or `wrangler rollback`.
- 100 most recently published versions; versions older than 30 days may be deleted.
- No plan restriction mentioned (Free availability inferred).
- Bound data (D1/R2) is not rolled back. Blocked if a bound R2 bucket/KV/queue no longer exists, or a Durable Object class change intervened.
