import boto3
import os
from boto3.dynamodb.conditions import Key
from typing import List, Optional, Dict, Any
from .models import Notice, FeedItem, ReminderJob

_table = None
def get_table():
    global _table
    if _table is None:
        _table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])
    return _table

# --- Notice Ops ---
def save_notice(notice: Notice) -> None:
    table = get_table()
    # Compute GSI Keys
    notice.GSI2PK = f"GROUP#{notice.groupId}"
    if notice.confirmedDeadlines:
        first_dl = notice.confirmedDeadlines[0].get("date", "0000-00-00")
        notice.GSI2SK = f"NOTICE#{first_dl}#{notice.noticeId}"
    if notice.status == "PUBLISHED" and notice.confirmedDeadlines:
        for dl in notice.confirmedDeadlines:
            # We only need one GSI3 entry per notice (earliest deadline) for scanning
            # But for simplicity, store earliest
            earliest = min(dl.get("date", "9999-99-99") for dl in notice.confirmedDeadlines)
            notice.GSI3PK = "STATUS#PUBLISHED"
            notice.GSI3SK = f"DEADLINE#{earliest}"
            break
    item = notice.model_dump(mode="json", exclude_none=True)
    table.put_item(Item=item)

def get_notice(group_id: str, notice_id: str) -> Optional[Notice]:
    table = get_table()
    resp = table.get_item(Key={"PK": f"GROUP#{group_id}", "SK": f"NOTICE#{notice_id}"})
    return Notice(**resp["Item"]) if "Item" in resp else None

def query_group_notices(group_id: str) -> List[Notice]:
    table = get_table()
    resp = table.query(
        IndexName="GroupNoticesIndex",
        KeyConditionExpression=Key("GSI2PK").eq(f"GROUP#{group_id}")
    )
    return [Notice(**item) for item in resp.get("Items", [])]

# --- Feed Ops ---
def batch_write_feed(items: List[FeedItem]) -> None:
    table = get_table()
    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item.model_dump(mode="json", exclude_none=True))

def query_user_feed(user_id: str, limit: int = 50, last_key: Optional[Dict] = None) -> Dict[str, Any]:
    table = get_table()
    kwargs = {
        "IndexName": "UserFeedIndex",
        "KeyConditionExpression": Key("GSI1PK").eq(f"USER#{user_id}"),
        "ScanIndexForward": True,  # Earliest deadline first
        "Limit": limit,
    }
    if last_key:
        kwargs["ExclusiveStartKey"] = last_key
    resp = table.query(**kwargs)
    return {
        "items": [FeedItem(**item) for item in resp.get("Items", [])],
        "last_evaluated_key": resp.get("LastEvaluatedKey")
    }

def update_feed_items(notice_id: str, group_id: str, changes: List[Dict]) -> None:
    """Update deadline/title in FeedItems for a specific notice."""
    table = get_table()
    # Query all feed items for this notice (scan GSI1 is hard, so we use PK=USER#*? No.)
    # HACKATHON: Store noticeId in FeedItem SK, so we can't query easily.
    # Better: Add GSI4 on noticeId? Too complex.
    # SIMPLE: When publishing, we know members. Just update them directly via batch.
    pass  # Implement if time: loop members -> update_item

# --- Membership Ops ---
def get_group_members(group_id: str) -> List[Dict[str, Any]]:
    """Returns list of {userId, email, pushToken} for a group."""
    table = get_table()
    resp = table.query(
        IndexName="GroupNoticesIndex",  # Reuse? No, Membership is different PK.
        # Membership PK = USER#<uid>, SK = GROUP#<gid>
        # We need a GSI on GROUP#<gid> -> Let's assume we add GSI4 or scan.
        # HACKATHON QUICK FIX: Store membership as PK=GROUP#<gid>, SK=MEMBER#<uid>
    )
    # For now, return mock or implement proper GSI.
    # TODO: Add GSI4 PK=GROUP#<gid>, SK=MEMBER#<uid> in template.yaml
    return []

def add_user_to_group(user_id: str, group_id: str, role: str = "MEMBER") -> None:
    table = get_table()
    table.put_item(Item={
        "PK": f"USER#{user_id}",
        "SK": f"GROUP#{group_id}",
        "GSI1PK": f"GROUP#{group_id}",  # GSI for "Members of Group"
        "GSI1SK": f"MEMBER#{user_id}",
        "role": role,
        "joinedAt": datetime.utcnow().isoformat() + "Z"
    })

# --- Reminder Ops ---
def save_reminder_job(job: ReminderJob) -> None:
    table = get_table()
    table.put_item(Item=job.model_dump(mode="json"))

def mark_reminder_sent(notice_id: str, deadline_date: str) -> None:
    table = get_table()
    table.update_item(
        Key={"PK": f"NOTICE#{notice_id}", "SK": f"REMINDER#{deadline_date}"},
        UpdateExpression="SET sent = :t",
        ExpressionAttributeValues={":t": True}
    )
