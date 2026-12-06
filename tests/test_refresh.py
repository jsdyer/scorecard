from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from refresh import assemble, survey, release_rate, RELEASE


class ReceiptTests(unittest.TestCase):
    def test_early_survey_rollover_and_unusual_url(self):
        html = """<meta name="publication_date" content="2023-11-06">
        <table><caption>2.1 What is your forecast for the policy interest rate?</caption>
        <tr><th>2023</th><th>25th percentile of responses</th><th>Median of responses</th>
        <th>75th percentile of responses</th><th>Number of responses</th></tr>
        <tr><td>December</td><td>4</td><td>5</td><td>5</td><td>28</td><th>2024</th></tr>
        <tr><td>January</td><td>4</td><td>5</td><td>5</td><td>28</td></tr></table>"""
        url = "https://www.bankofcanada.ca/2023/11/markets-participants-survey-third-quarter-of-2023/"
        self.assertTrue(RELEASE.fullmatch(url))
        self.assertEqual(list(survey(html,url,"2023 Q3")["forecasts"]),["2023-12","2024-01"])
        with self.assertRaises(ValueError):
            survey(html.replace("<th>2024</th>", ""),url,"2023 Q3")

    def test_dated_announcement(self):
        html = '<meta name="publication_date" content="2024-12-11">target for the overnight rate to 3&frac14;%'
        self.assertEqual(release_rate(html,"2024-12-11"),3.25)
        with self.assertRaises(ValueError):
            release_rate(html,"2024-12-12")

    def test_excludes_releases_on_and_after_decision(self):
        surveys = [dict(edition="test", published=day, url="source", forecasts={"2026-10": {"median": 3}})
                   for day in ["2026-10-01", "2026-10-28", "2026-11-01"]]
        results = assemble(surveys, {"2026-10-28": 2.5}, "2026-11-22")
        self.assertEqual([row["published"] for row in results], ["2026-10-01"])

    def test_only_prior_month_can_enter_undated_comparison(self):
        survey = dict(edition="test", published="2026-11-01", url="source",
                      forecasts={"2026-11": {}, "2026-12": {}})
        rows = assemble([survey], {}, "2026-11-22")
        self.assertEqual([(r["target"], r["actual"]) for r in rows], [("2026-12", None)])

    def test_refuses_to_score_ambiguous_month(self):
        survey = dict(edition="test", published="2026-01-01", url="source", forecasts={"2026-02": {}})
        with self.assertRaisesRegex(ValueError, "Multiple decisions"):
            assemble([survey], {"2026-02-01": 2.5, "2026-02-02": 3.0}, "2026-02-02")
