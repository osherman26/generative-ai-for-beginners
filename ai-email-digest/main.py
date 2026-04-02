"""AI Email Digest — entry point.

Usage:
    python main.py           # fetch, digest, and send
    python main.py --dry-run # fetch and digest, print HTML to stdout instead of sending
"""

import argparse
import os
import sys

from dotenv import load_dotenv

load_dotenv()


def main() -> None:
    parser = argparse.ArgumentParser(description="AI Email Digest")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the digest HTML to stdout instead of sending it.",
    )
    parser.add_argument(
        "--hours",
        type=int,
        default=24,
        help="How many hours back to scan (default: 24).",
    )
    args = parser.parse_args()

    # Validate required env vars
    required = ["ANTHROPIC_API_KEY"]
    if not args.dry_run:
        required += ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "DIGEST_RECIPIENT"]

    missing = [v for v in required if not os.environ.get(v)]
    if missing:
        print(f"Error: missing environment variables: {', '.join(missing)}", file=sys.stderr)
        print("Copy .env.example to .env and fill in your values.", file=sys.stderr)
        sys.exit(1)

    # Step 1: Fetch emails
    print(f"Fetching emails from the last {args.hours} hours...")
    from gmail_client import fetch_recent_emails  # noqa: PLC0415

    emails = fetch_recent_emails(hours=args.hours)
    print(f"  Found {len(emails)} email(s).")

    # Step 2: Generate digest with Claude
    print("Analyzing with Claude (this may take a moment)...")
    from digest_generator import generate_digest  # noqa: PLC0415

    html = generate_digest(emails)

    # Step 3: Send or print
    if args.dry_run:
        print("\n--- DIGEST HTML ---\n")
        print(html)
    else:
        print("Sending digest email...")
        from email_sender import send_digest  # noqa: PLC0415

        send_digest(html)

    print("Done.")


if __name__ == "__main__":
    main()
