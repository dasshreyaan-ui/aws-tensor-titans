import boto3
import os

_s3 = None
def get_s3():
    global _s3
    if _s3 is None:
        _s3 = boto3.client("s3")
    return _s3

def generate_presigned_put_url(key: str, content_type: str, expires_in: int = 3600) -> str:
    return get_s3().generate_presigned_url(
        "put_object",
        Params={
            "Bucket": os.environ["BUCKET_NAME"],
            "Key": key,
            "ContentType": content_type,
        },
        ExpiresIn=expires_in,
    )

def download_file(key: str) -> bytes:
    obj = get_s3().get_object(Bucket=os.environ["BUCKET_NAME"], Key=key)
    return obj["Body"].read()

