"""The privacy page's promise and the database's nightly deletion must say the same thing."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class RetentionTest(unittest.TestCase):
    def test_the_deletion_job_keeps_what_the_privacy_page_promises(self):
        retention = json.loads((ROOT / "content/shared.json").read_text(encoding="utf-8"))["retention"]
        sql = (ROOT / "supabase/migrations/0003_retention.sql").read_text(encoding="utf-8")
        leads = re.search(r"from public\.leads where created_at < now\(\) - interval '(\d+) months'", sql)
        previews = re.search(r"from public\.previews where created_at < now\(\) - interval '(\d+) days'", sql)
        self.assertIsNotNone(leads, "no deletion job for leads")
        self.assertIsNotNone(previews, "no deletion job for previews")
        self.assertEqual(int(leads.group(1)), retention["leads_months"])
        self.assertEqual(int(previews.group(1)), retention["previews_days"])


if __name__ == "__main__":
    unittest.main()
