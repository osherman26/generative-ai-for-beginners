"""
Grocery List Suggester
A weekly grocery addition suggester powered by Claude (claude-opus-4-6).
"""

import json
import os
from datetime import date
from pathlib import Path

import anthropic
from dotenv import load_dotenv

load_dotenv()

DATA_FILE = Path(__file__).parent / "grocery_data.json"

DEFAULT_DATA = {
    "preferences": {
        "dietary_restrictions": [],
        "cuisine_styles": [],
        "household_size": 2,
        "budget": "moderate",
    },
    "current_items": [],
    "last_suggestions": [],
    "last_run": None,
}


def load_data() -> dict:
    if DATA_FILE.exists():
        with open(DATA_FILE) as f:
            return json.load(f)
    return DEFAULT_DATA.copy()


def save_data(data: dict) -> None:
    with open(DATA_FILE, "w") as f:
        json.dump(data, f, indent=2)


def prompt_for_preferences(data: dict) -> dict:
    print("\n--- Preferences ---")
    print("(Press Enter to keep current value)\n")

    prefs = data["preferences"]

    current_restrictions = ", ".join(prefs["dietary_restrictions"]) or "none"
    value = input(f"Dietary restrictions [{current_restrictions}]: ").strip()
    if value:
        prefs["dietary_restrictions"] = [r.strip() for r in value.split(",") if r.strip()]

    current_cuisines = ", ".join(prefs["cuisine_styles"]) or "any"
    value = input(f"Preferred cuisine styles [{current_cuisines}]: ").strip()
    if value:
        prefs["cuisine_styles"] = [c.strip() for c in value.split(",") if c.strip()]

    value = input(f"Household size [{prefs['household_size']}]: ").strip()
    if value.isdigit():
        prefs["household_size"] = int(value)

    current_budget = prefs["budget"]
    value = input(f"Budget (low/moderate/high) [{current_budget}]: ").strip().lower()
    if value in ("low", "moderate", "high"):
        prefs["budget"] = value

    return data


def prompt_for_current_items(data: dict) -> dict:
    print("\n--- Current Grocery Items ---")
    current = ", ".join(data["current_items"]) or "none"
    print(f"Current items: {current}")
    print("Enter your current grocery list (comma-separated), or press Enter to keep:")
    value = input("> ").strip()
    if value:
        data["current_items"] = [item.strip() for item in value.split(",") if item.strip()]
    return data


def build_prompt(data: dict) -> str:
    prefs = data["preferences"]
    items = data["current_items"]
    last = data["last_suggestions"]

    restrictions = ", ".join(prefs["dietary_restrictions"]) if prefs["dietary_restrictions"] else "none"
    cuisines = ", ".join(prefs["cuisine_styles"]) if prefs["cuisine_styles"] else "any"
    current_list = ", ".join(items) if items else "nothing listed yet"
    previous = ", ".join(last) if last else "none"

    return f"""You are a helpful grocery shopping assistant. Based on the information below, suggest 10-15 grocery items to add to this week's shopping list.

User profile:
- Household size: {prefs["household_size"]} people
- Dietary restrictions: {restrictions}
- Preferred cuisine styles: {cuisines}
- Budget: {prefs["budget"]}

Current pantry/grocery items: {current_list}

Items suggested last week (avoid repeating the same ones): {previous}

Today's date: {date.today().strftime("%B %d, %Y")}

Please suggest items that:
1. Complement what they already have
2. Enable balanced, nutritious meals for the week
3. Avoid their dietary restrictions
4. Fit their budget and cuisine preferences
5. Are different from last week's suggestions

Format your response as a numbered list with a brief reason for each item. End with a short meal idea using items from both their current list and your suggestions."""


def generate_suggestions(data: dict) -> list[str]:
    client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    print("\n--- Weekly Grocery Suggestions ---\n")

    full_response = ""
    with client.messages.stream(
        model="claude-opus-4-6",
        max_tokens=1024,
        thinking={"type": "adaptive"},
        messages=[{"role": "user", "content": build_prompt(data)}],
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
            full_response += text

    print("\n")

    # Extract suggested items (numbered list lines) for next-week deduplication
    suggestions = []
    for line in full_response.splitlines():
        line = line.strip()
        if line and line[0].isdigit() and "." in line:
            # Extract item name: "1. Chicken breast - reason" -> "Chicken breast"
            item_part = line.split(".", 1)[-1].strip()
            item_name = item_part.split(" - ")[0].split(":")[0].strip()
            if item_name:
                suggestions.append(item_name)

    return suggestions


def main():
    print("=" * 50)
    print("  Weekly Grocery List Suggester")
    print("=" * 50)

    data = load_data()

    # Check if preferences need updating (first run or user wants to update)
    if data["last_run"] is None:
        print("\nFirst run! Let's set up your preferences.")
        data = prompt_for_preferences(data)
    else:
        print(f"\nLast run: {data['last_run']}")
        update = input("Update preferences? (y/N): ").strip().lower()
        if update == "y":
            data = prompt_for_preferences(data)

    data = prompt_for_current_items(data)

    suggestions = generate_suggestions(data)

    data["last_suggestions"] = suggestions
    data["last_run"] = date.today().isoformat()
    save_data(data)

    print("Suggestions saved. Run again next week for fresh ideas!")


if __name__ == "__main__":
    main()
