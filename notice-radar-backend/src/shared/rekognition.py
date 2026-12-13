import boto3
import os
import re
from typing import List, Dict, Any
from datetime import datetime

_rkg = None
def get_rekognition():
    global _rkg
    if _rkg is None:
        # Rekognition usually defaults to the region of the Lambda
        _rkg = boto3.client("rekognition", region_name=os.environ.get("AWS_REGION"))
    return _rkg

def extract_text_from_image(bucket_name: str, file_key: str) -> str:
    """Calls Rekognition to extract raw text from an image in S3."""
    try:
        response = get_rekognition().detect_text(
            Image={
                'S3Object': {
                    'Bucket': bucket_name,
                    'Name': file_key
                }
            }
        )
        
        # Combine all detected lines into one string
        detected_lines = []
        for text in response.get('TextDetections', []):
            if text['Type'] == 'LINE':
                detected_lines.append(text['DetectedText'])
                
        return "\n".join(detected_lines)
    except Exception as e:
        print(f"Rekognition Error: {e}")
        return ""

def extract_deadlines_from_text(text: str) -> List[Dict[str, Any]]:
    """
    Since we don't have an LLM, we use Regex to find dates 
    and try to extract a title/description around them.
    """
    deadlines = []
    
    # 1. Regex patterns to look for (Matches YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, etc.)
    date_pattern = r'\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b'
    
    # Find all matches in the text
    matches = list(re.finditer(date_pattern, text))
    
    for match in matches:
        raw_date = match.group(1)
        
        # Normalize date to YYYY-MM-DD
        normalized_date = None
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d/%m/%y", "%d-%m-%y"):
            try:
                normalized_date = datetime.strptime(raw_date, fmt).strftime("%Y-%m-%d")
                break
            except ValueError:
                continue
                
        if not normalized_date:
            continue # Skip if we can't parse it properly

        # 2. Try to grab the surrounding text for context (Title & Description)
        start_idx = max(0, match.start() - 50)
        end_idx = min(len(text), match.end() + 100)
        context = text[start_idx:end_idx].replace('\n', ' ').strip()
        
        # Simple logic: First 80 chars of context is the title
        title = context[:80] + "..." if len(context) > 80 else context
        
        # Look for time nearby (e.g., 10:00 AM or 14:30)
        time_pattern = r'\b(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)\b'
        time_match = re.search(time_pattern, context)
        deadline_time = time_match.group(1) if time_match else None

        deadlines.append({
            "title": title,
            "deadline_date": normalized_date,
            "deadline_time": deadline_time,
            "description": context,
            "source_text": context[:200]
        })
        
    return deadlines

# --- Main function you will call from your Lambda (process/app.py) ---

def extract_deadlines(bucket_name: str, file_key: str) -> List[Dict[str, Any]]:
    """Main entry point: Gets text from image, then parses dates."""
    # 1. OCR via Rekognition
    raw_text = extract_text_from_image(bucket_name, file_key)
    
    if not raw_text:
        return []
        
    # 2. Parse dates via Python
    return extract_deadlines_from_text(raw_text)