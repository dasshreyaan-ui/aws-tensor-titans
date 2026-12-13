import json
import os
import uuid
import boto3
from shared.rekognition import extract_deadlines

# Initialize DynamoDB directly here to avoid model mismatches
dynamodb = boto3.resource('dynamodb')
TABLE_NAME = os.environ.get('TABLE_NAME')
table = dynamodb.Table(TABLE_NAME)

def lambda_handler(event, context):
    try:
        # 1. Parse input
        body = json.loads(event.get('body', '{}'))
        file_key = body.get('key')
        
        if not file_key:
            return {
                "statusCode": 400, 
                "headers": {"Access-Control-Allow-Origin": "*"},
                "body": json.dumps({"error": "Missing file key"})
            }

        bucket_name = os.environ.get('BUCKET_NAME')
        
        # 2. Extract deadlines using Rekognition
        deadlines = extract_deadlines(bucket_name, file_key)
        
        if not deadlines:
            return {
                "statusCode": 200, 
                "headers": {"Access-Control-Allow-Origin": "*"},
                "body": json.dumps({"message": "No dates found in this image.", "count": 0})
            }

        # 3. Save directly to DynamoDB using the schema from your template.yaml
        saved_items = []
        for deadline in deadlines:
            notice_id = str(uuid.uuid4())
            
            # Construct the Item based on your DynamoDB Single Table design
            item = {
                'PK': f"NOTICE#{notice_id}",           # Partition Key
                'SK': f"STATUS#PENDING",               # Sort Key
                'id': notice_id,
                'title': deadline.get('title', 'Untitled'),
                'deadline_date': deadline.get('deadline_date'),
                'deadline_time': deadline.get('deadline_time'),
                'description': deadline.get('description'),
                'status': 'PENDING',
                'sourceKey': file_key,
                # Stub out GSI keys so the database doesn't complain
                'GSI1PK': 'STATUS#PENDING',
                'GSI1SK': f"NOTICE#{notice_id}"
            }
            
            table.put_item(Item=item)
            saved_items.append(item)

        return {
            "statusCode": 200,
            "headers": {"Access-Control-Allow-Origin": "*"},
            "body": json.dumps({
                "message": "Successfully processed image",
                "count": len(saved_items),
                "deadlines": saved_items
            })
        }
    except Exception as e:
        print(f"Error: {e}")
        return {
            "statusCode": 500, 
            "headers": {"Access-Control-Allow-Origin": "*"},
            "body": json.dumps({"error": str(e)})
        }