# AI Email Digest

Scans your Gmail inbox for the last 24 hours, uses **Claude** to identify AI-related emails, and sends you a beautifully formatted digest of the top 5 items.

---

## How it works

```
Gmail (last 24 h) → Claude (claude-opus-4-6) → Top-5 AI digest → Email (SMTP)
```

1. **Fetches** all emails from the past 24 hours via the Gmail API.
2. **Analyzes** them with Claude — identifying AI/ML/LLM-related content and ranking the top 5 most important items.
3. **Sends** a clean HTML digest email to your inbox.

---

## Setup

### 1. Install dependencies

```bash
cd ai-email-digest
pip install -r requirements.txt
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in:

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key ([console.anthropic.com](https://console.anthropic.com)) |
| `SMTP_HOST` | SMTP server (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port (e.g. `587` for TLS) |
| `SMTP_USER` | Your sending email address |
| `SMTP_PASSWORD` | Your Gmail App Password (see below) |
| `DIGEST_RECIPIENT` | Where to send the digest (can be your own address) |

### 3. Get a Gmail App Password

If you use Gmail with 2FA (recommended):
1. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
2. Create an app password for "Mail"
3. Use that 16-character password as `SMTP_PASSWORD`

### 4. Set up Gmail OAuth (for reading emails)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project → Enable the **Gmail API**
3. Create **OAuth 2.0 credentials** (Desktop app type)
4. Download `credentials.json` and place it in the `ai-email-digest/` directory

On the first run, a browser window will open asking you to authorize access to your Gmail. After that, a `token.json` is saved locally and reused automatically.

---

## Usage

```bash
# Full run: fetch → analyze → send email
python main.py

# Dry run: print the HTML digest to stdout instead of sending
python main.py --dry-run

# Scan a different time window (e.g., last 48 hours)
python main.py --hours 48
```

---

## Scheduling (optional)

To run this automatically every morning, add a cron job:

```bash
# Run every day at 7 AM
0 7 * * * cd /path/to/ai-email-digest && python main.py >> digest.log 2>&1
```

---

## Project structure

```
ai-email-digest/
├── main.py              # Entry point
├── gmail_client.py      # Gmail API integration (OAuth + email fetching)
├── digest_generator.py  # Claude integration (AI analysis + HTML rendering)
├── email_sender.py      # SMTP email sending
├── requirements.txt
├── .env.example
└── README.md
```

---

## Notes

- Email bodies are truncated to 3,000 characters each to manage token usage.
- Claude uses **adaptive thinking** (`claude-opus-4-6`) for better analysis quality.
- The `token.json` and `credentials.json` files contain sensitive data — they are gitignored.
