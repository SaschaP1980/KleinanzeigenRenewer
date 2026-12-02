#!/usr/bin/env python3
"""KAR-259 release admission/dispatch witnesses; no network or publication."""
import copy
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import kar_release_preflight as k

VERSION = "2.0.11.6"


class ReleaseContract(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git("init", "-b", "main")
        self.git("config", "user.name", "KAR fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        self.metadata("2.0.8.0")
        self.git("add", ".")
        self.git("commit", "-m", "old")
        self.old = self.git("rev-parse", "HEAD")
        self.git("checkout", "-b", "work/KAR-253")
        self.metadata(VERSION)
        (self.root / "src").mkdir()
        (self.root / "src/main.js").write_text("fixture runtime\n")
        (self.root / "release" / ("kleinanzeigen-renewal-chrome-v" + VERSION + ".zip")).write_bytes(b"fixture archive, not release bytes")
        self.git("add", ".")
        self.git("commit", "-m", "accepted product")
        self.work = self.git("rev-parse", "HEAD")
        self.git("checkout", "main")
        self.git("merge", "--no-ff", "work/KAR-253", "-m", "product merge")
        self.anchor = self.git("rev-parse", "HEAD")
        (self.root / "tools.txt").write_text("release-only correction")
        self.git("add", "tools.txt")
        self.git("commit", "-m", "release tooling")
        self.main = self.git("rev-parse", "HEAD")
        self.env = {"GITHUB_REPOSITORY": k.REPO, "GITHUB_REF": "refs/heads/main", "GITHUB_SHA": self.main,
                    "GITHUB_EVENT_NAME": "issue_comment", "GITHUB_RUN_ATTEMPT": "1", "GITHUB_ACTOR_ID": str(k.OWNER_ID)}
        self.pr = {"number": 254, "merged": True, "merge_commit_sha": self.anchor,
                   "base": {"ref": "main", "repo": {"full_name": k.REPO}},
                   "head": {"ref": "work/KAR-253", "sha": self.work, "repo": {"full_name": k.REPO}}}
        self.owner = {"id": k.OWNER_ID, "type": "User"}
        self.now = datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc)
        self.issue = {"number": 253, "id": 2530, "state": "open", "repository_url": k.API}
        self.comment = {"id": 25901, "issue_url": k.API + "/issues/253", "author_association": "OWNER",
                        "user": self.owner, "created_at": "2026-12-02T11:59:30Z", "updated_at": "2026-12-02T11:59:30Z",
                        "body": "/kar-release work main=" + self.main + " version=" + VERSION + " pr=254"}
        self.event = {"action": "created", "repository": {"full_name": k.REPO}, "sender": self.owner,
                      "issue": copy.deepcopy(self.issue), "comment": copy.deepcopy(self.comment)}
        self.invocations = []
        self.overrides = {}
        self.tags = ["v1.23.22", "v1.23.23", "v1.23.24", "v1.23.48", "v1.25.36", "v2.0.8.0"]

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, text=True, stderr=subprocess.PIPE).strip()

    def metadata(self, version):
        npm = ".".join(version.split(".")[:3])
        data = {"manifest.json": {"version": version}, "package.json": {"version": npm, "displayVersion": version},
                "package-lock.json": {"version": npm, "packages": {"": {"version": npm}}},
                "release/release-spec.json": {"version": version, "packageVersion": version}}
        for path, obj in data.items():
            dest = self.root / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(json.dumps(obj))

    def api(self, path, allow_missing=False):
        if path in self.overrides:
            return copy.deepcopy(self.overrides[path])
        if path == "/git/ref/heads/main":
            return {"object": {"sha": self.main}}
        if path in ("/releases/tags/v" + VERSION, "/git/ref/tags/v" + VERSION):
            if allow_missing:
                return None
        if path == "/git/matching-refs/tags/v":
            return [{"ref": "refs/tags/" + x} for x in self.tags]
        if path == "/pulls/254":
            return copy.deepcopy(self.pr)
        if path == "/issues/comments/25901":
            return copy.deepcopy(self.comment)
        if path == "/issues/253":
            return copy.deepcopy(self.issue)
        if path == "/actions/workflows/kar-release.yml/runs?head_sha=" + self.main + "&per_page=100":
            return {"total_count": 0, "workflow_runs": []}
        if path == "/actions/workflows/kar-ci.yml/runs?head_sha=" + self.main + "&status=success&per_page=100":
            return {"workflow_runs": [self.run_record("kar-ci.yml", self.main, "main", "push", 100)]}
        if path == "/actions/workflows/kar-work-pr.yml/runs?head_sha=" + self.work + "&status=success&per_page=100":
            return {"workflow_runs": [self.run_record("kar-work-pr.yml", self.work, "work/KAR-253", "pull_request", 101)]}
        if path in ("/actions/runs/100/jobs?per_page=100", "/actions/runs/101/jobs?per_page=100"):
            names = [k.MAIN_JOB] if "/100/" in path else sorted(k.WORK_JOBS)
            return {"total_count": len(names), "jobs": [{"name": n, "status": "completed", "conclusion": "success"} for n in names]}
        if path == "/commits/" + self.anchor + "/pulls":
            return []
        raise AssertionError("unexpected read " + path)

    def run_record(self, workflow, sha, branch, event, run_id):
        return {"id": run_id, "path": ".github/workflows/" + workflow, "head_sha": sha,
                "head_branch": branch, "repository": {"full_name": k.REPO}, "event": event,
                "status": "completed", "conclusion": "success", "pull_requests": []}

    def check(self, mode="work", pr="254", sha=None, version=VERSION):
        return k.preflight(mode, sha or self.main, version, pr, root=self.root,
                           get=self.api, git_read=self.git, env=self.env)

    def dispatch(self):
        return k.dispatch_release(self.event, self.env, self.api, self.git, self.root,
                                  self.now, self.invocations.append)

    def test_work_release_after_tooling_merge(self):
        result = self.check()
        self.assertEqual(result["productAnchor"], self.anchor)
        self.assertEqual((result["workRun"], result["mainRun"]), (101, 100))

    def test_authorized_owner_dispatch(self):
        result = self.dispatch()
        self.assertEqual(result["commandComment"], 25901)
        self.assertEqual(self.invocations, [["gh", "workflow", "run", "kar-release.yml", "--ref", "main",
            "-f", "mode=work", "-f", "expected_main_sha=" + self.main,
            "-f", "expected_version=" + VERSION, "-f", "product_pr=254"]])

    def test_fast_cannot_relabel_work(self):
        with self.assertRaisesRegex(ValueError, "Fast release requires direct product commit"):
            self.check("fast", "none")

    def test_fast_direct_commit(self):
        self.git("reset", "--hard", self.old)
        self.git("cherry-pick", self.work)
        self.anchor = self.main = self.git("rev-parse", "HEAD")
        self.env["GITHUB_SHA"] = self.main
        proof = self.check("fast", "none")
        self.assertIsNone(proof["workRun"])
        self.assertEqual(proof["productAnchor"], self.anchor)

    def test_wrong_work_provenance(self):
        original = copy.deepcopy(self.pr)
        for key, value in (("merged", False), ("merge_commit_sha", self.main), ("number", 999)):
            with self.subTest(key=key):
                self.pr = copy.deepcopy(original)
                self.pr[key] = value
                with self.assertRaises(ValueError):
                    self.check()
        self.pr = original
        with self.assertRaises(ValueError):
            self.check(pr="none")

    def test_wrong_version_or_source(self):
        for version in ("2.0.11.5", "2.0.11", "2.0.11.06"):
            with self.subTest(version=version), self.assertRaises(ValueError):
                self.check(version=version)
        with self.assertRaises(ValueError):
            self.check(sha=self.old)

    def test_product_drift_after_anchor(self):
        (self.root / "src/main.js").write_text("unaccepted runtime\n")
        self.git("add", ".")
        self.git("commit", "-m", "product drift")
        self.main = self.git("rev-parse", "HEAD")
        self.env["GITHUB_SHA"] = self.main
        with self.assertRaisesRegex(ValueError, "product/metadata/archive changed"):
            self.check()

    def test_missing_or_duplicate_publication(self):
        for path in ("/releases/tags/v" + VERSION, "/git/ref/tags/v" + VERSION):
            with self.subTest(path=path):
                self.overrides[path] = {"existing": True}
                with self.assertRaises(ValueError):
                    self.check()
                self.overrides.clear()
        self.tags.append("v2.0.11.7")
        with self.assertRaises(ValueError):
            self.check()

    def test_failed_or_incomplete_ci(self):
        for run in ("100", "101"):
            path = "/actions/runs/" + run + "/jobs?per_page=100"
            jobs = self.api(path)
            for change in ("failure", "skipped", "missing"):
                with self.subTest(run=run, change=change):
                    result = copy.deepcopy(jobs)
                    if change == "missing":
                        result["jobs"].pop()
                    else:
                        result["jobs"][0]["conclusion"] = change
                    self.overrides[path] = result
                    with self.assertRaisesRegex(ValueError, "mandatory exact-source CI"):
                        self.check()
                    self.overrides.clear()

    def test_stale_main(self):
        self.overrides["/git/ref/heads/main"] = {"object": {"sha": self.old}}
        with self.assertRaisesRegex(ValueError, "main SHA changed"):
            self.dispatch()
        self.assertEqual(self.invocations, [])

    def test_owner_event_negatives(self):
        for key, value in (("GITHUB_ACTOR_ID", "999"), ("GITHUB_RUN_ATTEMPT", "2"),
                           ("GITHUB_EVENT_NAME", "push"), ("GITHUB_REF", "refs/heads/foreign")):
            with self.subTest(key=key):
                old = self.env[key]
                self.env[key] = value
                with self.assertRaises(ValueError):
                    self.dispatch()
                self.env[key] = old
        for key, value in (("author_association", "MEMBER"), ("updated_at", "2026-12-02T12:00:00Z"),
                           ("body", self.comment["body"] + " extra")):
            with self.subTest(key=key):
                event = copy.deepcopy(self.event)
                self.event["comment"][key] = value
                with self.assertRaises(ValueError):
                    self.dispatch()
                self.event = event
        self.assertEqual(self.invocations, [])

    def test_stale_or_edited_live_comment(self):
        self.comment["updated_at"] = "2026-12-02T12:00:00Z"
        with self.assertRaises(ValueError):
            self.dispatch()
        self.comment["updated_at"] = self.comment["created_at"]
        self.now = datetime(2026, 12, 2, 12, 11, tzinfo=timezone.utc)
        with self.assertRaises(ValueError):
            self.dispatch()
        self.assertEqual(self.invocations, [])

    def test_incomplete_or_active_release_inventory(self):
        path = "/actions/workflows/kar-release.yml/runs?head_sha=" + self.main + "&per_page=100"
        for value in ({"total_count": 1, "workflow_runs": [{"status": "queued"}]},
                      {"total_count": 2, "workflow_runs": [{"status": "completed"}]}):
            self.overrides[path] = value
            with self.assertRaises(ValueError):
                self.dispatch()
        self.assertEqual(self.invocations, [])

    def test_dispatch_wiring_is_nonpublishing(self):
        root = Path(__file__).resolve().parents[1]
        dispatch = (root / ".github/workflows/kar-release-dispatch.yml").read_text()
        release = (root / ".github/workflows/kar-release.yml").read_text()
        self.assertIn("issue_comment:", dispatch)
        self.assertIn("actions: write", dispatch)
        self.assertNotIn("contents: write", dispatch)
        self.assertNotIn("gh release create", dispatch)
        self.assertIn("scripts/kar_release_preflight.py dispatch", dispatch)
        self.assertEqual(release.count("scripts/kar_release_preflight.py check"), 2)
        self.assertEqual(release.count('cmp "$ZIP" "release/kleinanzeigen-renewal-chrome-v$VERSION.zip"'), 2)
        self.assertLess(release.index("scripts/coverage-gate.sh"), release.index("gh release create"))
        self.assertLess(release.index("tests/e2e/run_browser_e2e.py"), release.index("gh release create"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
