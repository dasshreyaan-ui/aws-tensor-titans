import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };

export const handler = async () => {
  const res = await ddb.send(new ScanCommand({ TableName: process.env.TABLE_NAME || "notices" }));
  const items = (res.Items || [])
    .map(({ rawText, ...rest }) => rest)
    .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  return { statusCode: 200, headers: CORS, body: JSON.stringify(items) };
};
