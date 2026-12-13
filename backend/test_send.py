import os
import boto3

ses = boto3.client("ses", region_name="ap-south-1")

SENDER = os.environ["SENDER_EMAIL"]
RECIPIENTS = [r.strip() for r in os.environ["RECIPIENTS"].split(",") if r.strip()]

item = {
    "title": "Semester fee payment",
    "deadline": "2026-12-14",
    "audience": "B.Tech 2nd year students",
    "action": "Pay the semester fee through the student portal.",
    "summary": "The last date for payment is 14 December 2026.",
}

body = (
    f"Deadline: {item['deadline']}\n"
    f"Who: {item['audience']}\n"
    f"Action: {item['action']}\n\n"
    f"{item['summary']}"
)

response = ses.send_email(
    Source=SENDER,
    Destination={"ToAddresses": RECIPIENTS},
    Message={
        "Subject": {"Data": f"Reminder: {item['title']}"},
        "Body": {"Text": {"Data": body}},
    },
)
print("Sent. MessageId:", response["MessageId"])