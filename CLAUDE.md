# Working on this repo

Before analysing, discussing or changing any trading book ("coin A", "AS", "GR", "S10"…), follow the protocol in reports/books/README.md:
read reports/books/LESSONS.md and the book's own file first, then get fresh data (scripts/push-now.txt → data branch), then answer from both, then write the new findings back to the book's file and commit.

Owner's standing rules: facts and statistics only, never agree for the sake of it; UK times; plain explanations; propose code changes and wait for his "go" before pushing; never print or send any key, token or .env value; withdrawals only to his Phantom wallet ARNZSdpFx5PAZBNWK7UJ1pR8P9cK7jNmgX9YwY3rAZXz.

News-burst page order — SEALED by the owner (15 Dec 2026, "forever"): top of the page is always 1) profit boxes (last 1/4/8/12/24 h) + NEW EXIT box, 2) Fast coins (top 5), 3) Open positions (coins we hold), 4) Latest trades; everything else below. Defined once as PAGE_ORDER in reports/books/tools/burst_view.mjs and checked on every page build — never reorder without the owner asking.
