import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

const s3Client = new S3Client({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);

const TABLE_NAME = process.env.TABLE_NAME;

const streamToString = async (stream) => {
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf-8");
};

export const handler = async (event) => {
  try {
    for (const record of event.Records) {

      const snsMessage = JSON.parse(record.Sns.Message);

      const bucket =
        snsMessage.Records[0].s3.bucket.name;

      const key =
        decodeURIComponent(
          snsMessage.Records[0].s3.object.key
        );

      if (!key.toLowerCase().endsWith(".json")) {
        console.log("Not a JSON file");
        continue;
      }

      const response = await s3Client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key
        })
      );

      const fileContent =
        await streamToString(response.Body);

      const jsonData =
        JSON.parse(fileContent);

      if (!jsonData.PK || !jsonData.SK) {
        console.log("Missing PK/SK");
        continue;
      }

      await docClient.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: jsonData
        })
      );

      console.log("Item inserted");
    }

    return {
      statusCode: 200
    };
  } catch (error) {
    console.error(error);

    return {
      statusCode: 500,
      body: error.message
    };
  }
};