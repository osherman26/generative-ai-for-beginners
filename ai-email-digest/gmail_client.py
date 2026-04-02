"""Gmail client using the Google API to fetch recent emails."""

import base64
import email as email_lib
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build

SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
TOKEN_FILE = "token.json"
CREDENTIALS_FILE = "credentials.json"


def get_gmail_service():
    """Authenticate and return a Gmail API service object."""
    creds: Optional[Credentials] = None

    if os.path.exists(TOKEN_FILE):
        creds = Credentials.from_authorized_user_file(TOKEN_FILE, SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not os.path.exists(CREDENTIALS_FILE):
                raise FileNotFoundError(
                    f"'{CREDENTIALS_FILE}' not found. "
                    "Download it from Google Cloud Console (APIs & Services > Credentials) "
                    "and place it in the ai-email-digest/ directory."
                )
            flow = InstalledAppFlow.from_client_secrets_file(CREDENTIALS_FILE, SCOPES)
            creds = flow.run_local_server(port=0)

        with open(TOKEN_FILE, "w") as token:
            token.write(creds.to_json())

    return build("gmail", "v1", credentials=creds)


def _decode_body(payload: dict) -> str:
    """Recursively extract plain-text body from a Gmail message payload."""
    mime_type = payload.get("mimeType", "")

    if mime_type == "text/plain":
        data = payload.get("body", {}).get("data", "")
        if data:
            return base64.urlsafe_b64decode(data).decode("utf-8", errors="replace")

    if mime_type.startswith("multipart/"):
        for part in payload.get("parts", []):
            text = _decode_body(part)
            if text:
                return text

    return ""


def fetch_recent_emails(hours: int = 24) -> list[dict]:
    """
    Fetch emails received in the last `hours` hours.

    Returns a list of dicts with keys: id, subject, sender, date, snippet, body.
    """
    service = get_gmail_service()

    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    # Gmail query format: after:<unix_timestamp>
    query = f"after:{int(since.timestamp())}"

    messages = []
    page_token = None

    while True:
        kwargs = {"userId": "me", "q": query, "maxResults": 500}
        if page_token:
            kwargs["pageToken"] = page_token

        result = service.users().messages().list(**kwargs).execute()
        batch = result.get("messages", [])
        messages.extend(batch)

        page_token = result.get("nextPageToken")
        if not page_token:
            break

    emails = []
    for msg_ref in messages:
        msg = (
            service.users()
            .messages()
            .get(userId="me", id=msg_ref["id"], format="full")
            .execute()
        )

        headers = {h["name"].lower(): h["value"] for h in msg["payload"].get("headers", [])}
        body = _decode_body(msg["payload"])

        # Truncate very long bodies to avoid excessive token usage
        if len(body) > 3000:
            body = body[:3000] + "\n[... truncated ...]"

        emails.append(
            {
                "id": msg["id"],
                "subject": headers.get("subject", "(no subject)"),
                "sender": headers.get("from", "(unknown sender)"),
                "date": headers.get("date", ""),
                "snippet": msg.get("snippet", ""),
                "body": body,
            }
        )

    return emails
