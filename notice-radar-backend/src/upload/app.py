import json
import uuid
import os
from urllib.parse import unquote_plus
from shared.s3 import generate_presigned_put_url

def lambda_handler(event, context):
    body = json.loads(event.get("body", "{}"))
    filename = body.get("filename")
    content_type = body.get("content_type", "application/octet-stream")
    user_id = body.get("user_id")  # From Cognito in production
    group_id = body.get("group_id")

    if not filename or not group_id:
        return _resp(400, {"error": "filename and group_id required"})

    safe_filename = unquote_plus(filename).replace(" ", "_")
    s3_key = f"uploads/{group_id}/{user_id or 'anon'}/{uuid.uuid4()}/{safe_filename}"

    presigned_url = generate_presigned_put_url(s3_key, content_type, expires_in=3600)

    return _resp(200, {
        "upload_url": presigned_url,
        "s3_key": s3_key,
        "expires_in": 3600,
        "method": "PUT",
        "headers": {"Content-Type": content_type}
    })

def _resp(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        "body": json.dumps(body)
    }
