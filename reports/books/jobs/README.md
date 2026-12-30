# Read-only jobs on the server (owner's go 29 Nov 2026 01:59 UK)
Put ONE line in next.txt: `<id> <tool>.mjs [arguments]` — the id must be new (letters, digits, _ -). Within about a minute the
server's publisher runs reports/books/tools/<tool>.mjs at the lowest priority (15 min, 512 MB at most; `DB` = the run's database)
and publishes the printout to the older-data branch as jobs/<id>.txt. Tools must open the database read-only.
