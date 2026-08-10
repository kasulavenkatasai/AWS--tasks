import { STSClient, AssumeRoleCommand } from "@aws-sdk/client-sts";

import {
    S3Client,
    GetObjectCommand,
    PutObjectCommand
} from "@aws-sdk/client-s3";

import {
    CloudFormationClient,
    CreateStackCommand,
    DescribeStacksCommand
} from "@aws-sdk/client-cloudformation";

const stsClient = new STSClient({
    region: "us-east-1"
});

export const handler = async () => {

    try {

        // Step 1 - Assume Role
        const assumeRoleResponse = await stsClient.send(
            new AssumeRoleCommand({
                RoleArn: process.env.CROSS_ACCOUNT_ROLE_ARN,
                RoleSessionName: "Task3Session"
            })
        );

        console.log("AssumeRole Successful");

        const credentials = {
            accessKeyId: assumeRoleResponse.Credentials.AccessKeyId,
            secretAccessKey: assumeRoleResponse.Credentials.SecretAccessKey,
            sessionToken: assumeRoleResponse.Credentials.SessionToken
        };

        // Step 2 - Create Cross Account Clients
        const s3Client = new S3Client({
            region: process.env.CROSS_ACCOUNT_REGION,
            credentials
        });

        const cloudFormationClient = new CloudFormationClient({
            region: process.env.CROSS_ACCOUNT_REGION,
            credentials
        });

        // Step 3 - Read Object from Cross Account S3
        const objectResponse = await s3Client.send(
            new GetObjectCommand({
                Bucket: process.env.CROSS_ACCOUNT_BUCKET,
                Key: process.env.OBJECT_KEY
            })
        );

        const objectContent = await objectResponse.Body.transformToString();

        console.log("Object Content:");
        console.log(objectContent);

        // Step 4 - Create CloudFormation Stack
        const stackName = `CrossAccountStack-${Date.now()}`;

        await cloudFormationClient.send(
            new CreateStackCommand({
                StackName: stackName,

                // Upload lambda-template.json to S3 later
                TemplateURL: process.env.TEMPLATE_URL,

                Parameters: [
                    {
                        ParameterKey: "LambdaExecutionRoleArn",
                        ParameterValue: process.env.TARGET_LAMBDA_ROLE
                    },
                    {
                        ParameterKey: "FunctionName",
                        ParameterValue: "CrossAccountCreatedLambda"
                    }
                ],

                Capabilities: [
                    "CAPABILITY_NAMED_IAM"
                ]
            })
        );

        console.log("CloudFormation Stack Creation Started");

        // Step 5 - Wait for Stack Creation
        let stackStatus = "CREATE_IN_PROGRESS";

        while (stackStatus === "CREATE_IN_PROGRESS") {

            await new Promise(resolve => setTimeout(resolve, 10000));

            const describeResponse = await cloudFormationClient.send(
                new DescribeStacksCommand({
                    StackName: stackName
                })
            );

            stackStatus = describeResponse.Stacks[0].StackStatus;

            console.log(`Current Stack Status : ${stackStatus}`);
        }

        // Step 6 - Describe Stack
        const finalStack = await cloudFormationClient.send(
            new DescribeStacksCommand({
                StackName: stackName
            })
        );

        const stackDetails = JSON.stringify(
            finalStack.Stacks[0],
            null,
            2
        );

        console.log(stackDetails);

        // Step 7 - Upload Stack Details to S3
        await s3Client.send(
            new PutObjectCommand({
                Bucket: process.env.CROSS_ACCOUNT_BUCKET,
                Key: "stack-details.json",
                Body: stackDetails,
                ContentType: "application/json"
            })
        );

        console.log("Stack Details Uploaded Successfully");

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: "Task 3 completed successfully.",
                stackName
            })
        };

    }
    catch (error) {

        console.error(error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: error.message
            })
        };

    }

};