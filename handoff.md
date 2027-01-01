# Handoff: Adrian M's Shelf

Written 2027-01-01 for whoever picks this project up next (a person or a later Claude session). The how-it-works guide is [`README.md`](README.md); this file is about **what has happened, what the rules are, and what is still to do**.

## How to read this file

Every section says where its facts come from:

- **[repo]** checked against the repository, its git log or the GitHub PR list on 2027-01-01.
- **[carried over]** told to Claude in earlier conversations. It is not in the repo and could not be re-checked from this session. Treat it as the owner's word, and confirm before acting on anything that matters.

The Goodreads export and the "Books I read in 2026" document are **not** available in this session (no `/mnt/user-data/uploads` folder, no desktop link), so everything about them is [carried over].

---

## 1. Project in one paragraph [repo]

Adrian M's Shelf (<https://mendizabal-books.vercel.app/>) is Adrian Mendizabal's personal-library catalogue: a Jekyll 3 / CollectionBuilder-GH site on Vercel, with Node serverless functions in `api/` that let a logged-in admin commit catalogue changes to GitHub. Repo: `mrlessegers/book-collection`. The catalogue is `_data/adrians-shelf-metadata.csv`: 1,383 real records (`book_00001` to `book_01384`), 950 of them physical shelf records and 433 reading-list entries without a shelf location, 36 columns. Details in the README.

## 2. What has shipped [repo]

