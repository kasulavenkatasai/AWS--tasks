import {
    CloudFormationClient,
    ListStacksCommand,
    DescribeStacksCommand
} from "@aws-sdk/client-cloudformation";

import {
    DynamoDBClient,
    PutItemCommand
} from "@aws-sdk/client-dynamodb";

const cfn = new CloudFormationClient({});
const dynamodb = new DynamoDBClient({});

const TABLE_NAME = process.env.TABLE_NAME;

export const handler = async (event) => {

    try {

        console.log("Received Event:");
        console.log(JSON.stringify(event, null, 2));

        // ==========================
        // DynamoDB Stream Trigger
        // ==========================
        if (event.Records) {

            console.log("DynamoDB Stream Triggered");

            for (const record of event.Records) {

                console.log("Event Name:", record.eventName);

                if (record.eventName === "MODIFY") {

                    const stackName =
                        record.dynamodb.NewImage.StackName.S;

                    console.log("Modified Stack:", stackName);

                    const response = await cfn.send(
                        new DescribeStacksCommand({
                            StackName: stackName
                        })
                    );

                    console.log(
                        "Latest Stack Details:"
                    );

                    console.log(
                        JSON.stringify(
                            response.Stacks,
                            null,
                            2
                        )
                    );
                }
            }

            return {
                statusCode: 200,
                body: "Stream Processed"
            };
        }

        // ==========================
        // Manual Invocation
        // ==========================
        console.log("Listing CloudFormation Stacks...");

        const stacks = await cfn.send(
            new ListStacksCommand({})
        );

        for (const stack of stacks.StackSummaries) {

            await dynamodb.send(
                new PutItemCommand({

                    TableName: TABLE_NAME,

                    Item: {

                        StackId: {
                            S: stack.StackId
                        },

                        StackName: {
                            S: stack.StackName
                        },

                        StackStatus: {
                            S: stack.StackStatus
                        }

                    }

                })
            );

            console.log(
                `Stored ${stack.StackName}`
            );
        }

        return {
            statusCode: 200,
            body: "Stacks stored successfully."
        };

    }
    catch (err) {

        console.error(err);

        return {
            statusCode: 500,
            body: err.message
        };

    }

};