import json
import os
from shared.db import query_user_feed, query_group_notices, get_notice, add_user_to_group
from shared.models import Notice, FeedItem

def lambda_handler(event, context):
    """Router: /feed GET, /groups/{id}/notices GET, /groups/{id}/join POST"""
    path = event.get("requestContext", {}).get("http", {}).get("path", "")
    method = event.get("requestContext", {}).get("http", {}).get("method", "")
    params = event.get("pathParameters") or {}
    query = event.get("queryStringParameters") or {}
    user_id = event.get("requestContext", {}).get("authorizer", {}).get("jwt", {}).get("claims", {}).get("sub", "anonymous")

    if path == "/feed" and method == "GET":
        return _get_feed(user_id, query)
    elif path.startswith("/groups/") and path.endswith("/notices") and method == "GET":
        group_id = path.split("/")[2]
        return _get_group_notices(group_id)
    elif path.startswith("/groups/") and path.endswith("/join") and method == "POST":
        group_id = path.split("/")[2]
        return _join_group(user_id, group_id)
    else:
        return _resp(404, {"error": "Not found"})

def _get_feed(user_id: str, query: dict):
    limit = min(int(query.get("limit", 50)), 100)
    last_key = json.loads(query["nextToken"]) if query.get("nextToken") else None
    result = query_user_feed(user_id, limit=limit, last_key=last_key)
    return _resp(200, {
        "items": [item.model_dump(mode="json") for item in result["items"]],
        "nextToken": json.dumps(result["last_evaluated_key"]) if result.get("last_evaluated_key") else None,
    })

def _get_group_notices(group_id: str):
    notices = query_group_notices(group_id)
    return _resp(200, {"items": [n.model_dump(mode="json") for n in notices]})

def _join_group(user_id: str, group_id: str):
    add_user_to_group(user_id, group_id)
    return _resp(200, {"message": "Joined group"})

def _resp(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        "body": json.dumps(body, default=str)
    }

