#!/usr/bin/env python3
"""Offline negative and positive tests for the actual Issue status handler."""
import copy
import datetime as dt
import sys
import unittest
import os
import tempfile
import json
from unittest.mock import patch
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from kar_issue_status import API, OWNER_ID, OWNER_LOGIN, REPOSITORY, StatusError, apply

NOW = dt.datetime(2026, 11, 29, 12, 0, tzinfo=dt.timezone.utc)
STAMP = "2026-11-29T11:59:00Z"
OWNER = {"id": OWNER_ID, "login": OWNER_LOGIN, "type": "User"}


class Fake:
    def __init__(self, status="Backlog", body="/kar-status start"):
        self.issue = {"id": 1001, "number": 123, "repository_url": API, "state": "open",
                      "status": {"name": status}, "title": "fixture", "body": "unchanged",
                      "labels": [{"id": 2}], "assignees": [], "state_reason": None, "updated_at": STAMP}
        self.comment = {"id": 456, "issue_url": API + "/issues/123", "body": body,
                        "user": copy.deepcopy(OWNER), "author_association": "OWNER",
                        "created_at": STAMP, "updated_at": STAMP}
        self.event = {"action": "created", "repository": {"full_name": REPOSITORY},
                      "sender": copy.deepcopy(OWNER), "issue": copy.deepcopy(self.issue),
                      "comment": copy.deepcopy(self.comment)}
        self.calls = []
        self.failure = None
        self.later = []

    def recent_comments(self, number, created):
        assert number == 123 and created == STAMP
        self.calls.append(("GET", "/issues/123/comments", None))
        return copy.deepcopy(self.later)

    def request(self, method, path, payload=None):
        self.calls.append((method, path, payload))
        if path == "/issues/comments/456":
            assert method == "GET"
            return copy.deepcopy(self.comment)
        assert path == "/issues/123"
        if method == "PATCH":
            assert set(payload) == {"status"}
            if self.failure == "http":
                raise StatusError("GitHub API HTTP 403")
            if self.failure != "ignored":
                self.issue["status"] = {"name": payload["status"]}
            result = copy.deepcopy(self.issue)
            if self.failure == "drift":
                self.issue["body"] = "concurrent edit"
            if self.failure == "readback":
                self.issue["status"]["name"] = "Backlog"
            if self.failure == "null_readback":
                self.issue["status"] = None
            return result
        return copy.deepcopy(self.issue)


