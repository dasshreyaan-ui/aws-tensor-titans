// Notice Radar - POST /process
// Body: { "key": "uploads/abc.jpg" }  (image already uploaded to S3)
//    or { "text": "pasted notice text" }
// Flow: S3 image -> Rekognition DetectText -> parse with chrono-node -> save to DynamoDB

import { RekognitionClient, DetectTextCommand } from "@aws-sdk/client-rekognition";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import * as chrono from "chrono-node";
import { randomUUID } from "crypto";

const BUCKET = process.env.BUCKET_NAME;
const TABLE = process.env.TABLE_NAME || "notices";

const rekognition = new RekognitionClient({});
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

const reply = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json", ...CORS },
  body: JSON.stringify(body),
});

// ---------- 1. Get text ----------
async function textFromImage(key) {
  const res = await rekognition.send(
    new DetectTextCommand({ Image: { S3Object: { Bucket: BUCKET, Name: key } } })
  );
  return (res.TextDetections || [])
    .filter((t) => t.Type === "LINE")
    .map((t) => t.DetectedText)
    .join("\n");
}

// ---------- 2. Pull out the fields ----------
const DEADLINE_WORDS =
  /(last date|deadline|due|on or before|before|by|till|until|latest by|closes?|submit|register|apply|pay)/i;

function findDeadline(text) {
  // en.GB = day first, so 25/12/2026 and 05/01/2027 parse the Indian way
  const results = chrono.en.GB.parse(text, new Date(), { forwardDate: true });
  if (!results.length) return null;

  const scored = results.map((r) => {
    const before = text.slice(Math.max(0, r.index - 40), r.index);
    let score = 0;
    if (DEADLINE_WORDS.test(before)) score += 10;
    if (r.start.isCertain("day") && r.start.isCertain("month")) score += 3;
    if (r.start.isCertain("year")) score += 1;
    const date = (r.end || r.start).date(); // for "from X to Y" use the end date
    return { date, score };
  });

  scored.sort((a, b) => b.score - a.score || a.date - b.date);
  return scored[0].date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function findTitle(lines) {
  const skip = /^(notice|office of|no\.?|date|ref|university|kiit|kmt|registrar)/i;
  const line = lines.find((l) => l.split(/\s+/).length >= 4 && !skip.test(l.trim()));
  if (!line) return "Untitled notice";
  return line.length > 80 ? line.slice(0, 77) + "..." : line;
}

function findAudience(text) {
  const parts = new Set();
  const years = text.match(/\b(1st|2nd|3rd|4th|first|second|third|final|fourth)\s+year\b/gi);
  const sems = text.match(/\b\d(st|nd|rd|th)?\s*sem(ester)?\b/gi);
  const branches = text.match(
    /\b(B\.?\s?Tech|M\.?\s?Tech|MCA|MBA|BCA|BBA|CSE|IT|ECE|EEE|ME|CE|Civil|Mechanical)\b/gi
  );
  [years, sems, branches].forEach((arr) =>
    (arr || []).forEach((a) => parts.add(a.replace(/\s+/g, " ").trim()))
  );
  return parts.size ? [...parts].slice(0, 5).join(", ") : "All students";
}

function findAction(lines) {
  const verbs =
    /\b(submit|register|pay|apply|fill|attend|report|upload|collect|deposit|complete|enrol|enroll)\b/i;
  const line = lines.find((l) => verbs.test(l));
  return line ? line.trim() : "Read the full notice";
}

function summarise(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 220 ? clean.slice(0, 217) + "..." : clean;
}

// ---------- 3. Handler ----------
export const handler = async (event) => {
  if (event.requestContext?.http?.method === "OPTIONS") return reply(200, {});

  try {
    const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : event.body || {};
    let text = body.text;

    if (!text && body.key) text = await textFromImage(body.key);
    if (!text || !text.trim()) return reply(400, { error: "Send { key } or { text }, or no text was found" });

    const lines = text.split(/\n|(?<=\.)\s+/).map((l) => l.trim()).filter(Boolean);

    const notice = {
      id: randomUUID(),
      title: findTitle(lines),
      deadline: findDeadline(text), // null if no date found - frontend lets user fill it
      audience: findAudience(text),
      action: findAction(lines),
      summary: summarise(text),
      rawText: text,
      sourceKey: body.key || null,
      createdAt: new Date().toISOString(),
      reminded: false,
    };

    await ddb.send(new PutCommand({ TableName: TABLE, Item: notice }));
    return reply(200, { notice });
  } catch (err) {
    console.error(err);
    return reply(500, { error: err.message });
  }
};
