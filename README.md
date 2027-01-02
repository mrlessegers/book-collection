# Adrian M's Shelf

The working catalogue of Adrian Mendizabal's personal library, live at <https://mendizabal-books.vercel.app/>.

This README describes what is actually in this repository and how to change it. It was written by reading the code and data as they stand on `main` (after PR #41). Where something could not be checked from the sandbox it was written in, that is said explicitly (see [What was not verified](#what-was-not-verified)). For history, standing rules and the to-do list, see [`handoff.md`](handoff.md).

## Contents

1. [What the site is](#1-what-the-site-is)
2. [Stack](#2-stack)
3. [Repository layout](#3-repository-layout)
4. [How the catalogue works](#4-how-the-catalogue-works)
5. [Record conventions](#5-record-conventions)
6. [Other data files](#6-other-data-files)
7. [Pages and layouts](#7-pages-and-layouts)
8. [The admin system](#8-the-admin-system)
9. [Shared admin JavaScript](#9-shared-admin-javascript)
10. [The Edit page](#10-the-edit-page)
11. [Duplicates and related records](#11-duplicates-and-related-records)
12. [Common tasks, step by step](#12-common-tasks-step-by-step)
13. [Running locally, deploying, Vercel setup](#13-running-locally-deploying-vercel-setup)
14. [Troubleshooting](#14-troubleshooting)
15. [Things not to do](#15-things-not-to-do)
16. [What was not verified](#what-was-not-verified)

---

## 1. What the site is

A personal library catalogue built on [CollectionBuilder-GH](https://github.com/CollectionBuilder/collectionbuilder-gh) (Jekyll). Title and tagline come from `_config.yml`: *Adrian M's Shelf, a collection of personally owned bibliographic materials*. `noindex: true` is set, so search engines are asked not to index it.

It does four jobs:

- **Catalogue**: every physical volume has a record (title, creator, ISBN, subjects, condition, disposition, provenance, shelf location).
- **Shelf manager**: where each volume sits, what should move or go.
- **Reading planner**: yearly reading lists ("SciFutural 1 (2022)" to "SciFutural 6 (2027)", plus "Pride Month 2024"), piles, ratings and reviews.
- **Editor**: a password-protected set of pages that edits the catalogue and commits straight to GitHub, so the site rebuilds itself.

There are two kinds of record, and the difference matters (see [section 5](#5-record-conventions)):

| Kind | How to tell | Count on `main` |
|---|---|---|
| Physical shelf record | has a `shelf_location` | 950 |
| Reading-list entry | no `shelf_location` (a wanted or planned book, not yet a shelved volume) | 433 |

Counts were computed from the CSV on `main` and will drift as the catalogue changes.

## 2. Stack

| Layer | What | Where |
|---|---|---|
| Static site | Jekyll 3 via the `github-pages` gem, CollectionBuilder-GH templates, Bootstrap 5, Lunr.js search | `Gemfile`, `_config.yml`, `_layouts/`, `_includes/`, `assets/lib/` |
| Hosting | Vercel (serves the built site and the functions) | dashboard settings; there is **no** `vercel.json` or `package.json` in the repo |
| Serverless functions | Node (CommonJS, global `fetch`), one file per route | `api/` |
| Data | CSV files read by Jekyll at build time and by the admin pages at run time | `_data/` |
| Storage / "database" | This GitHub repository. Saves are commits through the GitHub Contents API | `api/github.js` |

How a change reaches the site: an admin page calls `/api/github`, which commits the changed CSV (or a cover image) to `main`. Vercel sees the commit and rebuilds. The new data appears after the build, usually a minute or two.

Functions in `api/`:

| File | Route | Purpose |
|---|---|---|
| `login.js` | `POST /api/login` | Checks the passphrase, sets the signed session cookie |
| `logout.js` | `POST /api/logout` | Clears the cookie |
| `session.js` | `GET /api/session` | Returns `{admin: true/false}` |
| `github.js` | `POST /api/github` | Admin-only proxy to the GitHub Contents API (allowlisted paths) |
| `lookup.js` | `POST /api/lookup` | Admin-only book lookup by title or ISBN (Open Library and Google Books) |
| `_auth.js` | (not a route) | Shared helpers: cookie signing, checks, JSON replies |

Jekyll itself ignores `api/` (it is in the `exclude:` list of `_config.yml`).

## 3. Repository layout

```
_config.yml              site title, tagline, description, which CSV is the catalogue (metadata: adrians-shelf-metadata)
Gemfile                  github-pages gem
index.md                 home page (layout: home-infographic)
404.html, favicon.ico, sitemap.xml
pages/                   one .md per page; front matter picks the layout and permalink
_layouts/                page templates (see section 7)
_includes/               shared pieces: nav, banner, footer, head, JS snippets
  head/admin-gate.html   front-end admin gate (hides admin links, defines window.ShelfAdmin login/logout)
  collection-nav.html    builds the main menu from _data/config-nav.csv
  collection-banner.html home banner and counts ("N volumes on the shelf")
  collector.html         the bionote block on the About page
_data/                   all CSV/YAML data (section 4 and 6)
_sass/, assets/css/cb.scss   styles; colours come from _data/config-theme-colors.csv and _data/theme.yml
assets/js/
  shelf-data.js          read/modify/commit helpers for the CSVs (section 9)
  shelf-admin.js         reading-list / related / move-to-shelf dialogs (section 9)
  dup-logic.js           duplicate detection rules used by the Possible duplicates page
  lunr-store.js, metadata.min.json   search index generated at build time
assets/data/             CollectionBuilder's generated exports (metadata.csv/json, facets, subjects, ...)
assets/lib/              vendored Bootstrap, Lunr, DataTables, Leaflet, lazysizes
api/                     Vercel serverless functions (section 2, 8)
objects/                 cover images (book_NNNNN.jpg), plus about/, creators/, subjects/ subfolders
docs/ADMIN-SETUP.md      step-by-step for the token and Vercel environment variables
CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, CITATION.cff, LICENSE   upstream CollectionBuilder boilerplate
```

`README.md` is excluded from the Jekyll build (`_config.yml` `exclude:`), so it is not served as a page. `handoff.md` is excluded the same way in the same PR.

## 4. How the catalogue works

### The file

`_data/adrians-shelf-metadata.csv` is the single source of truth. `_config.yml` points at it with `metadata: adrians-shelf-metadata` (filename without `.csv`).

Facts about the file on `main`, measured when this README was written:

- **1,383 real records**, `book_00001` to `book_01384` (one number in that range is unused).
- **101 stray rows at the very end** (rows 1384 to 1484 of the data). They have no `objectid` and no title; the only non-empty cell is `date_shelved` = `12/5/2026`. Jekyll layouts filter on `objectid`, so the site ignores them, but any script that reads the CSV will see 1,484 rows. Filter on `objectid` (see the Python snippet below). Whether to delete them is a decision for the owner; nothing has been changed.
- **CRLF line endings** (`\r\n`). A few fields legitimately contain bare `\n` inside quoted cells (multi-line text).
- Starts with no BOM in the bytes measured (`obj...`). The editor code preserves a BOM if one is present.
- **39 columns.** The 38th, `series`, names a series (for example `World of Tiers`), and the 39th, `reading_order`, is a number (1, 2, 3 ...). The Reading page keeps an author's books together in `reading_order`, shows the number on the cover and the series under the title. The 36th, `pages`, was added by PR #41; the 37th, `monthly_list`, holds a month list such as `January 2027`, separate from `reading_list`, so a book can be on a yearly cycle and a monthly list at once.
- **Sub-groups.** A book with a `series` value sits under a sub-heading of that name inside its block. On the Reading page, in Edit lists, tick books in reading order, type a name in the bar at the bottom and press **Make sub-group**: it sets `series` and numbers them 1, 2, 3 in the order you ticked. **Number in order** only renumbers; **Out of sub-group** clears both.

### The columns (37)

| # | Column | Meaning |
|---|---|---|
| 1 | `objectid` | `book_NNNNN`, five digits. Next id is the highest number + 1 |
| 2 | `filename` | Cover image. Either a file in `objects/` (e.g. `book_00042.jpg`) or a full `https://` URL (used by 433 reading-list entries) |
| 3 | `youtubeid` | CollectionBuilder field, unused |
| 4 | `vimeoid` | CollectionBuilder field, unused |
| 5 | `type` | `Image;StillImage` for records with a cover |
| 6 | `format` | MIME type of the cover: `image/jpeg`, `image/png`, `image/webp` |
| 7 | `isbn` | Digits only (ISBN-10 or 13); blank for 874 records |
| 8 | `title` | See conventions below |
| 9 | `creator` | `Last, First`; several separated by `;`; roles in brackets e.g. `(ed.)` |
| 10 | `publisher` | |
| 11 | `date` | Publication year |
| 12 | `subject` | Semicolon-separated subjects (they become the Subjects pages) |
| 13 | `subcollection` | `Personal Collection`, `Teddy Co Collection`, `Digital Collection` |
| 14 | `reading_list` | Which yearly list the book is on; `Unassigned` when none |
| 15 | `reading_category` | The block inside a list (Goosebumps, SF Masterworks, Regular Block, Theory, General Literature, or a list-specific block such as "Stephen King") |
| 16 | `shelf_location` | Path string, see below. Blank = not a shelved volume |
| 17 | `date_shelved` | `M/D/YYYY` |
| 18 | `condition` | Like new, Browning pages, Brittle pages, Pee damage, Bite marks (rodent) |
| 19 | `disposition` | Permanent, Retained, For Disposal, For Donation, For Sale, For Relocation |
| 20 | `reading_status` | To read, Currently reading, Done, Reference, Did not finish (DNF) |
| 21 | `reading_priority` | Urgent, High, Medium, Low |
| 22 | `target_year` | Four-digit year |
| 23 | `date_started` | |
| 24 | `date_read` | Finish date |
| 25 | `rating` | |
| 26 | `review` | "My take" |
| 27 | `date_acquisition` | |
| 28 | `mode_acquisition` | |
| 29 | `previous_owner` | |
| 30 | `rights` | Cover image credit |
| 31 | `record_history` | Audit trail, see conventions |
| 32 | `notes` | |
| 33 | `image_other` | Other photos of the same title (files in `objects/`, `;`-separated), shown under the main cover |
| 34 | `copies` | Free text about extra copies (e.g. `Copy 1: <location> · <disposition> · <condition> || Copy 2: ...`) |
| 35 | `related` | Semicolon-separated ids of related records, kept symmetric |
| 36 | `pages` | Page count of the owner's copy (PR #41) |

The controlled vocabularies are in `_data/shelf-vocabulary.csv` (section 6).

### Covers

- Files live in `objects/`, named after the record: `book_00042.jpg`. Filenames must be unique; use lowercase and underscores.
- The existing covers are mostly **900 px high** (a sample of 40 files: most exactly 900, a few larger or smaller). The Edit page shrinks an uploaded photo so its longest side is at most 1100 px and saves it as JPEG (quality 0.86). Keep files web-sized; the repo is not a media store (`objects/README.md` suggests keeping `objects/` under about 500 MB).
- A record with `filename` set to an `https://` URL uses that image directly (432 point at `asiburnthebooks.wordpress.com`, 1 at `covers.openlibrary.org`). Those are reading-list entries that have no local file.

### Reading and writing the CSV safely (Python)

Use the standard `csv` module, open with `newline=''`, and write with `lineterminator='\r\n'`. Never rebuild the file with string operations, a spreadsheet "Save as", or an editor that normalises line endings.

```python
import csv

PATH = "_data/adrians-shelf-metadata.csv"

with open(PATH, newline="", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    header = reader.fieldnames
    rows = list(reader)

# ignore the trailing stray rows: keep them in `rows` if you want the file otherwise unchanged
real = [r for r in rows if r["objectid"]]

# next id = highest number + 1
nxt = "book_%05d" % (max(int(r["objectid"][5:]) for r in real) + 1)

# ... change rows here ...

with open(PATH, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=header, lineterminator="\r\n")
    w.writeheader()
    w.writerows(rows)
```

After writing, check that only the intended lines changed:

```bash
git diff --stat
git diff --ignore-cr-at-eol --stat   # should agree; if --stat is huge but this is small, line endings changed
file _data/adrians-shelf-metadata.csv # should say "with CRLF line terminators"
```

The browser editor (`assets/js/shelf-data.js`, `_layouts/edit.html`) does the same job in JavaScript: it detects the file's line ending, keeps a BOM if there is one, quotes cells containing `"`, `,`, `\r` or `\n`, and only changes the records it was asked to change.

## 5. Record conventions

| Field | Convention | Example |
|---|---|---|
| `objectid` | `book_` + 5 digits, never reused; next = max + 1 | `book_01385` |
| `title` | Sentence case, ends with a full stop (the editor and the display strip it where needed) | `The cinema alone: essays on the work of Jean-Luc Godard, 1985-2000.` |
| `creator` | `Last, First`; multiple creators separated by `;`; roles in brackets | `Temple, Michael (ed.); Williams, James S. (ed.)` |
| `series` | Optional series name, shown under the title on the Reading page | `World of Tiers` |
| `reading_order` | Optional number; books of one author are ordered by it (books without one come last) | `3` |
| `monthly_list` | A month list name from `_data/monthly-lists.csv`, or empty. Independent of `reading_list` | `January 2027` |
| `reading_list` | A list name from `_data/reading-lists.csv`, or `Unassigned` (the default) | `Unassigned` |
| `shelf_location` | Path from biggest to smallest, separated by ` - ` (space, hyphen, space). Any depth works | `Sikatuna - Black Boxes - Box Level 1` |
| `date_shelved` | `M/D/YYYY`, no zero padding | `12/19/2026` |
| `record_history` | `YYYY-MM-DD (Created; A. Mendizabal)`. Each later edit appends ` \| YYYY-MM-DD (Edited; name)` (once per day) | `2026-12-19 (Created; A. Mendizabal)` |
| `related` | Other ids, `;`-separated, both directions | `book_00054;book_00100` |

Shelf locations currently in use (count of records): Sikatuna - Shelf Harap ng CR - Level 1 (196); Sikatuna - Bookshelf (Workroom) - Level 2 (129); Sikatuna - Table Shelf sa Kwarto - Table mismo (97); Sikatuna - Shelf Harap ng CR - Level 2 - Back Part (88); Sikatuna - Bookshelf (Workroom) - Level 3 (73); Sikatuna - Ref Shelf - Level 2 (71); Sikatuna - Black Boxes - Box Level 1 (58); Sikatuna - Ref Shelf - Level 3 (54); Sikatuna - Shelf Harap ng CR - Level 2 - Front Part (48); Sikatuna - Ref Shelf - Level 1 (44); Sikatuna - Black Boxes - Box Level 2 (38); Sikatuna - Bookshelf sa lobby (33); Sikatuna - Table Shelf sa Kwarto - Durabox (20); Bicol - Room Bookshelf - Level 1 (1).

Keep the spelling and punctuation of an existing location exactly, or the Shelves page will treat it as a new shelf. The Move-to-shelf dialog offers every location already in use, so prefer it.

Not every existing title follows the full-stop convention (about 910 of 1,484 rows, counting the stray ones, end with a full stop). Follow it for new records; do not bulk-rewrite old ones without asking.

Two kinds of record (standing rule): a physical shelf record (has `shelf_location`) is a different thing from a reading-list entry (no `shelf_location`). A reading-list entry can be linked to the shelf copy through `related`. See [`handoff.md`](handoff.md) for the rules the owner has set.

## 6. Other data files

| File | What it does |
|---|---|
| `_data/merge-decisions.csv` | Columns `group,decision,decided`. A group such as `book_00731+book_00734+book_00740` with decision `separate` means "these look alike but are different books; do not show them as possible duplicates". Writable by the admin API |
| `_data/reading-lists.csv` | Columns `name,status,description,blocks,default,default_show,default_group,notes`. `notes` is JSON, e.g. `{"Regular Block":"Start here"}`, a short note shown after a block or sub-group name; edit it with the **+ note** button in Edit lists. `default` is `1` on the one list the Reading page opens on; `default_show` (e.g. `reading;read`, blank = all) and `default_group` (`stack`, `cycle`, `none`; blank = combined by block) are only read on that row (blank elsewhere; falls back to SciFutural 5 (2026), then the newest list). Currently 7 lists: SciFutural 1 (2022) to SciFutural 4 (2025) `done`, SciFutural 5 (2026) `active`, SciFutural 6 (2027) `planned` (block "Stephen King"), Pride Month 2024 `done`. `blocks` is `;`-separated. Writable by the admin API |
| `_data/monthly-lists.csv` | Columns `name,description`. The monthly lists (`monthly_list` values). Writable by the admin API |
| `_data/shelves.csv` | Optional notes and capacity per location (`location,description,capacity`). A location can be a full path or any prefix ("Sikatuna", "Sikatuna - Ref Shelf"). `capacity` makes a fill bar on the Shelves page |
| `_data/shelf-vocabulary.csv` | `field,value,meaning`: the allowed values for subcollection, disposition, condition, reading_status, reading_priority, target_year, reading_category. The editor builds its drop-downs from it |
| `_data/subjects.csv` | `name,description,image,image_credit`: text and photo for each subject panel. Photos go in `objects/subjects/` |
| `_data/creators.csv` | `name,photo,dates,description,bio,photo_credit,website,wikipedia,wikidata`. The `name` must match the catalogue spelling (`Adorno, Theodor`). Photos go in `objects/creators/` |
| `_data/config-nav.csv` | The main menu (section 12) |
| `_data/config-metadata.csv` | Which fields show on the record page, in which section, and which are links (`browse_link`) |
| `_data/config-browse.csv`, `config-search.csv`, `config-table.csv`, `config-map.csv` | Field settings for the Browse, Search, Data table and Map pages |
| `_data/config-theme-colors.csv` | Bootstrap colour classes (primary `#8a2b1f`, dark `#211d18`, light `#efe7d8`, and so on) |
| `_data/theme.yml` | Theme options: featured image for the home banner (`objects/IMG20220419080528_lowres.jpeg`), subject cloud, timeline, font (Newsreader from Google Fonts), navbar classes, `metadata-export-fields` and `metadata-facets-fields` |
| `_data/admin.yml` | `protected:` list of pages that redirect to the login (`/edit.html`, `/duplicates.html`) |
| `_data/metadata-template.csv`, `shelf-record-template.csv`, `demo-*.csv` | Templates and leftover CollectionBuilder demo data; not used by the live site. `shelf-record-template.csv` has **34** columns (no `isbn`, no `pages`), so it is out of date |

## 7. Pages and layouts

Each page is a small Markdown file in `pages/` whose front matter selects a layout from `_layouts/`.

| Page (URL) | File | Layout | What it does |
|---|---|---|---|
| Home `/` | `index.md` | `home-infographic` | Intro, stats, cover shelf, top subjects, data downloads |
| Browse `/browse.html` | `pages/browse.md` | `browse` | Filterable grid of all records (settings in `config-browse.csv`) |
| Record `/item.html?id=book_00042` | `pages/item.md` | `item` | The record page, built in the browser from the catalogue; shows fields per `config-metadata.csv`; for the admin adds **Edit this record**, **Reading list**, **Related**, **Move to shelf** buttons (PR #40) |
| Reading `/reading.html` | `pages/reading.md` | `reading-grid` | Public cover grid of each reading list, grouped by block; read books tinted. Admin gets **Edit lists**: create/rename/delete lists, add blocks, add books by title/ISBN or by hand, change status and block, and choose which list the page opens on (**Show this list first**, shown with a star in the Cycle menu, plus which statuses and layout it opens with). **Group by** has *Combined, by block* or *Stacked* (each selected list as its own section, newest on top, with its own blocks) |
| Batch edit `/batch.html` | `pages/batch.md` | `batch-grid` | **Admin only.** Spreadsheet for one shelf section at a time (any level of `shelf_location`, all books, or books not on a shelf): click and type, arrows, Shift-select, copy/paste (also from Excel or Sheets), fill down (Ctrl+D), undo, column chooser, sortable headers. Changes are staged and saved in one commit |
| Monthly `/monthly.html` | `pages/monthly.md` | `monthly-grid` | Public cover grid of one month list at a time (month menu, status chips, sort). Admin gets **Edit lists**: new monthly list, rename/delete, add a book from the catalogue, change status, take a book off the month |
| Reading Piles `/to-read.html` | `pages/to-read.md` | `to-read` | Piles: To read (To read + Currently reading), Read (Done + DNF), Reference; sort/filter; flags read books missing a review or rating. `#pile=read` links straight to a pile |
| Shelves `/shelves.html` | `pages/shelves.md` | `shelves` | Shelf map and cards per location, filters; admin buttons on each card. Admin also gets a checkbox on every card and a **Select all** on each group heading; a fixed bottom bar then puts the selected volumes on a reading list (with block and status), takes them off, or adds them to a monthly list, in one commit |
| Timeline `/timeline.html` | `pages/timeline.md` | `date-timeline` | Filter by published, acquired, read, shelved dates or target year |
| Creators `/creators.html`, `/creator.html?name=Last, First` | `creators.md`, `creator.md` | `creators`, `creator` | Author index and one author's page (bio from `creators.csv`) |
| Subjects `/subjects.html`, `/subject.html?name=...` | `subjects.md`, `subject.md` | `subjects`, `subject` | Subject panels and one subject's page |
| Locations `/locations.html` | `pages/locations.md` | `cloud` | Word cloud (CollectionBuilder default) |
| Data `/data.html` | `pages/data.md` | `data` | Sortable table and export (`config-table.csv`) |
| Map `/map.html` | `pages/map.md` | `map` | CollectionBuilder map (not in the menu) |
| Search `/search/` | `pages/search.md` | `search` | Lunr full-text search |
| About `/about.html` | `pages/about.md` | `about` | About text and the collector bionote (front matter `collector:`) |
| Edit records `/edit.html` | `pages/edit.md` | `edit` | The record editor (section 10). Admin only |
| Possible duplicates `/duplicates.html` | `pages/duplicates.md` | `duplicates` | Finds same-title records and lets the admin link them or mark them separate. Admin only |
| Admin login `/login.html` | `pages/login.md` | `default` | Passphrase form |
| `/reading-list.html`, `/lists.html` | `pages/reading-list.md`, `pages/lists.md` | none | **Retired**; redirect to `/reading.html` |

Other layouts in `_layouts/`: `default` (wraps everything: head, banner, nav, footer), `page`, `page-full-width`, `page-narrow`, `timeline`, `timelinejs` (older timeline layouts, left in place, not used by the timeline page).

The admin pages' menu entries are in the "Manage" group of the nav and carry `data-admin-only`, so visitors do not see them.

## 8. The admin system

Login is **server side**. Nothing secret is in the repository.

**Environment variables** (set only in Vercel, Project > Settings > Environment Variables):

| Name | Required | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | yes | The admin passphrase |
| `SESSION_SECRET` | yes | Random string, at least 32 characters (the code refuses anything under 24); signs the cookie |
| `GITHUB_TOKEN` | yes | Fine-grained token for this repo only, permission Contents: Read and write |
| `GITHUB_REPO` | no | Default `mrlessegers/book-collection` |
| `GITHUB_BRANCH` | no | Default `main` |
| `SESSION_HOURS` | no | Default 12 |
| `GOOGLE_BOOKS_KEY` | no | Optional Google API key for `/api/lookup` (works without, with a smaller quota) |

**Flow**

1. `/login.html` posts the passphrase to `/api/login` (header `X-Shelf: 1`). The check uses a constant-time comparison; a wrong passphrase is answered after an 800 ms delay.
2. On success the server sets cookie `shelf_session`: a timestamp plus an HMAC-SHA256 signature made with `SESSION_SECRET`; flags `HttpOnly; Secure; SameSite=Strict`, life `SESSION_HOURS`.
3. The browser also keeps a `localStorage` hint (`shelfAdmin`) only to avoid flicker; it is not security. `_includes/head/admin-gate.html` shows admin-only elements and sends visitors from protected pages (`_data/admin.yml`) to the login. Hiding is a convenience: the real lock is the server.
4. `/api/github` accepts only `POST` with `X-Shelf: 1` **and** a valid admin cookie. It forwards one of:
   - `GET` of `/contents/<path>` or `/git/blobs/<sha>`
   - `PUT` of `/contents/<path>` (commit) with a `message` and base64 `content`
5. **Allowlist of writable paths** (regex in `api/github.js`):
   - `_data/adrians-shelf-metadata.csv`
   - `_data/merge-decisions.csv`
   - `_data/reading-lists.csv`
   - `objects/<name>.(jpg|jpeg|png|webp)` (name: letters, digits, `_ . -`)

   Anything else is refused with 403. The server adds the token, the repo and the branch; the browser never sees the token. Commit messages are cut to 300 characters.
6. Each commit lands on `main`, and Vercel rebuilds.

Rotating: change `ADMIN_PASSWORD` for a new passphrase; change `SESSION_SECRET` to log everyone out; change `GITHUB_TOKEN` for a new token (then revoke the old one). Redeploy after any change, since variables apply only to new deployments. `docs/ADMIN-SETUP.md` has the same steps with the token-creation clicks.

**What is public:** the catalogue CSV and all page code. Only saving and lookups are protected.

## 9. Shared admin JavaScript

### `assets/js/shelf-data.js` (global `ShelfData`)

The commit engine used by the Reading page, the Shelves page, the record page and the Possible duplicates logic.

- `config({api, csv, lists})`: set the API URL and CSV path (pages call this with `/api/github` and `_data/adrians-shelf-metadata.csv`).
- `updateCatalogue(message, fn)` / `updateLists(message, fn)`: read the file from GitHub **fresh**, parse it, call `fn(objs, header)` so the caller edits the row objects, serialise with the file's own line ending (and BOM if present), and commit. If GitHub answers 409/422 (someone else just committed) it retries once. All changes go through one queue, so two clicks never race.
- `nextId(objs)`: highest `book_NNNNN` + 1, keeping the digit width.
- `lastFirst(name)`: `"Ursula K. Le Guin"` to `"Le Guin, Ursula K."`.
- `lookup(q, author)`: calls `/api/lookup`.
- `parseCSV`, `toCSV`, `objsOf`: the CSV helpers.

### `assets/js/shelf-admin.js` (global `ShelfAdmin`)

Three dialogs shared by the Shelves cards and the record page. `ShelfAdmin.init({items, lists, decided, editUrl, refresh, afterShelf})` injects the dialogs and listens for buttons with `data-rl`, `data-rel` or `data-mv`.

| Dialog | What it changes |
|---|---|
| Reading list (`data-rl`) | `reading_list`, `reading_category`, `reading_status`. Setting status Done fills `date_read` with today; Currently reading fills `date_started`. "Not on a reading list" sets `Unassigned` |
| Related (`data-rel`) | `related` on **both** records. Suggests records with a same or similar title; warns if the pair was marked "not related" |
| Move to shelf (`data-mv`) | `shelf_location`, `date_shelved`; adds an `(Edited; ...)` entry to `record_history` when the shelf changes. A "new location" option accepts a fresh path |

### Other JS

`assets/js/dup-logic.js` holds the duplicate-detection and linking rules. `_includes/js/*.html` are the CollectionBuilder per-page scripts (browse, item, timeline, search, map, cloud, table).

## 10. The Edit page

`/edit.html` (admin only) is a record editor that works on a local draft and then saves in one go.

- **List and filters**: search by title, author, id, ISBN or publisher; a filter menu includes *Missing ISBN*, *Missing page count* and *Missing cover image*.
- **Form**: grouped fields with drop-downs from `shelf-vocabulary.csv`, tag inputs for subjects, and warnings (ISBN length and check digit, Amazon `B0...` codes, creator not in `Last, First` form, page count must be a whole number, duplicate title or ISBN on a new record).
- **Cover**: choose an image; it is shrunk to at most 1100 px on its longest side and stored as JPEG.
- **+ Add a book**: creates a draft with the next `book_NNNNN`.
- **Find a book by title** (PR #31): `/api/lookup` searches **Open Library** (editions and covers) and **Google Books** and lists editions with covers; picking one fills title, creator (converted to `Last, First`), ISBN, publisher, pages, the cover and a note saying where the details came from. If the query looks like an ISBN the lookup asks both services by ISBN directly.
- **Fill page counts** (PR #41): for every record with an ISBN and no `pages`, looks the ISBN up in Open Library and Google Books, shows a table, pre-ticks rows where the two agree, and stages the ticked counts in the form. Nothing is saved until **Review & save**. 0 of 1,383 records had a page count when this README was written, and 509 have an ISBN, so that is the pool.
- **Review & save**: lists every change (old value, new value). The "record history" box (ticked by default) appends `YYYY-MM-DD (Edited; name)`. **Save to GitHub** re-reads the live file, checks whether someone changed the same cells since the page loaded (and offers to force), uploads any new covers to `objects/`, then commits the CSV with a message like `Edit 2 records (record editor)`. **Download** gives the CSV instead, for uploading by hand.
- Drafts are kept in the browser's `localStorage` between visits.
- Deep link to a record: `/edit.html#id=book_00042`.

## 11. Duplicates and related records

- A **duplicate** is never merged. Records for the same title stay separate (different copy, edition, volume or disposition) and are **linked** through `related`.
- `related` is a `;`-separated list of ids and is kept **symmetric**: if A lists B, B lists A. The Related dialog and the Possible duplicates page both write both sides.
- `_data/merge-decisions.csv` remembers groups that were reviewed and marked **separate** (not related), so they are not offered again. On `main` there are five:

  | Group | Decision |
  |---|---|
  | `book_00054+book_00100` | separate |
  | `book_00732+book_00774` | separate |
  | `book_00146+book_00661` | separate |
  | `book_00731+book_00734+book_00740` | separate |
  | `book_00207+book_00461` | separate |

- The **Possible duplicates** page (`/duplicates.html`) groups records that share a title and first author and are not yet linked, with **Link as related** and **Not related** buttons.
- When a reading-list book is added, the Reading page looks for copies already on the shelf and links them (PR #34). 284 records currently have a `related` value.
- The `copies` field is free text for extra copies of the same book held in one record (for example the lobby-shelf disposal batch).

## 12. Common tasks, step by step

Everything marked **(admin)** is done in the browser after logging in at `/login.html`; it commits to GitHub and Vercel rebuilds in about a minute. The alternative is a normal branch and pull request (`git`), which is what Claude does.

### Add a book
1. **(admin)** Edit records > **Find a book by title** (or **+ Add a book** to type it). Pick the edition, set `shelf_location` and `date_shelved`, choose subjects.
2. Check title (sentence case, ending with a full stop) and creator (`Last, First`).
3. **Review & save** > **Save to GitHub**.
4. In git: append a row with the Python snippet in section 4; use the next id; set `record_history` to `YYYY-MM-DD (Created; A. Mendizabal)`.

### Add a cover
1. **(admin)** Open the record in Edit records > **Choose cover image**. It is resized, saved as `objects/<objectid>.jpg` on **Save to GitHub**; set `filename` to that name, `format` to `image/jpeg`, `type` to `Image;StillImage`.
2. In git: put the file in `objects/`, about 900 px high, named `book_NNNNN.jpg`, and fill the same three fields.

### Edit a record
**(admin)** Edit records > find it > change fields > **Review & save**. Or open the record page and use **Edit this record** (it opens `/edit.html#id=...`).

### Change reading status or rating
- Status and list: the **Reading list** button on the record page or Shelves card.
- Status and rating: Edit records (`reading_status`, `rating`, `date_read`, `review`).
- The Reading Piles page lists Read books still missing a review or rating.

### Add a shelf or location
1. **(admin)** **Move to shelf** on the record or Shelves card; choose "new location" and type the path, e.g. `Sikatuna - Ref Shelf - Level 4`.
2. Optionally add a row in `_data/shelves.csv` (`location,description,capacity`) for a note and a capacity bar.

### Create a reading list
1. **(admin)** Reading page > **Edit lists** > create a list (name like `SciFutural 7 (2028)`), status planned/active/done, optional blocks.
2. Or add a row to `_data/reading-lists.csv`: `name,status,description,blocks,default,default_show,default_group`.
3. Add books to it from the Reading page (by title/ISBN or by hand) or with the **Reading list** button on a record.

### Change site title, tagline, description
Edit `title`, `tagline`, `description` in `_config.yml`.

### Change colours and fonts
- Colours: `_data/config-theme-colors.csv` (Bootstrap classes).
- Font, text and link colour, navbar classes: `_data/theme.yml` (`base-font-family`, `font-cdn`, `text-color`, `link-color`, `navbar-color`, `navbar-background`).
- Custom styles: `_sass/_custom.scss`, `_sass/_pages.scss`.

### Change the menu
Edit `_data/config-nav.csv`. Columns: `display_name, stub (page URL), dropdown_parent, description, icon (Bootstrap Icons name), also_active (other URLs that highlight this item, `;`-separated)`. A row with no `stub` makes a dropdown group; rows whose `dropdown_parent` names it appear inside. Pages listed in `_data/admin.yml` are hidden from the menu unless you are logged in.

### Change the logo / banner image
There is no logo image; the brand is the site title text. The home banner photo is `featured-image` in `_data/theme.yml` (a path in `objects/`, an `objectid`, or a URL). An organisation logo can be turned on by uncommenting `organization-name`, `organization-link`, `organization-logo-banner`, `organization-logo-nav` in `_config.yml`. `favicon.ico` is at the repo root.

### Change the About text or bionote
Edit `pages/about.md`. The front matter `collector:` block holds name, role, photo (file in `objects/about/`), email, social handles and extra links; the text below the front matter is Markdown.

### Add a page
1. Create `pages/my-page.md` with front matter:
   ```yaml
   ---
   title: My page
   layout: default          # or page, page-narrow, or one of your own layouts
   permalink: /my-page.html
   ---
   ```
2. Add a menu row in `_data/config-nav.csv` (`stub` = `/my-page.html`).
3. To make it admin-only, also add `/my-page.html` to `protected:` in `_data/admin.yml`. Remember that this only hides it.

### Add a field (column) and show it in the UI
1. Add the column header at the end of the CSV, with an empty value in every row, keeping CRLF (use the Python snippet). Do this in one commit.
2. Show it on the record page: add a row to `_data/config-metadata.csv` (`field,display_name,browse_link,external_link,section`).
3. Make it editable: add an entry to the `FIELDS`/form definition in `_layouts/edit.html` (see how `pages` was added in PR #41: a field line, a validation rule, and a filter).
4. If it should be searchable, browsable, or in exports, add it to `config-search.csv`, `config-browse.csv` or `metadata-export-fields` in `theme.yml`.
5. The admin JS reads columns from the file header, so it keeps new columns intact when saving.

### Run it locally
Needs Ruby and Bundler. From the repo root:

```bash
bundle install
bundle exec jekyll serve      # http://127.0.0.1:4000
```

The serverless functions and the login do **not** run under plain Jekyll. To try them, use the Vercel CLI (`vercel dev`) with the three environment variables set in a local, git-ignored environment. Without that, the public pages work and the admin saves do not.

### Deploy
Commit to `main` (or merge a PR). Vercel builds and publishes automatically. Saves from the admin pages are also commits to `main`, so they deploy the same way.

### Set up Vercel environment variables
1. GitHub > Settings > Developer settings > Fine-grained tokens: one token, repository `book-collection` only, permission **Contents: Read and write**, with an expiry.
2. Vercel > the project > Settings > Environment Variables (Production): `ADMIN_PASSWORD`, `SESSION_SECRET` (32+ random characters), `GITHUB_TOKEN`. Mark them Sensitive.
3. **Redeploy.** Variables apply only to new deployments.
4. Open `/login.html` and log in.

Generate a secret locally with:

```bash
openssl rand -base64 48
```

## 13. Running locally, deploying, Vercel setup

See the three tasks above ("Run it locally", "Deploy", "Set up Vercel environment variables"). `docs/ADMIN-SETUP.md` is the short original guide.

## 14. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Jekyll build error mentioning "unquoted new line" in a CSV | A bare `\n` outside quotes, often from a tool that changed line endings. This happened once in `config-metadata.csv` (fixed in PR #17). Rewrite the file with CRLF using the Python snippet |
| Login says "The admin login isn't set up on the server yet" | `ADMIN_PASSWORD` or `SESSION_SECRET` is missing or `SESSION_SECRET` is shorter than 24 characters. Set them and redeploy |
| "That passphrase didn't match." | Wrong passphrase, or the variable was changed but not redeployed |
| Saving says "GITHUB_TOKEN isn't set on the server." | Add it in Vercel and redeploy |
| "GitHub refused the server's token (401/403)" | Token expired, revoked, or lacks Contents: Read and write on this repo. Make a new one, update `GITHUB_TOKEN`, redeploy |
| "Your admin session has ended. Log in again." | The cookie expired (default 12 h) or `SESSION_SECRET` changed |
| "The file changed on GitHub at the same moment" | Two commits collided. Try again; the helper already retries once |
| Edit page says the file on GitHub has changed since the page loaded | Someone saved elsewhere. Read the listed conflicts; choose to save anyway only if your values are the ones you want |
| Saved, but the site shows old data | Wait for the Vercel build (a minute or two); check the deployment in Vercel |
| Lookup finds nothing | Try fewer words, add the author, or search by ISBN. Open Library or Google Books may be down (the result lists which one did not answer). Use "Add it by hand" |
| An admin page redirects to the login | Not logged in, or the session ended |
| Cover does not show | `filename` does not match a file in `objects/` (names are case-sensitive), or the file was not committed |
| A script sees more rows than records | The 101 stray rows at the end of the CSV (section 4). Filter on `objectid` |
| `bundle install` fails | Needs network access to rubygems. The `Gemfile` comments list gems to add (`webrick`, `logger`, `base64`, `ostruct`) if the `github-pages` gem misbehaves on a newer Ruby |

## 15. Things not to do

- **Do not put secrets in the repository.** No passphrase, session secret or GitHub token in any file, commit message, issue or PR. They live only in Vercel environment variables. Claude never handles credentials.
- **Do not hand-edit the catalogue CSV with a tool that changes line endings** (spreadsheet "Save as", many editors, `sed -i` with `\n`). The file is CRLF. Use the Python snippet or the Edit page.
- **Do not merge duplicate records.** Link them through `related`; keep a record per copy, edition, volume or disposition. Use `merge-decisions.csv` for groups that are deliberately separate.
- Do not reuse or renumber an `objectid`.
- Do not add write paths to the allowlist in `api/github.js` without a strong reason; it is the main safeguard.
- Do not treat hiding a menu link as security.
- Do not commit large, unresized photos into `objects/`.
- Do not push to an old branch without first checking it has not already been merged.

## What was not verified

Written from reading the code and data. **Not tested**:

- **A real Jekyll build.** Ruby 3.3.6 is available in the sandbox but the Jekyll gems are not installed and rubygems.org could not be reached, so `bundle exec jekyll build` was never run. Nothing here proves the site builds. The PR history shows a build error once (PR #17, a CSV line-ending problem), which suggests Vercel builds are being watched, but the Vercel build logs were not read.
- **Live calls to GitHub, Open Library and Google Books.** The functions and the admin pages were read, not run against the network.
- **Vercel configuration.** There is no `vercel.json` or `package.json`, so how Vercel builds the Jekyll site (framework preset, build command, output directory, Node version) is set in the Vercel dashboard and is not visible from the repo. Whether the three environment variables are currently set was not checked.
- **Browser behaviour** of the admin pages (dialogs, drafts in `localStorage`) was read, not exercised.
