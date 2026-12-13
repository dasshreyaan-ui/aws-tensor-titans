# Notice Radar

College notices about exam forms, fee deadlines and placement drives get buried in WhatsApp groups, emails and PDFs, so students miss important deadlines. Notice Radar lets students upload a screenshot, photo or PDF of any notice, or paste its text. Amazon Rekognition reads text from images, and our Lambda extracts the deadline, who it applies to and the action needed. A class rep reviews and approves each notice, approved deadlines appear on a dashboard sorted by urgency, and EventBridge with SNS sends email reminders before each one, so nothing gets missed.

## Live
- App: TBD (Amplify URL)
- API: https://7mtwwpx50d.execute-api.ap-south-1.amazonaws.com

## AWS services used
| Service | What it does in Notice Radar |
|---|---|
| AWS Amplify Hosting | Hosts the web app |
| Amazon API Gateway (HTTP API) | Public API for the frontend, with CORS |
| AWS Lambda | `uploadUrl`, `processNotice`, `reviewNotice`, `listNotices`, `sendReminders` |
| Amazon S3 | Stores uploaded notice images |
| Amazon Rekognition | Reads text from notice images (DetectText) |
| Amazon DynamoDB | Stores notices, deadlines and review status |
| Amazon EventBridge Scheduler | Runs the reminder check once a day |
| Amazon SNS | Sends deadline reminder emails to subscribed students |
| Amazon CloudWatch | Lambda logs and monitoring |

All services run in `ap-south-1` (Mumbai).

## Architecture
![Architecture](docs/architecture.png)

1. `POST /upload` returns a presigned S3 URL.
2. The browser uploads the notice image straight to S3.
3. `POST /process` starts extraction.
4. Rekognition DetectText reads the text from the image in S3.
5. Lambda parses the deadline, audience and action, and saves the notice to DynamoDB as `PENDING`.
6. A class rep checks and edits the notice, then approves it with `PATCH /notices/{id}`.
7. `GET /notices` shows approved deadlines to students, sorted by urgency.
8. A daily EventBridge schedule runs `sendReminders`, which emails students through SNS about deadlines due within 48 hours.

## Text extraction
- Images (PNG, JPEG) are read with Amazon Rekognition.
- PDFs are converted to text in the browser with pdf.js and sent to `/process` as text.
- Pasted text is sent to `/process` as text.

Deadlines are found with `chrono-node`, reading dates day-first (`20/12/2026` = 20 December). Dates next to words like "last date", "on or before", "submit" or "register" are ranked as the deadline.

`backend/*.py` (`extract_notice.py` and its tests) is our first Python version of the parser, used for local testing. The deployed Lambda is `backend/process-notice` (Node.js).

## API
| Method | Route | Body | Returns |
|---|---|---|---|
| POST | `/upload` | `{ contentType }` | `{ uploadUrl, key }` |
| POST | `/process` | `{ key }` or `{ text }` | `{ notice }` |
| PATCH | `/notices/{id}` | edited fields, `status: "APPROVED"` | `{ notice }` |
| GET | `/notices` | – | `[ notice ]` |

Notice object:
```json
{
  "id": "string",
  "title": "string",
  "deadline": "YYYY-MM-DD",
  "audience": "string",
  "action": "string",
  "summary": "string",
  "status": "PENDING | APPROVED"
}
```

## Tech stack
- Frontend: TBD, hosted on AWS Amplify
- Backend: Node.js 22 on AWS Lambda, AWS SDK v3
- Local parser prototype and tests: Python 3, boto3
- Region: ap-south-1 (Mumbai)

## Repository layout
| Path | What it is |
|---|---|
| `backend/process-notice/` | `processNotice` Lambda (Rekognition + deadline parsing) |
| `backend/upload-url/` | `uploadUrl` Lambda (presigned S3 upload URL) |
| `backend/list-notices/` | `listNotices` Lambda |
| `backend/*.py`, `backend/samples/` | Python parser prototype, reminder code and tests |
| `docs/architecture.png` | Architecture diagram |

## Setup
1. Create a DynamoDB table `notices` (partition key `id`, String, on-demand).
2. Create an S3 bucket with CORS allowing `PUT` and `GET`.
3. Deploy the Lambdas in `/backend`. For `processNotice`, run `npm install` in its folder and upload the folder as a zip.
4. Set the environment variables: `BUCKET_NAME`, `TABLE_NAME`, and `TOPIC_ARN` for `sendReminders`.
5. Create an HTTP API in API Gateway with the routes above, and turn on CORS.
6. Create an SNS topic, add email subscriptions, and schedule `sendReminders` daily with EventBridge Scheduler.
7. Put the API URL in the frontend config and deploy it on Amplify Hosting.

## Security
- No access keys in the code or the repo. Each Lambda uses its own IAM role.
- The S3 bucket blocks all public access. Uploads use presigned URLs that expire in 5 minutes.
- DynamoDB and S3 use encryption at rest by default.

## Libraries
- [chrono-node](https://github.com/wanasit/chrono): date parsing
- [pdf.js](https://mozilla.github.io/pdf.js/): reads text from PDFs in the browser

## AI tools used
- Claude (planning, backend code, architecture diagram)

## Team
| Role | Member |
|---|---|
| Leader – setup, integration, AWS video | |
| Backend – Lambda, API | |
| AI & reminders – EventBridge, SNS | |
| Frontend – UI, Amplify, demo video | |