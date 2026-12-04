# ThreadNest: Re-Embedding Pipeline and Cost Logger (Mini Project)

ThreadNest has a working `/search` endpoint over ada-002 vectors in `posts_embeddings.embedding`. You will upgrade it to `text-embedding-3-small` **without taking search offline**: add a second vector column, fill it in resumable batches, switch the search column with a flag, and log an estimate of embedding workload.

## What you will build

The schema SQL is supplied. There are **six TODOs** in three files:

| File | TODOs | Job |
|---|---|---|
| `src/backfill.js` | 1 to 4 | Read the checkpoint, fetch the next 50 rows with no new vector, save progress, pause 200 ms |
| `src/routes/search.js` | 1 | Choose `embedding` or `embedding_v2` from `EMBEDDING_VERSION` |
| `src/embed.js` | 1 | Insert one estimated-workload row into `embedding_costs` |

## Prerequisites

- Node.js 20 or newer
- PostgreSQL with pgvector, and your own populated `posts_embeddings` table with ada-002 vectors in `embedding`
- Redis
- An OpenAI key with embedding access

`npm test` needs none of these services. The backfill and live search do.

## Setup

1. **Fork** this repository to your own GitHub account, then clone your fork.
2. Create a branch: `git checkout -b feat/reembedding-pipeline`
3. `cp .env.example .env` and fill in your values. Never commit `.env`.
4. `npm install`
5. `node verify.js` confirms your table has rows.
6. Run the supplied `src/migrate.sql` with your PostgreSQL client, for example `psql $DATABASE_URL -f src/migrate.sql`. It adds `embedding_v2`, `job_progress` and `embedding_costs`. It does not remove the old column.
7. Complete the six TODOs.
8. `npm test` runs four small offline checks.

## Run the migration

Model and column must be paired. The version flag chooses the column. `EMBEDDING_MODEL` chooses the model that embeds the question and the backfill text.

| Path | EMBEDDING_VERSION | EMBEDDING_MODEL |
|---|---|---|
| Old search | `v1` | `text-embedding-ada-002` |
| New search | `v2` | `text-embedding-3-small` |
| Backfill | not used | `text-embedding-3-small` |

Values already set in your shell take priority over `.env`, so you can set them per command.

```bash
# 1. Fill embedding_v2 using the NEW model
EMBEDDING_MODEL=text-embedding-3-small npm run backfill

# 2. Stop it partway (Ctrl+C), then run the same command again. It resumes.

# 3. Validate old search
EMBEDDING_VERSION=v1 EMBEDDING_MODEL=text-embedding-ada-002 npm start
# second terminal:
EMBEDDING_VERSION=v1 npm run questions

# 4. Validate new search (restart the server with the new pair)
EMBEDDING_VERSION=v2 EMBEDDING_MODEL=text-embedding-3-small npm start
# second terminal:
EMBEDDING_VERSION=v2 npm run questions
```

On Windows PowerShell, set variables first, for example `$env:EMBEDDING_MODEL="text-embedding-3-small"`, then run the command.

## Validate

- Keep `GET /search?q=` and `{ results, latencyMs }` unchanged.
- Keep the old `embedding` column. Do not drop it in this assignment.
- After a stop and restart, rows with a saved new vector are skipped. A response lost before its vector was saved can still be requested again.
- Compare the five search outputs for the two paired configurations.
- Inspect `embedding_costs` and explain what the estimate does and does not measure.

## About the cost log

The embedding helper returns a vector without cache-hit metadata. Your logger therefore records **estimated workload per helper call, including cache hits**. It is not billed API spend. The `0.02` per million tokens figure is illustrative, and characters divided by four is not an exact token count. A logging failure is non-fatal and can leave a missing row.

## Submission

Push your branch to **your own fork** and submit your **repository link**. Do not open a Pull Request against this repository. Include in your README: test output, checkpoint and row-count evidence before and after stop and resume, the five search outputs for both pairs (state both environment settings), and your estimate total labelled as an estimated workload value, not billed spend. Never commit `.env` or credentials.

## Note on the offline tests

The four tests in `test/pipeline.test.js` illustrate the flag, logger and checkpoint ideas with copied logic. They do not import your modules, so they can pass while your TODOs are unfinished. Use code review and the live run to prove your implementation works.

## Run evidence

### Offline tests

```text
✔ feature flag selects embedding_v2 when set
✔ feature flag selects embedding when version is v1 or unset
✔ cost logger inserts row with correct structure (mock)
✔ resumable backfill reads and writes checkpoint
ℹ tests 4
ℹ pass 4
ℹ fail 0
```

These tests verify the sample flag, cost-row shape and checkpoint behavior without external services; they do not execute the application modules or prove the database migration, API calls, live search results or resume behavior against a real table.

### Live backfill and search

Live evidence was not collected in this environment: there is no configured `.env` or connected LU3 PostgreSQL/Redis/OpenAI setup. Consequently, no backfill was started and no search requests were made.

| Observation | Result |
|---|---|
| `job_progress` and `embedding_v2` count before stopping | Not run |
| `job_progress` and `embedding_v2` count after restart | Not run |
| `job_progress` and `embedding_v2` count after completion | Not run |
| Five searches (`EMBEDDING_VERSION=v1`, `EMBEDDING_MODEL=text-embedding-ada-002`) | Not run |
| Five searches (`EMBEDDING_VERSION=v2`, `EMBEDDING_MODEL=text-embedding-3-small`) | Not run |
| **estimated workload value** | Not available; no live embedding calls were made |

### Interpretation

On restart, the backfill reads its saved `last_id` and queries only later rows, while the `embedding_v2 IS NULL` condition avoids rows whose new vectors were already written. The checkpoint is saved only after the batch vectors are stored, so a response that was obtained but not saved can be requested again after a crash. The search flag and embedding model must be switched together because the query vector must be in the same model's vector space as the selected column. The cost log totals estimated helper-call workload, not an OpenAI bill: characters divided by four is only a rough token estimate and the price is illustrative. It also logs cache hits, which do not necessarily represent provider API usage.
