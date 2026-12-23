# Policy Rate Scorecard

[Open Policy Rate Scorecard](https://coolcode.ca/scorecard/) · [Download the complete dataset](https://coolcode.ca/scorecard/data/scorecard.json) · [BankRate Lab](https://coolcode.ca/bankrates/)

Compare the interest rate that Canadian market participants expected with the target for the overnight rate the Bank of Canada eventually announced.

<!-- coolcode:guide -->
Compare the last public forecast with the rate already known when the survey came out. Try 2024, then open December to see how the median moved before the cut. Switch to forecasts published at least 90 days ahead, or open the next pending month.
<!-- /coolcode:guide -->

At the top, slide through completed meetings to compare the latest eligible median with each announced rate. Open the selected month for the survey history. This overview spans all years regardless of the filters below. In a multi-decision view, select **Largest gaps first** to sort the chart, table and CSV by absolute forecast error. The view link keeps this order. Ties show the most recent meeting first.

## Coverage and method

- Quarterly Market Participants Survey releases from 2022 Q4 onward. The first was published on February 6, 2023, after the January decision. March 2023 is the first eligible decision. Each Thursday a collector re-reads the survey archive and updates the saved decisions. Retrieval is dated in UTC.
- Only individually named months in policy interest rate question 2.1 enter the tool. Rows for calendar quarters and longer horizons have different meanings. Eligible releases must be public strictly before the relevant decision day. A same-month forecast with no verified decision date stays out until eligibility can be established.
- Each receipt includes the edition and publication date, survey URL, target month, lower quartile, median, upper quartile, respondent count, decision date and announced target. Pending outcomes have null dates and values. Percentage rates use published precision.
- The actual is the announced target rate, including unchanged decisions. The [decision archive](https://coolcode.ca/scorecard/history/) links each original announcement. Its date is the announcement date. Changes generally become effective one day later.
- Signed error in basis points is 100 times (median minus actual). The overall view picks the last public edition for each completed decision, so repeated forecasts cannot give one meeting extra weight.
- The collector validates the source headings and quarterly sequence. An ambiguous decision month or a lost historical result fails the refresh and retains the previous snapshot.

- The [no-change comparison](https://coolcode.ca/scorecard/?view=latest#results) holds the last announced rate strictly before publication through the target date. This gives both guesses the same starting date for a public reader. Respondents themselves answered earlier. We compare absolute gaps, include exact matches as zero, count ties separately and include both endpoints of the middle half.
- The [first public view](https://coolcode.ca/scorecard/?view=first#results) uses the earliest eligible publication per decision. The [90-day view](https://coolcode.ca/scorecard/?view=90#results) takes the latest publication at least 90 calendar days before each announcement, omitting months that have none. The single-decision view shows every eligible release. The CSV includes the baseline rate, source links and lead time.
- Example. The last public median for [December 2024](https://coolcode.ca/scorecard/?target=2024-12#results) was 3.75%. The Bank announced 3.25%, a gap of 50 basis points. The rolling score and the next pending shortcut update from the snapshot.

## Expand or customize

`scripts/announcements.json` seeds the older decisions that have left the rolling table. Each entry was checked against its dated Bank release, including January 2023 for the first comparison. Use `python scripts/refresh.py --verify-announcements` to recheck all original releases. Weekly runs check new announcements, retain historical decisions in the snapshot and fail before replacing it if evidence is missing. Review the date and rate parser if the Bank changes its announcement format. Earlier surveys sometimes put the next year heading at the end of the December row. The collector reads that heading explicitly and accepts the Bank’s unusual “markets-participants” URL for 2023 Q3.

To add a comparison horizon, update the view selector in `web/index.html`, the selection rule in `web/model.mjs` and tests. Run the checks below and `python tests/browser_smoke.py` with Chromium installed. Commit source, tests and verified data to main. The build generates the archive and sitemap offline. Only fixed comparison selections enter the link. The CSV is assembled on the device.

## Sources and reuse

Source: Bank of Canada. CoolCode selected, reformatted and matched two sources. The Bank’s [Market Participants Survey archive](https://www.bankofcanada.ca/content_type/publications/market-participants-survey/) links individual source tables. The [policy interest rate](https://www.bankofcanada.ca/core-functions/monetary-policy/key-interest-rate/) page lists dated decisions. [Bank of Canada terms](https://www.bankofcanada.ca/terms/) apply to Bank material. CoolCode is independent of the Bank.

## Run

Use Python 3.12 and a recent Node version. Run `python scripts/refresh.py` to update the checked-in dataset through public HTTPS endpoints. Run `node --test tests/*.test.mjs`, `python -m unittest discover -s tests -v` and `python scripts/build.py`. Serve `dist/` with any static HTTP server. The built site works from its project subpath. Selecting a month and exporting CSV take place in the browser.

GitHub Actions runs the source refresh weekly with a manual trigger, commits a verified snapshot and triggers the Pages workflow. The Pages workflow validates a build offline and exercises navigation and export in Chromium before deployment.

To republish a saved decision, run **Browser tool · Check and publish** on `main`. This reads the current branch at checkout, since a dispatch immediately after a refresh can still refer to the previous commit. The build summary records the revision checked out. Verify the newest row in the decision archive against the saved snapshot. Republishing makes no Bank data request.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/scorecard/actions) with the [published freshness data](https://coolcode.ca/scorecard/data/scorecard.json).
<!-- /schedule-reliability -->
