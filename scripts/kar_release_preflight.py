#!/usr/bin/env python3
"""KAR-259: exact-source publication admission and explicit owner dispatch.

No release creation, tag write, checkout modification or product mutation here.
The single publication authority remains kar-release.yml.
"""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.error
import urllib.request

from product_version import META, active_version, parse, validate_metadata, validate_release_transition

ROOT = Path(__file__).resolve().parents[1]
REPO = "SaschaP1980/KleinanzeigenRenewer"
OWNER_ID = 75809108
API = "https://api.github.com/repos/" + REPO
SHA = re.compile(r"[a-f0-9]{40}")
COMMAND = re.compile(r"/kar-release (fast|work) main=([a-f0-9]{40}) version=([0-9.]+) pr=(none|[1-9][0-9]*)")
MAIN_JOB = "Runtime, safety, coverage, Chrome ZIP and packaged browser E2E"
WORK_JOBS = {"Issue / Rolling Comment contract", "Runtime / safety / coverage",
             "Packaged Chromium E2E (exact Work HEAD)"}
PRODUCT_PATHS = ("src/", "icons/", "manifest.json", "package.json", "package-lock.json",
                 "release/", "README.md", "CHANGELOG.md", "APP_ID.txt")


def require(ok, reason):
    if not ok:
        raise ValueError("KAR259_RELEASE: " + reason)


def owner(user):
    return isinstance(user, dict) and user.get("id") == OWNER_ID and user.get("type") == "User"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def github_get(path, allow_missing=False):
    # All callers construct relative repo paths from typed, validated IDs/SHAs.
    require(path.startswith("/") and not path.startswith("//") and "#" not in path, "invalid API path")
    token = os.environ.get("GH_TOKEN")
    require(bool(token), "missing repository token")
    req = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "KAR-259-release-preflight"})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=30) as resp:
            require(resp.status == 200, "unexpected GitHub response")
            return json.load(resp)
    except urllib.error.HTTPError as error:
        if allow_missing and error.code == 404:
            return None
        raise ValueError("KAR259_RELEASE: GitHub GET failed (" + str(error.code) + ")") from None


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, timeout=30).strip()


def require_product_parity(git_read, earlier, later):
    require(not git_read("diff", "--name-only", earlier, later, "--", *PRODUCT_PATHS),
            "product/metadata/archive changed after accepted product commit")


def product_anchor(git_read, expected, version):
    # First-parent history distinguishes the actual product version merge
    # from later release/governance-only merges that do not alter the ZIP.
    anchor = git_read("log", "-1", "--first-parent", "--format=%H", expected, "--", "manifest.json")
    require(bool(SHA.fullmatch(anchor)), "missing product version commit")
    parents = git_read("rev-list", "--parents", "-n", "1", anchor).split()
    require(len(parents) >= 2 and parents[0] == anchor, "invalid product ancestry")
    before = json.loads(git_read("show", parents[1] + ":manifest.json"))["version"]
    current = json.loads(git_read("show", anchor + ":manifest.json"))["version"]
    require(active_version(current) == version and parse(active_version(before)) < parse(version),
            "product anchor must advance manifest version")
    require_product_parity(git_read, anchor, expected)
    return anchor, parents[1:]


def successful_gate(get, workflow, head, branch, events, jobs, pr_number=None):
    rows = get("/actions/workflows/" + workflow + "/runs?head_sha=" + head + "&status=success&per_page=100")
    require(isinstance(rows, dict) and isinstance(rows.get("workflow_runs"), list), "invalid CI run inventory")
    for run in rows["workflow_runs"]:
        if not (run.get("head_sha") == head and run.get("head_branch") == branch
                and run.get("repository", {}).get("full_name") == REPO
                and run.get("path") == ".github/workflows/" + workflow
                and run.get("event") in events and run.get("status") == "completed"
                and run.get("conclusion") == "success"
                and type(run.get("id")) is int and run["id"] > 0):
            continue
        prs = run.get("pull_requests", [])
        # GitHub can omit this list after merge. Exact repository, issue-bound
        # branch, immutable PR head and mandatory jobs remain required.
        if pr_number is not None and prs and not any(
                p.get("number") == pr_number and p.get("head", {}).get("sha") == head for p in prs):
            continue
        result = get("/actions/runs/" + str(run["id"]) + "/jobs?per_page=100")
        actual = result.get("jobs", [])
        if (result.get("total_count") == len(actual) and actual
                and len(actual) == len(jobs) and set(j["name"] for j in actual) == jobs
                and all(j.get("status") == "completed" and j.get("conclusion") == "success" for j in actual)):
            return run["id"]
    raise ValueError("KAR259_RELEASE: mandatory exact-source CI not GREEN: " + workflow)


