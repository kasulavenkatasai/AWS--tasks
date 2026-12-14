

## 1. Start the AWS Emulator using Docker

I use this command to run the AWS Emulator inside a Docker container on
my local machine. I configure the memory limit to 2 GB and map the
required ports so I can access the emulator and its additional services.
I also set the listener port range from 9298 to 9317, which is used by
services such as API Gateway. The volume mapping connects my local
`.aws/emulator` folder with the container folder, so the generated
credentials, configuration files, and CA certificate are accessible from
my Windows machine. The `--rm` option automatically removes the
container when it stops.

``` powershell
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -p "127.0.0.1:9298-9317:9298-9317" -e "EMULATOR_LISTENER_PORT_RANGE=9298-9317" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

### Check the running container

I use the `docker ps` command to check whether the AWS Emulator
container is running. It displays the container ID, image name, status,
and mapped ports.

``` powershell
docker ps
```

Output:

``` text
CONTAINER ID   IMAGE          COMMAND                  CREATED         STATUS         PORTS                                NAMES
85917211c973   aws-emulator   "aws-emulator -p 9297"   3 minutes ago   Up 3 minutes   127.0.0.1:9297-9317->9297-9317/tcp   compassionate_herschel
```

The container status was `Up`, which confirmed that the emulator was
running.

## 2. Configure the AWS CLI

I configured the AWS CLI to connect to my local AWS Emulator instead of
the actual AWS cloud. I set the emulator endpoint, credentials file,
configuration file, and CA certificate path. I also configured the AWS
region as `us-east-1` and disabled EC2 metadata lookup and host prefix
injection.

I ran the following commands in PowerShell:

``` powershell
Remove-Item Env:AWS_ACCESS_KEY_ID, Env:AWS_SECRET_ACCESS_KEY, Env:AWS_SESSION_TOKEN, Env:AWS_PROFILE -ErrorAction SilentlyContinue

