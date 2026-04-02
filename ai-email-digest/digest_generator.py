"""Use Claude to identify AI-related emails and produce a top-5 digest."""

import json

import anthropic


def build_email_list(emails: list[dict]) -> str:
    """Format email list as a numbered string for the prompt."""
    lines = []
    for i, e in enumerate(emails, 1):
        lines.append(
            f"[{i}] From: {e['sender']}\n"
            f"    Subject: {e['subject']}\n"
            f"    Date: {e['date']}\n"
            f"    Preview: {e['snippet']}\n"
            f"    Body:\n{e['body']}\n"
        )
    return "\n---\n".join(lines)


def generate_digest(emails: list[dict]) -> str:
    """
    Pass emails to Claude, ask it to pick the top 5 AI-related items,
    and return a nicely formatted HTML digest string.
    """
    if not emails:
        return "<p>No emails received in the last 24 hours.</p>"

    client = anthropic.Anthropic()

    email_text = build_email_list(emails)

    system_prompt = (
        "You are an expert AI research analyst and email curator. "
        "Your job is to read a batch of emails and identify the most important and interesting "
        "items related to Artificial Intelligence, Machine Learning, Large Language Models, "
        "Generative AI, AI research, AI products, or AI policy. "
        "You will select up to 5 top items and produce a concise, well-structured HTML digest."
    )

    user_prompt = f"""Below are all emails received in the last 24 hours (total: {len(emails)}).

Please:
1. Identify ALL emails that are relevant to AI/ML/LLM/Generative AI topics.
2. From those, select the TOP 5 most important, interesting, or actionable items.
3. For each selected item, write a short 2-4 sentence summary explaining what it is and why it matters.
4. Return the result as a JSON object with this exact structure:

{{
  "total_emails_scanned": <int>,
  "ai_related_count": <int>,
  "items": [
    {{
      "rank": 1,
      "subject": "<email subject>",
      "sender": "<sender>",
      "date": "<date>",
      "summary": "<2-4 sentence summary>",
      "why_it_matters": "<one sentence on significance>"
    }},
    ...
  ]
}}

If fewer than 5 AI-related emails exist, include all of them.
If no AI-related emails exist, return an empty items array.

--- EMAILS START ---
{email_text}
--- EMAILS END ---
"""

    with client.messages.stream(
        model="claude-opus-4-6",
        max_tokens=4096,
        thinking={"type": "adaptive"},
        system=system_prompt,
        messages=[{"role": "user", "content": user_prompt}],
    ) as stream:
        response = stream.get_final_message()

    # Extract JSON from the response
    raw = next(
        (block.text for block in response.content if block.type == "text"),
        "",
    )

    # Strip markdown code fences if present
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1]
        if raw.endswith("```"):
            raw = raw.rsplit("```", 1)[0]

    data = json.loads(raw)
    return _render_html(data)


def _render_html(data: dict) -> str:
    """Render the digest data as an HTML email body."""
    items = data.get("items", [])
    total = data.get("total_emails_scanned", 0)
    ai_count = data.get("ai_related_count", 0)

    html_parts = [
        "<!DOCTYPE html>",
        "<html>",
        "<head>",
        "<meta charset='utf-8'>",
        "<style>",
        "  body { font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; color: #333; }",
        "  h1 { color: #1a1a2e; border-bottom: 2px solid #e94560; padding-bottom: 8px; }",
        "  h2 { color: #16213e; font-size: 1.1em; margin-bottom: 4px; }",
        "  .meta { color: #666; font-size: 0.85em; margin-bottom: 6px; }",
        "  .card { background: #f9f9f9; border-left: 4px solid #e94560; padding: 14px 18px;"
        "          margin-bottom: 20px; border-radius: 4px; }",
        "  .why { background: #fff3cd; border-radius: 3px; padding: 6px 10px;"
        "         font-size: 0.9em; margin-top: 8px; }",
        "  .stats { color: #555; font-size: 0.9em; margin-bottom: 24px; }",
        "  .footer { font-size: 0.8em; color: #aaa; margin-top: 30px; border-top: 1px solid #eee;"
        "            padding-top: 10px; }",
        "</style>",
        "</head>",
        "<body>",
        "<h1>🤖 AI Email Digest</h1>",
        f"<p class='stats'>Scanned <strong>{total}</strong> emails &nbsp;|&nbsp; "
        f"Found <strong>{ai_count}</strong> AI-related &nbsp;|&nbsp; "
        f"Top <strong>{len(items)}</strong> highlighted</p>",
    ]

    if not items:
        html_parts.append(
            "<p>No AI-related emails found in your inbox from the last 24 hours.</p>"
        )
    else:
        for item in items:
            rank = item.get("rank", "")
            subject = item.get("subject", "(no subject)")
            sender = item.get("sender", "")
            date = item.get("date", "")
            summary = item.get("summary", "")
            why = item.get("why_it_matters", "")

            html_parts += [
                "<div class='card'>",
                f"<h2>#{rank} &mdash; {subject}</h2>",
                f"<p class='meta'>From: {sender} &nbsp;|&nbsp; {date}</p>",
                f"<p>{summary}</p>",
            ]
            if why:
                html_parts.append(f"<div class='why'>💡 <strong>Why it matters:</strong> {why}</div>")
            html_parts.append("</div>")

    html_parts += [
        "<div class='footer'>Generated by AI Email Digest &mdash; powered by Claude</div>",
        "</body>",
        "</html>",
    ]

    return "\n".join(html_parts)