class StatusTests(unittest.TestCase):
    def test_cli_runtime_binding(self):
        import kar_issue_status as issue_status
        f = Fake()
        with tempfile.TemporaryDirectory() as td:
            event = Path(td) / "event.json"
            event.write_text(json.dumps(f.event), encoding="utf-8")
            env = {"GITHUB_EVENT_NAME": "issue_comment", "GITHUB_REPOSITORY": REPOSITORY,
                   "GITHUB_REF": "refs/heads/main", "GITHUB_ACTOR_ID": str(OWNER_ID), "GITHUB_RUN_ATTEMPT": "1", "GH_TOKEN": "fixture-only"}
            with patch.dict(os.environ, env, clear=True), patch.object(sys, "argv", ["issue_status.py", "--event", str(event)]), patch.object(issue_status, "GitHub", return_value=f), patch.object(issue_status.dt, "datetime", wraps=dt.datetime) as clock:
                clock.now.return_value = NOW
                self.assertEqual(issue_status.main(), 0)
                self.assertEqual(f.issue["status"]["name"], "In progress")

    def run_case(self, f, **kw):
        return apply(f.event, kw.get("repository", REPOSITORY),
                     kw.get("actor", OWNER_ID), kw.get("attempt", 1), f,
                     kw.get("now", NOW))

    def rejected(self, f, **kw):
        with self.assertRaises(StatusError):
            self.run_case(f, **kw)
        self.assertFalse(any(c[0] == "PATCH" for c in f.calls))

    def test_start(self):
        f = Fake()
        self.assertTrue(self.run_case(f)["changed"])
        self.assertEqual(f.calls, [("GET", "/issues/comments/456", None),
            ("GET", "/issues/123/comments", None), ("GET", "/issues/123", None), ("PATCH", "/issues/123", {"status": "In progress"}),
            ("GET", "/issues/123", None)])

    def test_backlog(self):
        f = Fake("In progress", "/kar-status backlog")
        self.assertEqual(self.run_case(f)["status"], "Backlog")

    def test_idempotent(self):
        f = Fake("In progress")
        self.assertFalse(self.run_case(f)["changed"])
        self.assertEqual([x[0] for x in f.calls], ["GET", "GET", "GET", "GET"])

    def test_wrong_actor(self):
        self.rejected(Fake(), actor=999)

    def test_wrong_repository(self):
        self.rejected(Fake(), repository="other/repo")

    def test_rerun(self):
        self.rejected(Fake(), attempt=2)

    def test_sender_spoof(self):
        f = Fake(); f.event["sender"]["id"] = 999; self.rejected(f)

    def test_non_owner_comment(self):
        f = Fake(); f.event["comment"]["author_association"] = "CONTRIBUTOR"; self.rejected(f)

    def test_wrong_command(self):
        for body in ("/kar-status done", "/kar-status start\n", "/kar-status start; ls", ""):
            with self.subTest(body=body):
                self.rejected(Fake(body=body))

    def test_edited_event(self):
        f = Fake(); f.event["action"] = "edited"; self.rejected(f)

    def test_expired(self):
        self.rejected(Fake(), now=NOW + dt.timedelta(minutes=20))

    def test_future(self):
        self.rejected(Fake(), now=NOW - dt.timedelta(minutes=2))

    def test_pr(self):
        f = Fake(); f.event["issue"]["pull_request"] = {}; self.rejected(f)

    def test_closed_event(self):
        f = Fake(); f.event["issue"]["state"] = "closed"; self.rejected(f)

    def test_closed_live(self):
        f = Fake(); f.issue["state"] = "closed"; self.rejected(f)

    def test_changed_comment(self):
        f = Fake(); f.comment["body"] = "/kar-status backlog"; self.rejected(f)

    def test_wrong_comment_target(self):
        f = Fake(); f.comment["issue_url"] = API + "/issues/124"; self.rejected(f)

    def test_unsupported_source(self):
        self.rejected(Fake("In review"))

    def test_no_native_status(self):
        f = Fake(); del f.issue["status"]; self.rejected(f)

    def test_explicit_null_start_initializes(self):
        f = Fake(); f.issue["status"] = None; f.event["issue"]["status"] = None
        result = self.run_case(f)
        self.assertEqual(result, {"result": "PASS", "issue": 123, "comment": 456,
            "before": None, "status": "In progress", "changed": True})
        self.assertEqual(f.calls, [("GET", "/issues/comments/456", None),
            ("GET", "/issues/123/comments", None), ("GET", "/issues/123", None),
            ("PATCH", "/issues/123", {"status": "In progress"}), ("GET", "/issues/123", None)])

    def test_explicit_null_backlog_rejected(self):
        f = Fake(body="/kar-status backlog"); f.issue["status"] = None
        self.rejected(f)

    def test_malformed_native_status_rejected(self):
        for status in ({}, {"name": None}, {"name": 1}, "In progress", [], False, ""):
            with self.subTest(status=status):
                f = Fake(); f.issue["status"] = status; self.rejected(f)

    def test_null_start_rejects_unauthorized_or_changed_input(self):
        f = Fake(); f.issue["status"] = None; self.rejected(f, actor=999)
        f = Fake(); f.issue["status"] = None; self.rejected(f, attempt=2)
        f = Fake(); f.issue["status"] = None; f.issue["updated_at"] = "2026-11-29T11:59:01Z"; self.rejected(f)
        f = Fake(); f.issue["status"] = None
        later = copy.deepcopy(f.comment); later.update(id=457, body="/kar-status backlog")
        f.later = [later]; self.rejected(f)

    def test_null_start_failures_never_retry(self):
        for failure in ("http", "ignored", "readback", "null_readback", "drift"):
            with self.subTest(failure=failure):
                f = Fake(); f.issue["status"] = None; f.failure = failure
                with self.assertRaises(StatusError):
                    self.run_case(f)
                self.assertEqual(sum(c[0] == "PATCH" for c in f.calls), 1)

    def test_event_issue_identity(self):
        for field in ("id", "repository_url"):
            f = Fake()
            f.event["issue"][field] = -1
            if field == "id":
                f.event["issue"][field] = 1002
            self.rejected(f)

    def test_event_comment_identity(self):
        f = Fake(); f.event["comment"]["issue_url"] = API + "/issues/999"; self.rejected(f)

    def test_live_comment_timestamp_edit(self):
        f = Fake(); f.comment["updated_at"] = "2026-11-29T11:59:01Z"; self.rejected(f)

    def test_live_owner_mismatch(self):
        f = Fake(); f.comment["user"]["id"] = 999; self.rejected(f)

    def test_superseded_command(self):
        f = Fake()
        later = copy.deepcopy(f.comment)
        later.update(id=457, body="/kar-status backlog")
        f.later = [later]
        self.rejected(f)

    def test_issue_changed_after_comment(self):
        f = Fake(); f.issue["updated_at"] = "2026-11-29T11:59:01Z"; self.rejected(f)

    def test_old_noncommand_is_not_superseding(self):
        f = Fake()
        later = copy.deepcopy(f.comment); later.update(id=457, body="ordinary discussion")
        f.later = [later]
        self.assertTrue(self.run_case(f)["changed"])

    def test_backlog_idempotent(self):
        f = Fake("Backlog", "/kar-status backlog")
        self.assertFalse(self.run_case(f)["changed"])
        self.assertFalse(any(c[0] == "PATCH" for c in f.calls))

    def test_live_issue_id_mismatch(self):
        f = Fake(); f.issue["id"] = 1002; self.rejected(f)

    def test_transport_allowlist_no_network(self):
        from kar_issue_status import GitHub
        api = GitHub("fixture-only")
        with patch.object(api.opener, "open") as opener:
            for method, path, payload in (
                ("POST", "/issues/123", {"status": "Backlog"}),
                ("PATCH", "/issues/123", {"state": "closed"}),
                ("PATCH", "/issues/123", {"status": "Done"}),
                ("PATCH", "/issues/123", {"status": "Backlog", "title": "x"}),
                ("PATCH", "/issues/comments/456", {"status": "Backlog"}),
                ("GET", "/issues/123?x=1", None),
                ("GET", "/issues/123/comments?per_page=100&page=6&since=2026-11-29T11%3A59%3A00Z", None),
                ("GET", "/issues/123", {"status": "Backlog"}),
            ):
                with self.subTest(method=method, path=path, payload=payload):
                    with self.assertRaises(StatusError):
                        api.request(method, path, payload)
            opener.assert_not_called()

    def test_allowed_requests_transport(self):
        import io
        from kar_issue_status import GitHub
        api = GitHub("fixture-only")
        response = io.BytesIO(b"[]")
        response.status = 200
        with patch.object(api.opener, "open", return_value=response) as opener:
            self.assertEqual(list(api.recent_comments(123, STAMP)), [])
            req = opener.call_args.args[0]
            self.assertEqual(req.full_url, API + "/issues/123/comments?per_page=100&page=1&since=2026-11-29T11%3A59%3A00Z")
            self.assertEqual(req.get_method(), "GET")
            self.assertIsNone(req.data)
        response = io.BytesIO(b'{"status":{"name":"In progress"}}')
        response.status = 200
        with patch.object(api.opener, "open", return_value=response) as opener:
            api.request("PATCH", "/issues/123", {"status": "In progress"})
            req = opener.call_args.args[0]
            self.assertEqual(req.full_url, API + "/issues/123")
            self.assertEqual(req.get_method(), "PATCH")
            self.assertEqual(json.loads(req.data), {"status": "In progress"})

    def test_redirect_is_rejected(self):
        from kar_issue_status import NoRedirect
        with self.assertRaises(StatusError):
            NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.invalid")

    def test_bounded_comment_scan(self):
        from kar_issue_status import GitHub, MAX_COMMENT_PAGES
        api = GitHub("fixture-only")
        with patch.object(api, "request", return_value=[{}] * 100) as request:
            with self.assertRaises(StatusError):
                list(api.recent_comments(123, STAMP))
            self.assertEqual(request.call_count, MAX_COMMENT_PAGES)
            self.assertTrue(all(call.args[0] == "GET" for call in request.call_args_list))

    def test_workflow_contract(self):
        root = Path(__file__).resolve().parents[1]
        text = (root / ".github/workflows/kar-issue-status.yml").read_text()
        self.assertIn("on:\n  issue_comment:\n    types: [created]\npermissions: {}\n", text)
        self.assertIn("github.repository == 'SaschaP1980/KleinanzeigenRenewer'", text)
        self.assertIn("github.actor_id == '75809108'", text)
        self.assertIn("github.event.comment.author_association == 'OWNER'", text)
        self.assertIn("github.ref == 'refs/heads/main'", text)
        self.assertIn("github.run_attempt == 1", text)
        self.assertIn("github.event.issue.state == 'open'", text)
        self.assertIn("!github.event.issue.pull_request", text)
        self.assertIn("(github.event.comment.body == '/kar-status start' || github.event.comment.body == '/kar-status backlog')", text)
        self.assertIn("    permissions:\n      contents: read\n      issues: write\n", text)
        self.assertEqual(text.count(": write"), 1)
        self.assertIn("group: kar-native-status-${{ github.event.issue.number }}", text)
        self.assertIn("cancel-in-progress: false", text)
        self.assertIn("ref: ${{ github.sha }}", text)
        self.assertIn("persist-credentials: false", text)
        self.assertIn("GH_TOKEN: ${{ github.token }}", text)
        self.assertIn('run: python3 -B scripts/kar_issue_status.py --event "$GITHUB_EVENT_PATH"', text)
        self.assertEqual(text.count("run:"), 1)
        self.assertNotIn("pull_request_target", text)
        self.assertNotIn("workflow_dispatch", text)
        self.assertNotIn("secrets.", text)
        self.assertIn("python3 -B tests/kar234-issue-status.py", (root / "scripts/coverage-gate.sh").read_text())

    def test_api_failure_no_retry(self):
        for failure in ("http", "ignored", "readback", "drift"):
            with self.subTest(failure=failure):
                f = Fake(); f.failure = failure
                with self.assertRaises(StatusError):
                    self.run_case(f)
                self.assertEqual(sum(c[0] == "PATCH" for c in f.calls), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
