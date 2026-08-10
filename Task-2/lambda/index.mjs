import { IAMClient, GetRoleCommand, ListAttachedRolePoliciesCommand } from "@aws-sdk/client-iam";
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const iamClient = new IAMClient({});
const dynamoClient = new DynamoDBClient({});
const snsClient = new SNSClient({});

const TABLE_NAME = process.env.TABLE_NAME;
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN;

export const handler = async (event) => {
    try {

        console.log("Received Event:", JSON.stringify(event, null, 2));

        const roleName = event.detail.requestParameters.roleName;

        console.log(`Role Name: ${roleName}`);

        // Get Role Details
        const roleResponse = await iamClient.send(
            new GetRoleCommand({
                RoleName: roleName
            })
        );

        const role = roleResponse.Role;

        // Get Attached Policies
        const policyResponse = await iamClient.send(
            new ListAttachedRolePoliciesCommand({
                RoleName: roleName
            })
        );

        const policies = (policyResponse.AttachedPolicies || [])
            .map(policy => policy.PolicyName)
            .join(", ");

        // Store in DynamoDB
        await dynamoClient.send(
            new PutItemCommand({
                TableName: TABLE_NAME,
                Item: {
                    rolearn: {
                        S: role.Arn
                    },
                    rolename: {
                        S: role.RoleName
                    },
                    rolepolicy: {
                        S: policies || "No Attached Policies"
                    }
                }
            })
        );

        console.log("Role stored successfully.");

        // Publish SNS Notification
        await snsClient.send(
            new PublishCommand({
                TopicArn: SNS_TOPIC_ARN,
                Subject: "New IAM Role Created",
                Message:
`A new IAM Role has been created.

Role Name: ${role.RoleName}
Role ARN: ${role.Arn}
Attached Policies: ${policies || "No Attached Policies"}`
            })
        );

        console.log("SNS notification sent successfully.");

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: "Role stored successfully and SNS notification sent.",
                roleName: role.RoleName
            })
        };

    } catch (error) {

        console.error(error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: error.message
            })
        };

    }
};