$env:AWS_ENDPOINT_URL = "https://127.0.0.1:9297"
$env:AWS_SHARED_CREDENTIALS_FILE = "$env:USERPROFILE\.aws\emulator\9297\emulator_credentials"
$env:AWS_CONFIG_FILE = "$env:USERPROFILE\.aws\emulator\9297\config"
$env:AWS_CA_BUNDLE = "$env:USERPROFILE\.aws\emulator\9297\ca.pem"
$env:AWS_REGION = "us-east-1"
$env:AWS_DEFAULT_REGION = "us-east-1"
$env:AWS_EC2_METADATA_DISABLED = "true"
$env:AWS_DISABLE_HOST_PREFIX_INJECTION = "true"
```

### Check the generated emulator files

I checked the emulator directory to locate the generated credentials
file, configuration file, and CA certificate.

``` powershell
Get-ChildItem "$env:USERPROFILE\.aws\emulator\9297"
```

Output:

``` text
Mode                 LastWriteTime         Length Name
----                 -------------         ------ ----
-a----        12/10/2026   2:56 PM            570 ca.pem
-a----        12/10/2026   2:56 PM            152 config
-a----        12/10/2026   2:56 PM            116 emulator_credentials
-a----        12/10/2026   2:56 PM            552 truststore.p12
```

The emulator generated the credentials, configuration, CA certificate,
and truststore files.

### Verify AWS CLI authentication

I ran the `aws sts get-caller-identity` command to verify that the AWS
CLI was connected to the emulator.

``` powershell
aws sts get-caller-identity
```

Output:

``` json
{
    "UserId": "AIDAH5I7GEMO7ADXNFAZU",
    "Account": "000000000000",
    "Arn": "arn:aws:iam::000000000000:user/emulator"
}
```

The account ID `000000000000` and the emulator user ARN confirmed that
the AWS CLI was communicating with the local emulator.

## 3. Create the Employee Management project directory

I created a separate directory for the Employee Management project and
moved into it.

``` powershell
New-Item -ItemType Directory -Force -Path "C:\aws-emulator-poc\employee-management-poc"
Set-Location "C:\aws-emulator-poc\employee-management-poc"
```

I used this directory to keep the CloudFormation template and frontend
application files together.

## 4. Create and validate the CloudFormation template

I created an empty file named `template.yaml`.

``` powershell
New-Item -ItemType File -Name "template.yaml"
```

I then added the CloudFormation template to define the backend
infrastructure for the Employee Management application. It includes:

-   A DynamoDB table to store employee details.
-   An IAM role to provide the required permissions.
-   A Lambda function to handle employee operations.
-   An API Gateway HTTP API with `POST /employees` and `GET /employees`
    routes.

All these backend resources are defined in the CloudFormation template.

### Validate the template

I used the `aws cloudformation validate-template` command to check the
template before deployment.

``` powershell
aws cloudformation validate-template --template-body file://template.yaml
```

Output:

``` json
{
    "Parameters": [
        {
            "ParameterKey": "DynamoDBEndpointUrl",
            "DefaultValue": "https://127.0.0.1:9297",
            "NoEcho": false,
            "Description": "Local AWS Emulator endpoint for Lambda SDK calls."
        },
        {
            "ParameterKey": "DynamoDBCaBundlePath",
            "DefaultValue": "/home/emulator/.aws/emulator/9297/ca.pem",
            "NoEcho": false,
            "Description": "CA certificate path inside the emulator container."
        }
    ],
    "Description": "Employee Management Application using API Gateway, Lambda, IAM and DynamoDB.\n",
    "Capabilities": [
        "CAPABILITY_IAM"
    ],
    "CapabilitiesReason": "The following resource(s) require capabilities: [AWS::IAM::Role]"
}
```

The validation command returned the template parameters and the
`CAPABILITY_IAM` requirement. This confirmed that the emulator accepted
the template for deployment.

## 5. Deploy the CloudFormation stack

I used the `create-stack` command to deploy the Employee Management
infrastructure through CloudFormation. I provided the stack name,
template file, and IAM capability so CloudFormation could create the
required resources.

``` powershell
aws cloudformation create-stack --stack-name EmployeeManagementStack --template-body file://template.yaml --capabilities CAPABILITY_IAM
```

Output:

``` json
{
    "StackId": "arn:aws:cloudformation:us-east-1:000000000000:stack/EmployeeManagementStack/ab782f20-05a6-1e1a-8872-6fc52b583265",
    "OperationId": "d2015e3e-1f92-8d3e-e3f1-49192c64a4ff"
}
```

I checked the stack status and received `CREATE_COMPLETE`, confirming
that the stack deployment had completed successfully.

### Retrieve CloudFormation outputs

I used the `describe-stacks` command to retrieve the outputs of my
deployed stack.

``` powershell
aws cloudformation describe-stacks --stack-name EmployeeManagementStack --query "Stacks[0].Outputs" --output table
```

Output:

``` text
-------------------------------------------------------------------------------------------------------------------------
|                                                    DescribeStacks                                                     |
+--------------------------------+---------------------+----------------------------------------------------------------+
|           Description          |      OutputKey      |                          OutputValue                           |
+--------------------------------+---------------------+----------------------------------------------------------------+
|  DynamoDB employee table name  |  EmployeesTableName |  Employees                                                     |
|  Employee Lambda function name |  LambdaFunctionName |  employee-handler                                              |
|  API Gateway HTTP API ID       |  ApiId              |  mp67t4dbd4                                                    |
|  API Gateway endpoint          |  ApiEndpoint        |  https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4            |
|  Employee API route            |  EmployeesApiUrl    |  https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees  |
+--------------------------------+---------------------+----------------------------------------------------------------+
```

The deployed resource details were:

  ----------------------------------------------------------------------------------------------------
  Resource                            Value
  ----------------------------------- ----------------------------------------------------------------
  DynamoDB table                      `Employees`

  Lambda function                     `employee-handler`

  API Gateway ID                      `mp67t4dbd4`

  API endpoint                        `https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4`

  Employee API URL                    `https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees`
  ----------------------------------------------------------------------------------------------------

## 6. Verify the Lambda functon

I used the `get-function` command to check the Lambda function created by CloudFormation and review its configuration.

```powershell
aws lambda get-function --function-name employee-handler
```

The command returned the following important configuration details:

```json
{
    "FunctionName": "employee-handler",
    "FunctionArn": "arn:aws:lambda:us-east-1:000000000000:function:employee-handler",
    "Runtime": "python3.12",
    "Role": "arn:aws:iam::000000000000:role/EmployeeManagementStack-EmployeeLambdaRole-18ABD3492465",
    "Handler": "index.lambda_handler",
    "Timeout": 15,
    "MemorySize": 128,
    "Environment": {
        "Variables": {
            "DYNAMODB_ENDPOINT_URL": "https://127.0.0.1:9297",
            "DYNAMODB_CA_BUNDLE": "/home/emulator/.aws/emulator/9297/ca.pem",
            "TABLE_NAME": "Employees"
        }
    },
    "State": "Active",
    "LastUpdateStatus": "Successful",
    "PackageType": "Zip",
    "Architectures": [
        "x86_64"
    ]
}
```

The output confirmed that the Lambda function was active, its last update was successful, and it was configured to use the local emulator endpoint and the `Employees` table.


## 8. Frontend setup

I created a separate `frontend` directory and prepared three files for
the application.

``` powershell
New-Item -ItemType Directory -Force -Name frontend
Set-Location .\frontend
New-Item -ItemType File -Name index.html, style.css, script.js
```

The frontend files are used for the following:

-   `index.html` -- Defines the application structure and employee form.
-   `style.css` -- Handles the design and layout.
-   `script.js` -- Handles frontend functionality and communicates with
    API Gateway using JavaScript Fetch API.

### JavaScript and API Gateway connection

HTML creates the structure, CSS handles the design, and JavaScript makes
the application functional.

I used JavaScript to connect the Employee Management frontend with the
AWS backend. When a user submits the employee form, JavaScript captures
the entered details and sends them to API Gateway through a `POST`
request. API Gateway invokes the Lambda function, which stores the
information in DynamoDB. I also used `GET` requests to retrieve employee
records and display them in the frontend table.

The API endpoint configured in `script.js` is:

``` javascript
const API_URL = "https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees";
```

## 9. Install the emulator CA certificate for the browser

I used this command to install the AWS Emulator's CA certificate into
the Windows Trusted Root Certificate store.

``` powershell
certutil -user -addstore -f Root "$env:USERPROFILE\.aws\emulator\9297\ca.pem"
```

Since the emulator uses HTTPS with a self-generated certificate, Windows
browsers may not trust it by default. Installing this certificate allows
the browser to trust the emulator's certificate when the frontend
communicates with API Gateway.

Only install a certificate generated by the local emulator that I
control.

## 10. Start the frontend server

I used Python's built-in HTTP server to host the frontend application
locally on port `8000`.

``` powershell
python -m http.server 8000
```

I can access the frontend application in a browser at:

``` text
http://localhost:8000
```

aws dynamodb scan --table-name Employees   - to check weather the data is saved in dynamodb or not


I keep the PowerShell window running while using the application.

## 11. Application request flow

The application follows this request flow:

1.  The user enters employee details in the frontend form.
2.  JavaScript sends the employee information to API Gateway through a
    `POST` request.
3.  API Gateway invokes the Lambda function.
4.  Lambda processes the request and stores the employee record in
    DynamoDB.
5.  For displaying records, JavaScript sends a `GET` request to API
    Gateway.
6.  Lambda retrieves the employee records from DynamoDB and returns them
    to the frontend.

The frontend communicates with the backend through API Gateway. It does
not access DynamoDB directly.









## **1. First, I separated the Lambda code**

I created a separate Python file called `index.py` and moved my Lambda code into it.

```
cd C:\aws-emulator-poc\employee-management-poc
notepad .\lambda\index.py
```

Then I created a ZIP file:

```
Compress-Archive -Path ".\lambda\index.py" -DestinationPath ".\lambda\index.zip" -Force
```

I checked whether the ZIP was created:

```
Get-ChildItem ".\lambda"
```

## **2. Then, I created an S3 bucket**

```
aws s3api create-bucket --bucket employee-management-lambda-code-sai
```

After creating the bucket, I uploaded my ZIP file:

```
aws s3 cp ".\lambda\index.zip" "s3://employee-management-lambda-code-sai/lambda-code/index.zip"
```

I verified whether the file was uploaded:

```
aws s3 ls "s3://employee-management-lambda-code-sai/lambda-code/"
```

## **3. Then, I modified the CloudFormation template**

I opened my `template.yaml`:

```
notepad .\template.yaml
```

I added two parameters:

```
LambdaCodeS3Bucket:
  Type: String
  Default: employee-management-lambda-code-sai

