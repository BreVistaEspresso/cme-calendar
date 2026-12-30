# Updater layout
- updater/Data: events.csv (source of truth), registry.csv, search_aliases.csv (acronym -> full name, search only), golden_searches.csv (searches that must work), society_watchlist.csv (societies that must have an upcoming meeting), discovery_log.csv (quarterly discovery rotation)
- updater/tests: check_search.js (blocks publishing on failure), check_coverage.py (labels a run COMPLETE or PARTIAL)
- updater/Protocol/SKILL.md: the monthly update protocol (v0.3, sections 0-20)
- updater/build_kit/scripts: assemble.sh (use DATA_ONLY=1), build_data.py, build_site.py (Design E app), build_pwa.py (retired), calendar_template.jsx, validators
- updater/RUN_PROMPT.md: what the monthly scheduled task executes
- updater/runs: one report per run
- updater/build_kit/site_src: Design E app source (index.html, styles.css, search.js, app.js, fonts, img, icons)
- Repo root: the published PWA (index.html, styles.css, search.js, app.js, sw.js, manifest, icons, fonts/, img/, conferences.json) served by GitHub Pages
Run contract: pass the run date explicitly; publish only when build entries == rows, 0 failures, gates pass and check_search.js exits 0.
