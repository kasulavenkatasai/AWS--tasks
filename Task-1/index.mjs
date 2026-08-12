import {
    IAMClient,
    ListRolesCommand,
    ListAttachedRolePoliciesCommand,
    ListRolePoliciesCommand,
    GetRolePolicyCommand
} from "@aws-sdk/client-iam";

import {
    DynamoDBClient,
    PutItemCommand
} from "@aws-sdk/client-dynamodb";

const iamClient = new IAMClient({
    region: process.env.AWS_REGION
});

const dynamodbClient = new DynamoDBClient({
    region: process.env.AWS_REGION
});

const TABLE_NAME = process.env.TABLE_NAME;

export const handler = async () => {

    try {

        console.log("Task 1 Lambda started");
        console.log("DynamoDB Table:", TABLE_NAME);

        // -----------------------------------------
        // Step 1: List all IAM roles
        // -----------------------------------------

        const roles = [];
        let marker;

        do {

            const response = await iamClient.send(
                new ListRolesCommand({
                    Marker: marker
                })
            );

            if (response.Roles) {
                roles.push(...response.Roles);
            }

            marker = response.IsTruncated
                ? response.Marker
                : undefined;

        } while (marker);

        console.log(`Total IAM roles found: ${roles.length}`);


        // -----------------------------------------
        // Step 2: Process every role
        // -----------------------------------------

        for (const role of roles) {

            const roleName = role.RoleName;
            const roleArn = role.Arn;

            console.log(`Processing role: ${roleName}`);


            // -----------------------------------------
            // Step 3: Get attached managed policies
            // -----------------------------------------

            const attachedPolicies = [];

            let attachedMarker;

            do {

                const response =
                    await iamClient.send(
                        new ListAttachedRolePoliciesCommand({
                            RoleName: roleName,
                            Marker: attachedMarker
                        })
                    );

                for (const policy of response.AttachedPolicies || []) {

                    attachedPolicies.push({
                        PolicyName: policy.PolicyName,
                        PolicyArn: policy.PolicyArn
                    });

                }

                attachedMarker = response.IsTruncated
                    ? response.Marker
                    : undefined;

            } while (attachedMarker);


            // -----------------------------------------
            // Step 4: Get inline policies
            // -----------------------------------------

            const inlinePolicies = [];

            let policyMarker;

            do {

                const response =
                    await iamClient.send(
                        new ListRolePoliciesCommand({
                            RoleName: roleName,
                            Marker: policyMarker
                        })
                    );

                for (const policyName of response.PolicyNames || []) {

                    try {

                        const policyResponse =
                            await iamClient.send(
                                new GetRolePolicyCommand({
                                    RoleName: roleName,
                                    PolicyName: policyName
                                })
                            );

                        inlinePolicies.push({
                            PolicyName: policyName,
                            PolicyDocument: policyResponse.PolicyDocument
                        });

                    } catch (error) {

                        console.error(
                            `Unable to get inline policy ${policyName} for ${roleName}`,
                            error
                        );

                    }
                }

                policyMarker = response.IsTruncated
                    ? response.Marker
                    : undefined;

            } while (policyMarker);


            // -----------------------------------------
            // Step 5: Create RolePolicy object
            // -----------------------------------------

            const rolePolicy = JSON.stringify({
                AttachedPolicies: attachedPolicies,
                InlinePolicies: inlinePolicies
            });


            // -----------------------------------------
            // Step 6: Store role information
            // -----------------------------------------

            await dynamodbClient.send(
                new PutItemCommand({

                    TableName: TABLE_NAME,

                    Item: {

                        RoleArn: {
                            S: roleArn
                        },

                        RoleName: {
                            S: roleName
                        },

                        RolePolicy: {
                            S: rolePolicy
                        }

                    }

                })
            );

            console.log(
                `Successfully stored role: ${roleName}`
            );

        }


        // -----------------------------------------
        // Step 7: Return success
        // -----------------------------------------

        console.log(
            "All IAM roles successfully stored in DynamoDB"
        );

        return {

            statusCode: 200,

            body: JSON.stringify({
                message: "All IAM roles stored successfully",
                roleCount: roles.length
            })

        };

    } catch (error) {

        console.error(
            "Task 1 Lambda execution failed:",
            error
        );

        return {

            statusCode: 500,

            body: JSON.stringify({
                error: error.message
            })

        };

    }

};