def preflight(mode, expected, version, pr, *, root=ROOT, get=github_get, git_read=git, env=os.environ):
    require(env.get("GITHUB_REPOSITORY") == REPO and env.get("GITHUB_REF") == "refs/heads/main",
            "wrong repository or branch")
    require(bool(SHA.fullmatch(expected)) and env.get("GITHUB_SHA") == expected
            and git_read("rev-parse", "HEAD") == expected, "checkout/authorized SHA mismatch")
    require(get("/git/ref/heads/main").get("object", {}).get("sha") == expected, "main SHA changed")
    require(validate_metadata({p: json.loads((root / p).read_text(encoding="utf-8")) for p in META})
            == active_version(version), "authorized product version mismatch")
    require((root / "release" / ("kleinanzeigen-renewal-chrome-v" + version + ".zip")).is_file(),
            "committed Chrome ZIP missing")
    require(get("/releases/tags/v" + version, allow_missing=True) is None
            and get("/git/ref/tags/v" + version, allow_missing=True) is None, "release or tag already exists")
    tags = get("/git/matching-refs/tags/v")
    require(isinstance(tags, list), "invalid tag inventory")
    names = [row["ref"].removeprefix("refs/tags/") for row in tags
             if re.match(r"^refs/tags/v[0-9]", row.get("ref", ""))]
    validate_release_transition(version, mode, names)
    anchor, parents = product_anchor(git_read, expected, version)
    work_run = issue = None
    if mode == "work":
        require(bool(re.fullmatch(r"[1-9][0-9]*", pr)), "exact product PR required for Work release")
        product = get("/pulls/" + pr)
        branch = product.get("head", {}).get("ref", "")
        match = re.fullmatch(r"work/KAR-([1-9][0-9]*)", branch)
        require(product.get("number") == int(pr) and product.get("merged") is True
                and product.get("merge_commit_sha") == anchor and bool(match)
                and product.get("base", {}).get("ref") == "main"
                and product.get("base", {}).get("repo", {}).get("full_name") == REPO
                and product.get("head", {}).get("repo", {}).get("full_name") == REPO,
                "PR is not the merged product version Work PR")
        head = product["head"].get("sha", "")
        require(bool(SHA.fullmatch(head)) and len(parents) == 2 and parents[1] == head,
                "accepted Work head must retain merge ancestry")
        require_product_parity(git_read, head, expected)
        issue = int(match.group(1))
        work_run = successful_gate(get, "kar-work-pr.yml", head, branch, {"pull_request"}, WORK_JOBS, int(pr))
    else:
        require(mode == "fast" and pr == "none", "invalid Fast provenance")
        require(len(parents) == 1, "Fast release requires direct product commit, not a merged Work PR")
        associated = get("/commits/" + anchor + "/pulls")
        require(isinstance(associated, list) and not any(p.get("merged_at") and
                re.fullmatch(r"work/KAR-[1-9][0-9]*", p.get("head", {}).get("ref", "")) for p in associated),
                "Fast release cannot relabel a merged Work product")
    main_run = successful_gate(get, "kar-ci.yml", expected, "main", {"push", "workflow_dispatch"}, {MAIN_JOB})
    return {"main": expected, "version": version, "mode": mode, "productAnchor": anchor,
            "productIssue": issue, "productPR": pr, "workRun": work_run, "mainRun": main_run}