GitHub shows **36 PRs (#6 to #41), all merged; none are open.** PRs #1 to #5 do not appear in the GitHub list and the git history on `main` begins around PR #11's merge, so the earliest work (the first catalogue, the redesign, the first data imports) is not visible here. The PR branch for #6 is named `claude/redesign`, so the redesign seems to have come with or before it.

| PR | Merged | What |
|---|---|---|
| #6 | 2026-12-07 | Admin login with a server-side session, and the GitHub save proxy (`api/*.js`) |
| #7 | 12-08 | Durabox batch 1 (20 books) |
| #8, #9, #10 | 12-08 | "CR Level 2 Back Part" batches: 15, 18 and 56 books |
| #11 | 12-08 | "CR Level 2 Front Part" batches 1-4 (47 books) |
| #12 | 12-08 | Merge duplicate titles; added the Other photos (`image_other`) and Copies (`copies`) fields |
| #13 | 12-08 | Restored reading-list tags; kept the Information Bomb and War and Peace copies separate |
| #14 | 12-09 | Bookshelf sa lobby: 33 pee-damaged books for disposal (`book_00778` to `book_00810`) |
| #15 | 12-12 | Unmerged the earlier merges; added the Possible duplicates decision page |
| #16 | 12-12 | Related records for duplicates; shelf vs reading-list counts |
| #17 | 12-12 | Fixed `config-metadata.csv` line endings (it broke the build: "unquoted new line in line 21") |
| #18, #19 | 12-12 | Public reading-list cover grid; read statuses and dates from Goodreads; blank ratings, reviews, ISBNs, publishers and years filled from the Goodreads export; "Currently reading" layer |
| #20 to #24 | 12-12 | Reading lists imported into the catalogue: Cycle 4 (87 books), Cycle 3 (75), Cycle 2 (57), Pride Month 2024 (31), Cycle 1 (39) |
| #25 to #29 | 12-12 | Reading page: sort control, all-lists view and group-by, Cycle 5 renamed "SciFutural 5 (2026)" (and the other cycles to match), status key as toggle buttons, tick several lists at once |
| #30 | 12-12 | Reading-lists admin page (create future lists, edit current ones) |
| #31 | 12-12 | "Find a book by title" in the record editor (Open Library and Google Books) |
| #32 | 12-12 | Edit reading lists on the Reading page itself; the old `/reading-list.html` and `/lists.html` now redirect |
| #33 | 12-12 | NLP and UP Tuklas catalogue links on the by-hand book form |
| #34 | 12-13 | A newly added reading-list book is linked to copies already on the shelf |
| #35 | 12-18 | **Shelf photo cataloguing, Sikatuna Bookshelf (Workroom) Level 3**: 72 books |
| #36 | 12-18 | **Workroom Level 2**: 130 books (59 + 71 in two commits) and supplied covers |
| #37 | 12-18 | Shelves page: admin buttons for reading list and related materials on each record |
| #38 | 12-18 | **Black Boxes**: 96 books, Box Level 1 = 58 books (`book_01289` to `book_01346`), Box Level 2 = 38 books (`book_01347` to `book_01384`) |
| #39 | 12-23 | Admin **Move to shelf** button on the Shelves page |
| #40 | 12-24 | Reading list, Related and Shelf buttons on the record page, on the "Edit this record" line; shared dialogs moved to `assets/js/shelf-admin.js` |
| #41 | 12-29 | `pages` column (the 36th) and the **Fill page counts** tool on the Edit page |

Not PRs but visible in the log: direct commits from the record editor ("Edit N records (record editor)"), and reading-list commits from the Reading page ("Put X on SciFutural 6 (2027)", "Add block Stephen King to SciFutural 6 (2027)", "Add book: Carrie to SciFutural 6 (2027)").

Things the catalogue numbers show [repo]:

- Level 3 workroom: 73 records now at that location vs 72 in PR #35. The extra one is `book_00666`, an older record (Kafka, *Diaries, 1914-1923*); see the to-do list.
- Level 2 workroom: 129 records now vs 130 in PR #36. Commit `741be8f` moved *Foundation and Earth* to `Bicol - Room Bookshelf - Level 1`, which probably accounts for the difference (an inference; not checked record by record).
- **Enrichment rounds** [carried over, partly visible]: several passes filled ISBNs, publishers, years, ratings and reviews from Goodreads (PR #18 is the one that is visible in git). 874 of 1,383 records still have no ISBN.

## 3. The admin, edit mode and recent tools [repo]

Full description is in the README. In short:

- **Login and security** (PR #6): passphrase checked on the server, HMAC-signed `HttpOnly; Secure; SameSite=Strict` cookie, `X-Shelf: 1` header required on every POST, `/api/github` limited to four kinds of path (the catalogue CSV, `merge-decisions.csv`, `reading-lists.csv`, and cover images in `objects/`). The GitHub token is only in Vercel.
- **Edit mode**: `/edit.html` for any record, plus edit mode on the Reading page ("Edit lists") for reading lists.
- **Reading lists** (PRs #18 to #34): public cover grid at `/reading.html`; lists live in `_data/reading-lists.csv`.
- **Related records** (PRs #16, #37, #40): symmetric `related` field, Related dialog, automatic link from a new reading-list entry to shelf copies.
- **Move to shelf** (PR #39) and **record-page buttons** (PR #40).
- **Pages column and Fill page counts** (PR #41): the column exists but is empty in all 1,383 records; the tool has never been run against live data (see section 8).
- **Goodreads import and check**: PR #18 brought read statuses and dates from the Goodreads export. No script for it is in the repo, so the import was done outside it [carried over].

## 4. The owner's standing rules [carried over]

These were stated by Adrian across earlier conversations. The duplicates rules are also reflected in the repo.

1. **Same title with different dispositions, editions or volumes stays as separate records.** [repo: reflected in PRs #12, #13, #15]
2. **Duplicates are linked through `related`, never merged.** [repo: README section 11]
3. **Keep-separate groups** in `_data/merge-decisions.csv` [repo, verified]:
   - `book_00054` + `book_00100`
   - `book_00732` + `book_00774`
   - `book_00146` + `book_00661`
   - `book_00731` + `book_00734` + `book_00740`
   - `book_00207` + `book_00461`
4. **Physical shelf records** (with `shelf_location`) are distinct from **reading-list entries** (no `shelf_location`). Counts are shown separately on the home banner. [repo for the counts]
5. **Adrian supplies creator bios and subject photos himself.** Claude does not write or source them. (`creators.csv` has 166 creators; many have an empty bio.) [repo for the file; rule carried over]
6. **Claude never handles credentials.** The admin passphrase, session secret and GitHub token are set by Adrian in Vercel. Claude never asks for, stores or commits them.

## 5. Workflow [carried over, partly checked]

- Work on a branch, open a pull request, **Adrian merges**. Claude does not merge.
- Before pushing to an older branch, check whether its PR is already **merged**; if so, start a new branch off `main`. [repo: all 36 PRs are merged, so none of the old branches is safe to reuse]
- Branch names used so far: `claude/<topic>` (for example `claude/page-counts`). This handoff is on `docs/readme-and-handoff`.
- Commit messages end with these two lines (as in PRs #40 and #41) [repo, verified]:

  ```
  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_<id>
  ```

- PR bodies end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)` followed by the session link when known. [The commit lines are verified; the PR-body footer is from the task instructions. Earlier PR bodies were not read.]
- Changes to the CSV go through Python's `csv` module with `newline=''` and `lineterminator='\r\n'`, or through the admin pages (README section 4).

## 6. The 2026 reading-list work [carried over]

None of this is in the repo; it lives in a Claude Docs artifact and in a Goodreads export Adrian uploaded.

- **Document**: a Docs artifact titled **"Books I read in 2026"**, <https://claude.ai/artifact/EJ7PcEAMsioNZfpUR33fNF>. It has been **rebuilt from Goodreads**: **75 books** per Goodreads' *Year in Books*, **19,161 pages**. The books are grouped into tiers: 5 stars, 4 stars, 3 stars, 1-2 stars, and unrated.
- **The Goodreads export** (`/mnt/user-data/uploads/646eb3a6-goodreads_library_export.csv`, from an earlier session) **is older than what Goodreads now shows**. It has **70 books dated 2026**. It is missing:
  - *Foundation and Earth*
  - *Don't Go to Sleep!*
  - *Say Cheese and Die-Again!*
  - the read dates for *Mrs. Dalloway* and *To the Lighthouse*

  So the 75-book figure comes from Goodreads itself, not from the export. Re-export from Goodreads before using the file again.
- **Catalogue vs Goodreads** [repo + carried over]: the catalogue has 75 records whose `date_read` ends in 2026, a count that happens to match but should not be trusted as equal to the Goodreads 75 (it is a string match on the date, and the lists are not the same set; the known gaps below prove it). `SciFutural 5 (2026)` holds 161 records: 66 Done, 2 Currently reading, 93 To read.

## 7. Known data gaps

**Carried over from Adrian's Goodreads comparison:** the catalogue lacks 2026 finish dates for books Goodreads shows as read:

- *Cat's Cradle*
- *Starship & Haiku*
- *Invasion of the Body Snatchers*
- *Berlin Alexanderplatz*
- *The Lathe of Heaven*: `book_00177` is marked Done but has no `date_read` [repo: verified; it has no rating or review either]
- *How to Look at Modern Art*
- *Goodbye Cinema Hello Cinephilia*
- *The Book of the New Sun*, the volumes

**Measured in the repo on 2027-01-01:**

| Gap | Number | Note |
|---|---|---|
| Records without an ISBN | 874 of 1,383 | 509 have one |
| Records with a page count | 0 of 1,383 | `pages` column is new and empty |
| Records with no cover file in `objects/` | 433 | These are the reading-list entries. Their `filename` is an external URL (432 on `asiburnthebooks.wordpress.com`, 1 on `covers.openlibrary.org`), so the covers display but depend on other sites staying up. The "about 433" in the brief matches this |
| Stray rows in the CSV | 101 | The last 101 rows have no `objectid`/title; only `date_shelved` = `12/5/2026`. The site ignores them (layouts filter on `objectid`), but scripts will see them. Not removed: needs Adrian's OK |
| Unlinked entry/shelf pairs | 3 | See the to-do list |
| `shelf-record-template.csv` | out of date | 34 columns; the catalogue has 36 |

## 8. Untested things [repo + sandbox]

The sandbox had no Jekyll, no rubygems access and no GitHub write access from the browser code. So:

- A **real Jekyll build** was never run here, in this session or (as far as Claude's notes show) in earlier ones. Vercel is the only thing that has built the site.
- **Live GitHub API calls** from `api/github.js` and the admin pages were never tested from the sandbox. They work in production only as far as Adrian's own use shows.
- **`/api/lookup`** (Open Library and Google Books) and **Fill page counts** were written against the public APIs' documented shapes; they have not been run here.
- **Vercel settings** (build command, output folder, Node version, whether the three environment variables are set) are not in the repo and were not checked.

## 9. Open to-do list

Things Adrian or the next session should do. Items marked (Adrian) need him.

**Data**

1. **Link the three unlinked entry/shelf pairs** through `related` [repo: verified, none is linked]:
   - `book_00282` (*Caldé of the Long Sun*, SciFutural 5 entry) and `book_00609` (*Calde of the long sun.*, on Table Shelf sa Kwarto)
   - `book_00283` (*Tales of Nevèrÿon*) and `book_00460` (*Tales of Neveryon.*, Shelf Harap ng CR Level 1)
   - `book_00285` (*Flight from Nevèrÿon*) and `book_00530` (*Flight from Neveryon.*, Table Shelf sa Kwarto)

   The accents in the entry titles are why the automatic title match missed them.
2. **Title-and-author page-count lookup** for the 874 records with no ISBN. Fill page counts only works from an ISBN.
3. **Run Fill page counts** on the 509 records that have an ISBN (needs the admin login) and review the result.
4. **Verify `isbn-unverified.csv`** [carried over; this file is not in the repo: check with Adrian where it is].
5. **Own photos for the stand-in covers** `book_00563` (*The rise of Endymion.*) and `book_00597` (*Orang Asli animal tales.*) (Adrian) [carried over]. Both records currently have a cover file.
6. **Confirm the Level 3 Kafka** (`book_00666`, *Diaries, 1914-1923*) is the same copy as the one photographed on the Level 3 shelf (Adrian) [carried over].
7. **A bigger scan of *The World Goes On*'s cover**: the one supplied is only 181x279 (Adrian) [carried over].
8. ***Kuwentong kutsero*: a possible second copy** to check (Adrian) [carried over].
9. **A front cover for *Six years*** (`book_01360`): only a supplied back cover is used for now (PR #38, commit `e954e5e`) (Adrian).
10. **2026 finish dates** for the books listed in section 7, and the **reconciliation** described below.
11. Decide what to do with the 101 stray CSV rows (section 7).

**Site**

12. **Goodreads, Amazon and eBay links on the by-hand add row** of the Reading page, next to the NLP and UP Tuklas links (PR #33). The links are built in `_layouts/reading-grid.html` (the `hd-nlp` and `hd-tuklas` elements).
13. **Vercel environment variables** `ADMIN_PASSWORD`, `SESSION_SECRET`, `GITHUB_TOKEN` must be set by Adrian. `docs/ADMIN-SETUP.md` has the steps. Claude must not be given these values. Whether they are set today is not known from the repo; the admin has presumably been working since PR #6 but this was not checked.
14. Update `_data/shelf-record-template.csv` to 36 columns (low priority).

## 10. Catalogue vs Goodreads reconciliation (idea, not built) [carried over]

Sync **read dates and ratings from Goodreads into the catalogue** so the catalogue stops lagging:

1. Export a fresh Goodreads CSV (the old one is stale, section 6).
2. Match by ISBN first, then by normalised title + author (strip accents, articles and subtitles, the way `shelf-admin.js`'s `normT` does for its related-record suggestions).
3. For each match, propose `date_read`, `rating`, `reading_status` where the catalogue is empty or differs; show a review table; never overwrite an existing catalogue value without approval.
4. Apply through the Python `csv` recipe in the README, or build it as an admin tool beside Fill page counts.

The known mismatches in section 7 are the test cases.

## 11. Ideas discussed for further building [carried over]

The brief asks for these to be recorded; none is built.

- The Goodreads reconciliation above, as a page with a review-and-apply step.
- Title-and-author page-count lookup (to-do 2), in the same Fill page counts table.
- A "reading stats" page built from `date_read`, `pages` and `rating` (books and pages per year), which would also let the Goodreads *Year in Books* figures (75 books, 19,161 pages for 2026) be checked against the catalogue once `pages` is filled.
- Hosting the 433 hotlinked covers in `objects/` so they do not depend on the blog.
- Cleaning the CSV: remove the 101 stray rows; a small validation script that checks ids, CRLF, `related` symmetry and vocabulary values before merge.

(These are the ideas recoverable from the brief and the repo; earlier conversations may have had more, which this session could not see.)

## 12. Where to start

1. Read `README.md` sections 4, 8 and 9.
2. Confirm with Adrian that the Vercel variables are set, and ask for a fresh Goodreads export.
3. Do the three `related` links (to-do 1): small, safe, concrete.
4. Then the Fill page counts run, and the reconciliation.
5. Open a PR for each; Adrian merges.
