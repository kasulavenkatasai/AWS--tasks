import {
    IAMClient,
    ListAttachedRolePoliciesCommand,
    ListRolePoliciesCommand,
    GetRolePolicyCommand
} from "@aws-sdk/client-iam";

import {
    DynamoDBClient,
    GetItemCommand,
    PutItemCommand
} from "@aws-sdk/client-dynamodb";

import {
    S3Client,
    PutObjectCommand
} from "@aws-sdk/client-s3";

const iam = new IAMClient({});
const dynamodb = new DynamoDBClient({});
const s3 = new S3Client({});

const TABLE_NAME = process.env.TABLE_NAME;
const BUCKET_NAME = process.env.BUCKET_NAME;

export const handler = async (event) => {

    console.log("Received Event:");
    console.log(JSON.stringify(event, null, 2));

    for (const record of event.Records) {

        const body = JSON.parse(record.body);

        const detail = body.detail;

        const roleName = detail.requestParameters.roleName;

        console.log("Role Name:", roleName);
        // Read existing record from DynamoDB
        const dbResult = await dynamodb.send(
            new GetItemCommand({
                TableName: TABLE_NAME,
                Key: {
                    RoleName: { S: roleName },
                    PolicyName: { S: "LATEST" }
                }
            })
        );

        console.log("DynamoDB Record:", dbResult.Item);

        // Get attached managed policies
        const managedPolicies = await iam.send(
            new ListAttachedRolePoliciesCommand({
                RoleName: roleName
            })
        );

        // Get inline policy names
        const inlinePolicies = await iam.send(
            new ListRolePoliciesCommand({
                RoleName: roleName
            })
        );

        const managedPolicyNames =
            managedPolicies.AttachedPolicies?.map(
                p => p.PolicyName
            ) || [];

        const inlinePolicyNames =
            inlinePolicies.PolicyNames || [];

        const allPolicies = [
            ...managedPolicyNames,
            ...inlinePolicyNames
        ];

        console.log("Current Policies:", allPolicies);
            // Compare with DynamoDB
    const oldPolicies =
      dbResult.Item?.Policies?.S
        ? JSON.parse(dbResult.Item.Policies.S)
        : [];

    const changed =
      JSON.stringify(oldPolicies.sort()) !==
      JSON.stringify(allPolicies.sort());

    console.log("Policy Changed:", changed);

    // Update DynamoDB
    await dynamodb.send(
      new PutItemCommand({
        TableName: TABLE_NAME,
        Item: {
          RoleName: { S: roleName },
          PolicyName: { S: "LATEST" },
          Policies: { S: JSON.stringify(allPolicies) },
          Changed: { BOOL: changed }
        }
      })
    );

    // Save policy details to S3
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: `${roleName}.json`,
        Body: JSON.stringify(
          {
            RoleName: roleName,
            ManagedPolicies: managedPolicyNames,
            InlinePolicies: inlinePolicyNames,
            Changed: changed
          },
          null,
          2
        ),
        ContentType: "application/json"
      })
    );

    console.log(`Saved ${roleName}.json to S3`);
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: "Task 7 completed successfully"
    })
  };
};