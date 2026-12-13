from datetime import date
import reminder

items = [
    {"title": "Hostel fee", "deadline": "2026-12-14", "audience": "B.Tech 2nd year",
     "action": "Clear hostel dues.", "summary": "Pay before the deadline."},
    {"title": "Library notice", "deadline": "2026-12-30", "audience": None,
     "action": None, "summary": "Library closed for holidays."},
]

reminder.scan_all = lambda: items
reminder.today_ist = lambda: date(2026, 12, 13)

print(reminder.lambda_handler({}, None))