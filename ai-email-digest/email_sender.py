"""Send the HTML digest via SMTP."""

import os
import smtplib
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText


def send_digest(html_body: str) -> None:
    """Send the HTML digest email using SMTP credentials from environment variables."""
    smtp_host = os.environ["SMTP_HOST"]
    smtp_port = int(os.environ["SMTP_PORT"])
    smtp_user = os.environ["SMTP_USER"]
    smtp_password = os.environ["SMTP_PASSWORD"]
    recipient = os.environ["DIGEST_RECIPIENT"]

    today = datetime.now().strftime("%A, %B %-d, %Y")
    subject = f"🤖 Your AI Email Digest — {today}"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = recipient

    # Plain-text fallback
    plain = (
        "Your AI email digest is ready. "
        "Please view this email in an HTML-capable client to see the full digest."
    )
    msg.attach(MIMEText(plain, "plain"))
    msg.attach(MIMEText(html_body, "html"))

    with smtplib.SMTP(smtp_host, smtp_port) as server:
        server.ehlo()
        server.starttls()
        server.login(smtp_user, smtp_password)
        server.sendmail(smtp_user, recipient, msg.as_string())

    print(f"Digest sent to {recipient}")