def read_command(event, env, get, now):
    require(env.get("GITHUB_EVENT_NAME") == "issue_comment" and env.get("GITHUB_RUN_ATTEMPT") == "1"
            and env.get("GITHUB_REPOSITORY") == REPO and env.get("GITHUB_REF") == "refs/heads/main"
            and env.get("GITHUB_ACTOR_ID") == str(OWNER_ID)
            and event.get("action") == "created" and event.get("repository", {}).get("full_name") == REPO
            and owner(event.get("sender")), "unauthorized release event")
    issue, comment = event.get("issue", {}), event.get("comment", {})
    number, cid = issue.get("number"), comment.get("id")
    require(type(number) is int and number > 0 and type(cid) is int and cid > 0
            and type(issue.get("id")) is int and issue["id"] > 0
            and issue.get("state") == "open" and "pull_request" not in issue
            and issue.get("repository_url") == API
            and comment.get("issue_url") == API + "/issues/" + str(number), "invalid issue/comment identity")
    body = comment.get("body")
    match = COMMAND.fullmatch(body) if isinstance(body, str) else None
    require(bool(match) and owner(comment.get("user")) and comment.get("author_association") == "OWNER",
            "unauthorized or malformed owner release command")
    created = comment.get("created_at")
    require(isinstance(created, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z", created)
            and comment.get("updated_at") == created, "edited or invalid release command")
    age = (now - datetime.fromisoformat(created.replace("Z", "+00:00"))).total_seconds()
    require(0 <= age <= 600, "expired or future release command")
    live = get("/issues/comments/" + str(cid))
    require(all(live.get(k) == comment.get(k) for k in ("id", "issue_url", "body", "created_at", "updated_at", "author_association"))
            and owner(live.get("user")), "live release command changed")
    actual_issue = get("/issues/" + str(number))
    require(actual_issue.get("number") == number and actual_issue.get("id") == issue.get("id")
            and actual_issue.get("repository_url") == API and actual_issue.get("state") == "open"
            and "pull_request" not in actual_issue, "live issue changed")
    mode, expected, version, pr = match.groups()
    active_version(version)
    return number, cid, mode, expected, version, pr


def dispatch_release(event, env, get, git_read, root, now, invoke):
    number, cid, mode, expected, version, pr = read_command(event, env, get, now)
    proof = preflight(mode, expected, version, pr, root=root, get=get, git_read=git_read, env=env)
    require(mode != "work" or proof["productIssue"] == number, "command is not on owning product Issue")
    active = get("/actions/workflows/kar-release.yml/runs?head_sha=" + expected + "&per_page=100")
    require(active.get("total_count") == len(active.get("workflow_runs", []))
            and all(run.get("status") == "completed" for run in active["workflow_runs"]),
            "release run active or inventory incomplete; reconcile before dispatch")
    # Repeat mutable authorization and exact ref checks immediately before the
    # one fixed dispatch. No automatic retry of an ambiguous dispatch.
    require(read_command(event, env, get, now) == (number, cid, mode, expected, version, pr),
            "release authorization drift")
    require(get("/git/ref/heads/main").get("object", {}).get("sha") == expected
            and get("/releases/tags/v" + version, allow_missing=True) is None
            and get("/git/ref/tags/v" + version, allow_missing=True) is None, "publication state drift")
    invoke(["gh", "workflow", "run", "kar-release.yml", "--ref", "main",
            "-f", "mode=" + mode, "-f", "expected_main_sha=" + expected,
            "-f", "expected_version=" + version, "-f", "product_pr=" + pr])
    return {**proof, "commandComment": cid, "dispatch": "requested; verify actual official run"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    check = sub.add_parser("check")
    for arg in ("mode", "sha", "version", "pr"):
        check.add_argument("--" + arg, required=True)
    command = sub.add_parser("dispatch")
    command.add_argument("--event", type=Path, required=True)
    args = parser.parse_args()
    if args.action == "check":
        result = preflight(args.mode, args.sha, args.version, args.pr)
    else:
        result = dispatch_release(json.loads(args.event.read_text(encoding="utf-8")),
            os.environ, github_get, git, ROOT, datetime.now(timezone.utc),
            lambda argv: subprocess.run(argv, check=True, timeout=45))
    print("KAR259_RELEASE " + json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
