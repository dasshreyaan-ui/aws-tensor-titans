import json
import os
import re
from datetime import date

import boto3

rekognition = boto3.client("rekognition", region_name="ap-south-1")

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}
MONTH_RE = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?"

DATE_PATTERNS = [
    # 20 December 2026, 8th Jan 2027
    re.compile(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+{MONTH_RE}(?:,?\s*(\d{{4}}))?", re.I),
    # Dec 20th, December 20, 2026
    re.compile(rf"\b{MONTH_RE}\s+(\d{{1,2}})(?:st|nd|rd|th)?\b,?(?:\s*(\d{{4}}))?", re.I),
    # 20/12/2026 (day first)
    re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b"),
    # 2026-12-20
    re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b"),
]

DEADLINE_CONTEXT = re.compile(
    r"\b(last date|due|by|deadline|before|submit|submission|on or before)\b", re.I
)

AUDIENCE_PATTERNS = [
    re.compile(r"\b(?:B\.?\s?Tech|M\.?\s?Tech)\s+\d(?:st|nd|rd|th)\s+(?:year|semester)(?:\s+students)?", re.I),
    re.compile(r"\b\d(?:st|nd|rd|th)\s+(?:year|semester)\s+students\b", re.I),
    re.compile(r"\b(?:B\.?\s?Tech|M\.?\s?Tech|MBA|MCA)\s+students\b", re.I),
]

ACTION_WORDS = re.compile(r"\b(pay|submit|register|apply|clear|must|collect|contact)\w*\b", re.I)

STUB_RESULT = {
    "title": "Fee payment reminder",
    "deadline": "2026-12-20",
    "audience": "B.Tech 2nd year",
    "action": "Pay the semester fee through the portal.",
    "summary": "Fee payment closes on 20 December. Late payment attracts a fine.",
}


def parse_json(raw):
    cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    data = json.loads(cleaned)
    for key in ["title", "deadline", "audience", "action", "summary"]:
        data.setdefault(key, None)
    return data


def _make_date(day, month, year_str):
    today = date.today()
    year = int(year_str) if year_str else today.year
    try:
        d = date(year, month, day)
    except ValueError:
        return None
    # No year written and the date is well in the past: assume next year
    if not year_str and (today - d).days > 180:
        try:
            d = date(year + 1, month, day)
        except ValueError:
            return None
    return d


def _find_dates(text):
    found = []
    for m in DATE_PATTERNS[0].finditer(text):
        d = _make_date(int(m.group(1)), MONTHS[m.group(2)[:3].lower()], m.group(3))
        found.append((m.start(), d))
    for m in DATE_PATTERNS[1].finditer(text):
        d = _make_date(int(m.group(2)), MONTHS[m.group(1)[:3].lower()], m.group(3))
        found.append((m.start(), d))
    for m in DATE_PATTERNS[2].finditer(text):
        d = _make_date(int(m.group(1)), int(m.group(2)), m.group(3))
        found.append((m.start(), d))
    for m in DATE_PATTERNS[3].finditer(text):
        d = _make_date(int(m.group(3)), int(m.group(2)), m.group(1))
        found.append((m.start(), d))
    return sorted([(pos, d) for pos, d in found if d], key=lambda x: x[0])


def _pick_deadline(text):
    found = _find_dates(text)
    if not found:
        return None
    for pos, d in found:
        context = text[max(0, pos - 40):pos]
        if DEADLINE_CONTEXT.search(context):
            return d.isoformat()
    return found[0][1].isoformat()


def _split_sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if s.strip()]


def parse_notice(text):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not lines:
        raise ValueError("No text to parse")

    # Title: first line, without a leading label like "Circular:"
    title = re.sub(r"^(circular|notice|reminder|announcement)\s*:\s*", "", lines[0], flags=re.I)
    title = title[:80]

    # Body: everything after the title line (or the title line itself if it is the only line)
    body = " ".join(lines[1:]) if len(lines) > 1 else lines[0]
    sentences = _split_sentences(body)

    audience = None
    for pattern in AUDIENCE_PATTERNS:
        m = pattern.search(body)
        if m:
            audience = m.group(0).strip()
            break

    action = None
    for sentence in sentences:
        if ACTION_WORDS.search(sentence):
            action = sentence
            break

    summary = " ".join(sentences[:2])[:300] or None

    return {
        "title": title,
        "deadline": _pick_deadline(text),
        "audience": audience,
        "action": action,
        "summary": summary,
    }


def _read_image(file_bytes=None, s3_bucket=None, s3_key=None):
    # Rekognition handles PNG and JPEG only.
    if s3_key:
        image = {"S3Object": {"Bucket": s3_bucket, "Name": s3_key}}
    else:
        image = {"Bytes": file_bytes}
    response = rekognition.detect_text(Image=image)
    lines = [d["DetectedText"] for d in response["TextDetections"] if d["Type"] == "LINE"]
    return "\n".join(lines)


def extract_notice(text=None, file_bytes=None, file_format=None, s3_bucket=None, s3_key=None):
    if os.environ.get("USE_STUB") == "1":
        return dict(STUB_RESULT)

    if s3_key and s3_key.lower().endswith(".pdf"):
        raise ValueError("PDFs are converted in the browser with pdf.js. Send the text instead.")
    if file_format and file_format.lower() == "pdf":
        raise ValueError("PDFs are converted in the browser with pdf.js. Send the text instead.")

    combined = text or ""
    if file_bytes or s3_key:
        ocr_text = _read_image(file_bytes=file_bytes, s3_bucket=s3_bucket, s3_key=s3_key)
        combined = f"{combined}\n{ocr_text}".strip()

    if not combined.strip():
        raise ValueError("No text found in the notice")

    return parse_notice(combined)