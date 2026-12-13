from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid

# --- Input Models ---
class NoticeCreate(BaseModel):
    s3_key: str
    group_id: str
    original_filename: str

class ApproveNoticeRequest(BaseModel):
    confirmed_deadlines: List[Dict[str, Any]]  # [{date, time, title, desc}]
    # Frontend sends edited deadlines here

# --- Stored Models (DynamoDB Items) ---
class Notice(BaseModel):
    # Keys
    PK: str  # GROUP#<gid>
    SK: str  # NOTICE#<nid>
    GSI1PK: Optional[str] = None  # Not used for Notice
    GSI1SK: Optional[str] = None
    GSI2PK: Optional[str] = None  # GROUP#<gid>
    GSI2SK: Optional[str] = None  # NOTICE#<date>#<nid>
    GSI3PK: Optional[str] = None  # STATUS#PUBLISHED
    GSI3SK: Optional[str] = None  # DEADLINE#<date>

    # Data
    noticeId: str = Field(default_factory=lambda: f"NOTICE#{uuid.uuid4()}")
    groupId: str
    groupName: str
    createdBy: str
    status: str = "PENDING_REVIEW"  # PENDING_REVIEW, PUBLISHED, ARCHIVED
    version: int = 1
    sourceText: str
    extractedDeadlines: List[Dict[str, Any]] = []  # Raw AI output
    confirmedDeadlines: List[Dict[str, Any]] = []  # Human approved
    createdAt: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")
    publishedAt: Optional[str] = None

class FeedItem(BaseModel):
    PK: str  # USER#<uid>
    SK: str  # NOTICE#<nid>#GROUP#<gid>
    GSI1PK: str  # USER#<uid>
    GSI1SK: str  # DEADLINE#<date>#NOTICE#<nid>
    userId: str
    noticeId: str
    groupId: str
    groupName: str
    title: str
    deadline: str  # YYYY-MM-DD
    deadlineTime: Optional[str] = None
    read: bool = False
    seenAt: Optional[str] = None

class ReminderJob(BaseModel):
    PK: str  # NOTICE#<nid>
    SK: str  # REMINDER#<deadline_date>
    scheduleName: str
    targetTime: str  # ISO
    sent: bool = False
