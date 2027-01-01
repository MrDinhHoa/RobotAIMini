#!/usr/bin/env python3
"""Opaque-Box E2E Test Runner for Robot AI Mecanum 3D Studio (Feature F9)."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

if __package__ in (None, ""):
    _repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    if _repo_root not in sys.path:
        sys.path.insert(0, _repo_root)

from tests.e2e.config import DEFAULT_FILE_URL, DEFAULT_HTTP_URL
from tests.e2e.harness import E2ESession
from tests.e2e.tier1_features import TIER1_TESTS, RunConfig, TestCase
from tests.e2e.tier2_boundaries import TIER2_TESTS
from tests.e2e.tier3_pairwise import TIER3_TESTS
from tests.e2e.tier4_scenarios import TIER4_TESTS


ALL_TESTS: list[TestCase] = TIER1_TESTS + TIER2_TESTS + TIER3_TESTS + TIER4_TESTS


def _validate_url_scheme(url: str, flag_name: str) -> None:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https", "file"):
        print(
            f"[ERROR] Invalid {flag_name} scheme {parsed.scheme!r} in {url!r}. "
            "Must start with http://, https://, or file://",
            file=sys.stderr,
        )
        sys.exit(2)
    if parsed.scheme in ("http", "https") and not parsed.netloc:
        print(f"[ERROR] Invalid HTTP URL {url!r}", file=sys.stderr)
        sys.exit(2)
    if parsed.scheme == "file" and not parsed.path:
        print(f"[ERROR] Invalid file:// URL {url!r}", file=sys.stderr)
        sys.exit(2)


def _check_reachable(url: str) -> None:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme == "file":
        path = urllib.request.url2pathname(parsed.path)
        if not os.path.isfile(path):
            print(f"[ERROR] Target file:// path does not exist: {path}", file=sys.stderr)
            sys.exit(1)
        return

    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            if resp.status >= 400:
                print(f"[ERROR] Target {url} returned HTTP {resp.status}", file=sys.stderr)
                sys.exit(1)
    except Exception as exc:
        print(f"[ERROR] Target {url} is unreachable: {exc}", file=sys.stderr)
        sys.exit(1)


def _select_tests(tier: str, test_filter: str | None) -> list[TestCase]:
    if tier == "all":
        selected = list(ALL_TESTS)
    else:
        t_num = int(tier)
        selected = [tc for tc in ALL_TESTS if tc.tier == t_num]

    if test_filter:
        flt = test_filter.strip()
        selected = [tc for tc in selected if tc.test_id.startswith(flt) or tc.test_id == flt]
    return selected


def _print_list(tests: list[TestCase]) -> None:
    by_tier: dict[int, int] = {1: 0, 2: 0, 3: 0, 4: 0}
    for tc in tests:
        by_tier[tc.tier] = by_tier.get(tc.tier, 0) + 1
        print(f"{tc.test_id:<10} | Tier {tc.tier} | {tc.feature:<8} | {tc.description}")
    print("-" * 72)
    print(
        f"Counts: Tier 1 = {by_tier[1]}, Tier 2 = {by_tier[2]}, "
        f"Tier 3 = {by_tier[3]}, Tier 4 = {by_tier[4]}, Total = {len(tests)}"
    )


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(
        description="Opaque-Box E2E Test Runner for Robot AI Mecanum 3D Studio (Feature F9)"
    )
    parser.add_argument(
        "--tier",
        choices=("1", "2", "3", "4", "all"),
        default="all",
        help="Test tier to execute (default: all)",
    )
    parser.add_argument(
        "--url",
        default=DEFAULT_HTTP_URL,
        help=f"Target URL (http:// or file://). Default: {DEFAULT_HTTP_URL}",
    )
    parser.add_argument(
        "--file-url",
        default=DEFAULT_FILE_URL,
        help=f"Single-file HTML URL for F8/parity tests. Default: {DEFAULT_FILE_URL}",
    )
    parser.add_argument(
        "--test",
        default=None,
        help="Optional test ID or prefix filter (e.g. T1-F1 or T4-02)",
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="List matching tests and tier counts, then exit 0",
    )
    parser.add_argument(
        "--json-out",
        default=None,
        help="Optional path to write structured JSON results",
    )
    parser.add_argument(
        "--fail-fast",
        action="store_true",
        help="Stop execution on the first test failure",
    )

    args = parser.parse_args(argv)
    _validate_url_scheme(args.url, "--url")
    _validate_url_scheme(args.file_url, "--file-url")

    tests = _select_tests(args.tier, args.test)
    if args.list:
        _print_list(tests)
        return 0

    if not tests:
        print(f"[ERROR] No tests matched --tier={args.tier} --test={args.test!r}", file=sys.stderr)
        return 2

    _check_reachable(args.url)

    http_url = args.url if args.url.startswith(("http://", "https://")) else DEFAULT_HTTP_URL
    run_cfg = RunConfig(target_url=args.url, http_url=http_url, file_url=args.file_url)

    results: list[dict[str, Any]] = []
    suite_start = time.monotonic()

    print(f"Running {len(tests)} E2E tests against {args.url} (file-url={args.file_url})")
    print("=" * 80)

    with E2ESession() as session:
        for tc in tests:
            t0 = time.monotonic()
            passed = False
            message = "OK"
            err_type = None
            try:
                tc.fn(session, run_cfg)
                passed = True
            except AssertionError as exc:
                err_type = "AssertionError"
                message = str(exc) or "Assertion failed"
            except Exception as exc:
                err_type = type(exc).__name__
                message = f"{err_type}: {exc}"
            elapsed = time.monotonic() - t0
            status = "PASS" if passed else "FAIL"
            one_line_msg = message.replace("\n", " ")[:240]
            print(f"[{status}] {tc.test_id:<9} ({elapsed:5.2f}s) {tc.description} :: {one_line_msg}", flush=True)
            results.append(
                {
                    "test_id": tc.test_id,
                    "tier": tc.tier,
                    "feature": tc.feature,
                    "description": tc.description,
                    "passed": passed,
                    "elapsed_sec": round(elapsed, 3),
                    "error_type": err_type,
                    "message": message,
                }
            )
            if not passed and args.fail_fast:
                break

    total_elapsed = time.monotonic() - suite_start
    print("=" * 80)
    print("SUMMARY BY TIER:")
    tier_summary: dict[str, dict[str, Any]] = {}
    for t_num in (1, 2, 3, 4):
        subset = [r for r in results if r["tier"] == t_num]
        if not subset:
            continue
        p_cnt = sum(1 for r in subset if r["passed"])
        tot = len(subset)
        pct = (100.0 * p_cnt / tot) if tot else 0.0
        tier_summary[f"tier_{t_num}"] = {"passed": p_cnt, "total": tot, "pass_rate": round(pct, 2)}
        print(f"  Tier {t_num}: {p_cnt:3d} / {tot:3d} passed ({pct:5.1f}%)")

    total_passed = sum(1 for r in results if r["passed"])
    total_run = len(results)
    total_pct = (100.0 * total_passed / total_run) if total_run else 0.0
    print(f"  TOTAL : {total_passed:3d} / {total_run:3d} passed ({total_pct:5.1f}%) in {total_elapsed:.1f}s")

    if args.json_out:
        out_dir = os.path.dirname(os.path.abspath(args.json_out))
        os.makedirs(out_dir, exist_ok=True)
        payload = {
            "target_url": args.url,
            "file_url": args.file_url,
            "tier": args.tier,
            "test_filter": args.test,
            "total_elapsed_sec": round(total_elapsed, 3),
            "summary": {
                "tiers": tier_summary,
                "total_passed": total_passed,
                "total_run": total_run,
                "pass_rate": round(total_pct, 2),
            },
            "results": results,
        }
        with open(args.json_out, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)

    return 0 if total_passed == total_run else 1


if __name__ == "__main__":
    sys.exit(main())
