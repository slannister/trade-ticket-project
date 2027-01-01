# TikSwap · 票券交易交流站

A bilingual Next.js marketplace with a Flask API for finding tickets, exchanging items, and contacting sellers. Its search combines keywords, location, minimum quantity and date ranges before paginating the results.

## Try a local demo

Use Python 3.11 and run these commands from the repository root.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python demo.py
```

The API runs on port 5050. It creates 24 fictional listings in memory, ignores the configured database URL and uses a temporary directory for uploads. Stopping the process clears the demo. Use disposable test accounts.

In a second terminal, use Node.js 24 and pnpm 11.

```bash
cd web
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open [TikSwap](http://127.0.0.1:3000/) in your browser.

1. 兩頁各有 12 筆票券。輸入「台中 爵士」並按搜尋，可分別移除兩個關鍵字。
2. 開啟「進階篩選」，把「至少幾張」設為 2，按「套用」。只會剩下「春日爵士音樂會 · 2 張」。
3. 選擇「清除」回到全部票券。註冊測試帳號後，試著收藏一張票，或刊登自己的票券。

## Architecture

- [Next.js App Router](web/app/page.tsx) renders the marketplace in Traditional Chinese or English. It supports light and dark themes, ticket details, saved listings, member profiles, conversation threads and a listing editor with photos. Use the inbox refresh button to retrieve new messages.
- [Next.js rewrites](web/next.config.mjs) route same-origin requests for `/api/*` and `/uploads/*` to Flask. Requests use the existing JSON contract and JWT authentication.
- [Flask](app.py) owns account, ticket and conversation data. The legacy Flask templates remain available on the API port for compatibility. Start the web app on port 3000 for the Next.js interface.
- For persistent development, run `python run.py` instead of the demo. In `web/`, run `TIKSWAP_API_URL=http://127.0.0.1:5000 pnpm dev --hostname 127.0.0.1`. Set the same variable at build time for a production build. Keep both servers local.

## Search contract

`GET /api/listings` returns `data.listings` and `data.pagination`. Try [the filtered demo response](http://127.0.0.1:5050/api/listings?search=%E5%8F%B0%E4%B8%AD+%E7%88%B5%E5%A3%AB&quantity_min=2).

| Query | Behavior |
| --- | --- |
| `search` | Every whitespace-separated term must appear in the title, description or location. Up to 8 distinct terms and 200 characters. Percent and underscore match literally. |
| `category`, `type`, `delivery` | Exact matches. Omit or use `all` to clear a condition. |
| `quantity_min` | Positive whole number. |
| `created_start`, `created_end`, `expires_start`, `expires_end` | Inclusive calendar dates in `YYYY-MM-DD` as stored, without timezone conversion. An expiry filter excludes listings with no expiry. |
| `page`, `per_page` | Start at page 1 with 20 records by default. At most 100 records per page. Newest first, with descending listing ID for ties. |

Invalid numbers, dates and reversed ranges return HTTP 400. The service eager-loads owners for each result page. The browser ignores late responses to superseded requests.

## Run the tests

```bash
python -m unittest discover -s tests -v
```

The Flask tests use a test client and in-memory SQLite. They cover multi-term matching, literal wildcards, end-of-day boundaries, stable pagination, registration, favorites, inquiries and clearing an expiry date. Check the TypeScript frontend separately.

```bash
cd web
pnpm typecheck
pnpm build
```

## API Reference

### Authentication `/api/auth`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/register` | Create account | - |
| POST | `/login` | Sign in | - |
| POST | `/logout` | Sign out | JWT |
| GET | `/me` | Get current user | JWT |
| PUT | `/profile` | Update profile | JWT |
| POST | `/password/reset` | Request reset | - |
| PUT | `/profile/password` | Change password | JWT |

### Listings `/api/listings`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List all (paginated) | - |
| POST | `/` | Create listing | JWT |
| GET | `/mine` | My listings | JWT |
| GET | `/<id>` | Get by ID | - |
| PUT | `/<id>` | Update listing | JWT |
| PUT | `/<id>/status` | Update status | JWT |
| DELETE | `/<id>` | Delete listing | JWT |

### Inquiries `/api/inquiries`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | All conversations | JWT |
| POST | `/` | Send inquiry | - |
| POST | `/<id>/reply` | Reply to thread | JWT |
| GET | `/<id>/replies` | Get replies | JWT |
| GET | `/unread-count` | Unread count | JWT |
| PUT | `/<id>/read` | Mark as read | JWT |

### Favorites `/api/favorites`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List favorites | JWT |
| POST | `/<listing_id>` | Add to favorites | JWT |
| DELETE | `/<listing_id>` | Remove | JWT |

---

## Local configuration

The defaults in [config.py](config.py) are for development. Set `SECRET_KEY` and `JWT_SECRET_KEY` to private values outside version control. The default database lives at `instance/tikswap.db`. Set `DATABASE_URL` to select another SQLAlchemy database. Uploaded files go under `uploads/`.

Password reset email delivery is not configured. This project is for educational use. It does not process payments or verify ticket ownership.
