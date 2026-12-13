import os
from datetime import date, datetime, timedelta, timezone

import boto3

dynamodb = boto3.resource("dynamodb", region_name="ap-south-1")
table = dynamodb.Table(os.environ["TABLE_NAME"])
ses = boto3.client("ses", region_name="ap-south-1")

SENDER = os.environ["SENDER_EMAIL"]
RECIPIENTS = [r.strip() for r in os.environ["RECIPIENTS"].split(",") if r.strip()]

IST = timezone(timedelta(hours=5, minutes=30))


def today_ist():
    return datetime.now(IST).date()


def scan_all():
    items = []
    kwargs = {}
    while True:
        response = table.scan(**kwargs)
        items.extend(response.get("Items", []))
        if "LastEvaluatedKey" not in response:
            break
        kwargs["ExclusiveStartKey"] = response["LastEvaluatedKey"]
    return items


def find_due_soon(items, today):
    window_end = today + timedelta(days=2)
    result = []
    for item in items:
        if not item.get("deadline"):
            continue
        d = date.fromisoformat(item["deadline"])
        if today <= d <= window_end:
            result.append(item)
    return result


def lambda_handler(event, context):
    due_soon = find_due_soon(scan_all(), today_ist())

    for item in due_soon:
        body = (
            f"Deadline: {item['deadline']}\n"
            f"Who: {item.get('audience') or ''}\n"
            f"Action: {item.get('action') or ''}\n\n"
            f"{item.get('summary') or ''}"
        )
        ses.send_email(
            Source=SENDER,
            Destination={"ToAddresses": RECIPIENTS},
            Message={
                "Subject": {"Data": f"Reminder: {item['title']}"},
                "Body": {"Text": {"Data": body}},
            },
        )

    return {"reminded": len(due_soon)}