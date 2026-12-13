# Notice Radar

College notices about exam forms, fee deadlines and placement drives get buried in WhatsApp groups, emails and PDFs, so students miss important deadlines. Notice Radar lets students upload a screenshot or photo of any notice, or paste its text. Amazon Rekognition reads the text, and our Lambda extracts the deadline, who it applies to and the action needed. Deadlines appear on a dashboard sorted by urgency, and EventBridge with SES sends email reminders before each one, so nothing gets missed.

## Live
- App: TBD (Amplify URL)
- API: https://7mtwwpx50d.execute-api.ap-south-1.amazonaws.com

## AWS services used
| Service | What it does in Notice Radar |
|---|---|
| Amazon S3 | Stores uploaded notice images |
| Amazon API Gateway (HTTP API) | Public API for the frontend |
| AWS Lambda | `uploadUrl`, `processNotice`, `listNotices`, reminder function |
| Amazon Rekognition | Reads text from notice images (DetectText) |
| Amazon DynamoDB | Stores extracted notices and deadlines |
| Amazon EventBridge | Runs the daily reminder check |
| Amazon SES | Sends deadline reminder emails |
| AWS Amplify Hosting | Hosts the web app |
| Amazon CloudWatch | Lambda logs and monitoring |

## Architecture
![Architecture](docs/architecture.png)

Flow: the browser gets a presigned URL from `POST /upload` and uploads the image straight to S3, then calls `POST /process`. Lambda sends the image to Rekognition, extracts the deadline, audience and action, and saves the notice to DynamoDB. `GET /notices` returns all notices sorted by deadline. A daily EventBridge schedule runs the reminder Lambda, which emails students about deadlines due within 48 hours.

## API
| Method | Route | Body | Returns |
|---|---|---|---|
| POST | `/upload` | `{ contentType }` | `{ uploadUrl, key }` |
| POST | `/process` | `{ key }` or `{ text }` | `{ notice }` |
| GET | `/notices` | – | `[ notice ]` |

## Tech stack
- Frontend: TBD
- Backend: Node.js 22 on AWS Lambda, AWS SDK v3
- Region: ap-south-1 (Mumbai)

## Setup
1. Create a DynamoDB table `notices` (partition key `id`, String) and an S3 bucket with CORS for PUT and GET.
2. Deploy the Lambdas in `/backend`. For `processNotice`, run `npm install` and upload the folder as a zip.