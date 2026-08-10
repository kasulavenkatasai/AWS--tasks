import { IAMClient, ListRolesCommand } from "@aws-sdk/client-iam";

const iamClient = new IAMClient({});

export const handler = async () => {

    try {

        console.log("Listing IAM Roles...");

        const response = await iamClient.send(
            new ListRolesCommand({})
        );

        const roles = response.Roles.map(role => ({
            RoleName: role.RoleName,
            Arn: role.Arn
        }));

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            },
            body: JSON.stringify(roles)
        };

    } catch (error) {

        console.error(error);

        return {
            statusCode: 500,
            headers: {
                "Access-Control-Allow-Origin": "*"
            },
            body: JSON.stringify({
                error: error.message
            })
        };

    }

};