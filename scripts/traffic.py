#!/usr/bin/env python3
"""Generate paced local demo traffic using only the Python standard library."""

import argparse
import collections
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request


def positive(value):
    number = float(value)
    if not math.isfinite(number) or number <= 0:
        raise argparse.ArgumentTypeError("must be a finite number greater than zero")
    return number


def ratio(value):
    number = float(value)
    if not math.isfinite(number) or not 0 <= number <= 1:
        raise argparse.ArgumentTypeError("must be between 0 and 1")
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://localhost:8080")
    parser.add_argument("--mode", choices=("normal", "error"), default="normal")
    parser.add_argument("--rate", type=positive, default=1, help="requests/second (default: 1)")
    parser.add_argument("--error-ratio", type=ratio, default=0.2,
                        help="fraction of controlled error requests in error mode (default: 0.2)")
    parser.add_argument("--duration", type=positive, help="seconds; omit to run until Ctrl+C")
    parser.add_argument("--timeout", type=positive, default=5, help="HTTP timeout in seconds")
    args = parser.parse_args()
    url = urllib.parse.urlsplit(args.base_url)
    if url.scheme not in ("http", "https") or not url.hostname or url.username or url.password:
        parser.error("--base-url must be an HTTP(S) URL without credentials")
    if url.query or url.fragment:
        parser.error("--base-url must not contain a query or fragment")
    if args.mode == "error" and url.hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("controlled errors are restricted to a loopback/local demo endpoint")

    counts = collections.Counter()
    unexpected_statuses = 0
    start = time.monotonic()
    next_request = start
    error_budget = 0.0
    print(f"{args.mode} traffic: {args.base_url}, {args.rate:g} requests/sec; Ctrl+C stops",
          flush=True)
    try:
        while args.duration is None or time.monotonic() - start < args.duration:
            delay = next_request - time.monotonic()
            if delay > 0:
                if args.duration is not None:
                    delay = min(delay, max(0, start + args.duration - time.monotonic()))
                time.sleep(delay)
            if args.duration is not None and time.monotonic() - start >= args.duration:
                break
            error_budget += args.error_ratio if args.mode == "error" else 0
            controlled_error = error_budget >= 1 - 1e-9
            if controlled_error:
                error_budget -= 1
            path = "/api/demo/error" if controlled_error else "/api/books"
            request = urllib.request.Request(
                args.base_url.rstrip("/") + path,
                data=b"{}" if controlled_error else None,
                headers={"Content-Type": "application/json"} if controlled_error else {},
                method="POST" if controlled_error else "GET",
            )
            try:
                with urllib.request.urlopen(request, timeout=args.timeout) as response:
                    response.read()
                    status = response.status
            except urllib.error.HTTPError as error:
                status = error.code
                error.close()
            except (urllib.error.URLError, TimeoutError, OSError) as error:
                status = "network_error"
                print(f"{path}: {type(error).__name__}", flush=True)
            counts[str(status)] += 1
            expected_status = 500 if controlled_error else 200
            if status != expected_status:
                unexpected_statuses += 1
                print(f"WARNING: {path} returned {status}, expected {expected_status}; "
                      "check application availability and local demo enable flag.", flush=True)
            # Do not burst to catch up after a slow or failed request.
            next_request = max(next_request + 1 / args.rate, time.monotonic())
    except KeyboardInterrupt:
        pass
    print(json.dumps({"elapsed_seconds": round(time.monotonic() - start, 2),
                      "status_counts": dict(counts),
                      "unexpected_statuses": unexpected_statuses}, indent=2))
    return 1 if unexpected_statuses else 0


if __name__ == "__main__":
    raise SystemExit(main())
