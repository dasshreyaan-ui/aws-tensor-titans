# Notice Radar

College notices about exam forms, fee deadlines and placement drives get buried in WhatsApp groups, emails and PDFs, so students miss important deadlines. Notice Radar lets students upload any notice (a PDF, screenshot or text), and Amazon Bedrock extracts the deadline, who it applies to and the action needed. Deadlines appear on a dashboard sorted by urgency, and EventBridge with SES sends email reminders before each one, so nothing gets missed.

## AWS setup
- Region: `ap-south-1` (Mumbai)
- DynamoDB table: `notices`
- S3 bucket: `notice-radar-uploads-tensor-titans`

## API contract
| Method | Route | Body | Returns |
|---|---|---|---|
| POST | `/upload` | – | `{ uploadUrl, key }` |
| POST | `/process` | `{ key }` or `{ text }` | `{ notice }` |
| GET | `/notices` | – | `[ notice ]` |

Notice object:
​```json
{
  "id": "string",
  "title": "string",
  "deadline": "YYYY-MM-DD",
  "audience": "string",
  "action": "string",
  "summary": "string"
}
​```

## Team
| Role | Member |
|---|---|
| Leader – setup, integration, AWS video | |
| Backend – Lambda, API | |
| AI & reminders – Bedrock, EventBridge, SES | |
| Frontend – UI, Amplify, demo video | |

## Tech stack
TBD

## AI tools used
TBD