LambdaCodeS3Key:
  Type: String
  Default: lambda-code/index.zip
```

Earlier, I was using `ZipFile` and keeping the Python code directly inside the template.

I removed that and replaced it with:

```
Code:
  S3Bucket: !Ref LambdaCodeS3Bucket
  S3Key: !Ref LambdaCodeS3Key
```

## **4. I validated the CloudFormation template**

```
aws cloudformation validate-template --template-body file://template.yaml
```

The validation was successful.

## **5. Then, I deployed the infrastructure**

Initially, I tried updating the existing stack, but it was not found.

```
aws cloudformation update-stack --stack-name EmployeeManagementStack --template-body file://template.yaml --capabilities CAPABILITY_IAM
```

So I created the stack again:

```
aws cloudformation create-stack --stack-name EmployeeManagementStack --template-body file://template.yaml --capabilities CAPABILITY_IAM
```

The stack was created successfully.

## **6. I verified the deployment**

I checked the stack status:

```
aws cloudformation describe-stacks --stack-name EmployeeManagementStack
```

I checked all the resources:

```
aws cloudformation describe-stack-resources --stack-name EmployeeManagementStack
```

Then I checked my Lambda function:

```
aws lambda get-function --function-name employee-handler
```

There I verified that the Lambda code was coming from S3. It showed `RepositoryType: S3` and the function status was Active.

## **7. Finally, I tested the application**

I tested POST and GET operations using Lambda Invoke commands.

I also checked whether the employee records were saved in DynamoDB:

```
aws dynamodb scan --table-name Employees
```

Then I started my frontend:

```
cd C:\aws-emulator-poc\employee-management-poc\frontend
python -m http.server 8000
```

