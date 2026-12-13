from datetime import date
from reminder import find_due_soon

items = [
    {"title": "Due tomorrow", "deadline": "2026-12-14"},
    {"title": "Due in 5 days", "deadline": "2026-12-18"},
    {"title": "No deadline", "deadline": None},
]

result = find_due_soon(items, date(2026, 12, 13))
print([item["title"] for item in result])