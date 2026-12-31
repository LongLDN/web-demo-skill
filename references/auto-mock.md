# Generate project data before capture

The agent infers the contract from local source. The renderer expands the agent's JSON for each fresh browser context. Both capture paths use the same fields.

1. Trace the requested controls from components through API clients and types. Read schema definitions as text when needed. Note the exact method, URL, query order, response envelope, field types, enum values, authentication checks, and the visible condition that means each result is ready. Do not read secrets, copy real records, query databases or run backend, migration or seed commands.
2. Prefer an existing clean static frontend build. If needed, inspect build scripts and hooks before building a disposable frontend copy with synthetic configuration and no backend credentials. Avoid builds that fetch or change live data. Use only the public static output containing index.html as the root. Keep stories, plans and captures outside it. Bundle required assets locally. For SSR, server actions or native database integrations, isolate the actual frontend components in a temporary static harness with in-memory adapters. If impossible, explain the missing UI or contract and stop before live interaction.
3. Generate realistic synthetic records in the viewer's language for this particular flow. Use fictional names and example.invalid addresses. Pick values that exercise sorting, filters and a distinct, easy-to-find target. Reuse IDs across list, detail, user and history views. Compute chart totals from those same records. For a simulated login or assistant answer, return only invented session data and content. Never enter real credentials.
4. Add the following top-level fields to the scenario or Director brief. Replace all example routes and fields with the contract just observed. Keep the reserved origin, including when the original API uses an absolute URL. Skip live URL scouting. Run commands from the same project directory for planning and capture.

```json
{
  "url": "https://demo.invalid/",
  "autoMock": {
    "root": "./frontend/dist",
    "collections": {
      "orders": {
        "count": 3,
        "fields": {
          "id": "$id",
          "code": "SO-10{id}",
          "customer": { "$cycle": ["Minh", "An", "Lan"] },
          "total": { "$cycle": [120, 250, 130] },
          "lines": [{ "sku": "ITEM-{id}", "quantity": 1 }]
        }
      }
    },
    "routes": {
      "GET /api/orders?page=1": { "items": "$ref:orders", "count": "$ref:orders.length" },
      "GET /api/orders/2": "$ref:orders.1",
      "GET /api/summary": { "total": 500, "count": "$ref:orders.length" },
      "POST /api/orders/2/confirm": { "ok": true },
      "GET /api/orders/2/status": { "$responses": ["pending", "confirmed"] }
    }
  }
}
```

- Each collection generates 1–500 rows. `$id` starts at 1, `{id}` interpolates text, and `$cycle` repeats a list of typed values. Arrays stay arrays. `$ref:` reads an earlier collection with zero-based indexes. Literal JSON works for arbitrary envelopes.
- Routes match method and full URL including query. Relative URLs resolve at the reserved origin. For an absolute API use a key like `GET https://api.example.invalid/v1/items`. Requests are fulfilled locally. A top-level `$responses` advances once per matching request and repeats its last value. It simulates a known sequence independent of request bodies. Account for retries and background refetches. For body-dependent logic use a disposable in-memory frontend adapter.
- The browser context runs offline. Local static files and configured JSON are served by interception. Extensionless navigations fall back to index.html. Other unmatched requests are blocked, service workers disabled and WebSockets closed. Apps that depend on online status or streaming need an offline frontend adapter. This isolation covers capture, not arbitrary project build scripts or live URL mode.
- Preview first. Inspect blocked requests, errors, masks, empty states, totals and the actual result after each interaction. Fix missing data locally and retry in a new take. Never switch to live APIs to clear a warning. Disclose simulated records and outcomes when delivering.
