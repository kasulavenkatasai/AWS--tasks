1. starting the aws emulator using docker
first, i build the aws emulator docker image using the dockerfile. once the image is ready, i start the emulator inside a docker container using this command:
```
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

when i execute this command, docker starts the aws emulator inside a container.

let me explain the important parts of this command:
1. --rm – automatically removes the container when it stops.
2. --memory=2g --memory-swap=2g – limits the container's memory and memory-plus-swap allocation to 2 gb.
3. -p "127.0.0.1:9297:9297" – maps port 9297 inside the container to port 9297 on my windows machine. by using 127.0.0.1, i make it accessible only from my local machine.
4. -v – this is the docker volume mapping. it connects a folder on my windows machine with a folder inside the container.
5. aws-emulator -p 9297 – specifies the emulator image and starts the emulator on port 9297.
2. understanding docker volume mapping
now, why do we need volume mapping?

when the emulator starts, it automatically generates its own access key, secret access key, and ca certificate.

these files are generated inside the container. but i also need to access them from my windows machine because i have to configure my aws cli with them.

that's why i use docker volume mapping.

it connects these two locations:
windows machine (host)

host folder

C:\Users\<your-user>\.aws\emulator

volume mapping (-v)

docker container

container folder

/home/emulator/.aws/emulator


because both locations are connected, the generated files are accessible from windows without manually copying them from the container.
3. understanding credentials and the ca certificate
once the emulator starts, it generates three important things:
- access key: identifies the credentials used by the aws cli.
- secret access key: used to sign aws api requests for authentication.
- ca certificate: helps the aws cli verify and trust the emulator's https connection.
ca means certificate authority.

the emulator generates its own ca certificate, which i configure in the aws cli. it allows the cli to verify and trust the emulator's https connection. without configuring the ca certificate, the cli may reject the connection because the emulator uses its own certificate rather than one issued by a publicly trusted certificate authority.




### **3. I verified the connection**

```
aws sts get-caller-identity
```

The response showed:

```
{
  "Account": "000000000000",
  "Arn": "arn:aws:iam::000000000000:user/emulator"
}
```

This confirmed that AWS CLI was communicating with the emulator.

### **4. Then, I created the Lambda function**

```
aws lambda create-function --function-name hello-local-lambda --runtime python3.12 --handler handler.lambda_handler --role arn:aws:iam::000000000000:role/lambda-basic-execution-role --zip-file fileb://function.zip --timeout 10 --memory-size 128
```

This uploaded my `function.zip` package and registered the Lambda function inside the emulator.

### **invoked the Lambda**

```
aws lambda invoke --function-name hello-local-lambda --cli-binary-format raw-in-base64-out --payload fileb://event.json response.json
```

The emulator executed my Python handler and returned the expected response.


# AWS Emulator – Complete Local POC Implementation Guide

## 1. Main Objective

The main objective of this POC is to understand how AWS Emulator works and how we can run and test supported AWS service APIs locally without deploying resources into the actual AWS cloud.

AWS Emulator provides the local AWS API simulation, while Docker provides the container environment required to run it.

For this POC, I used Docker to run AWS Emulator and AWS CLI to communicate with its local HTTPS endpoint.

I focused on three AWS services:

- **S3:** To test basic API connectivity.
- **IAM:** To create an execution role using a trust policy.
- **Lambda:** To deploy and execute a Python-based Lambda function locally.

The overall goal was to understand the complete workflow of setting up the emulator, connecting AWS CLI, creating resources, and testing their functionality locally.

## 2. Why Do We Need AWS Emulator and Docker?

AWS Emulator allows developers to run and test supported AWS service APIs locally.

Normally, when we execute AWS CLI commands, the requests go to the actual AWS service endpoints.

With AWS Emulator, we redirect those requests to a local endpoint on our computer.

### Why do we need Docker?

AWS Emulator is an application that needs an environment in which to run.

Docker provides an isolated container environment where we can install and run AWS Emulator along with its required runtime dependencies.

Docker also provides networking and port mapping so that applications running on our Windows machine can communicate with the emulator inside the container.

The components have different responsibilities:

| Component | Responsibility |
|---|---|
| Docker Desktop | Runs the Docker engine |
| Docker image | Packages the emulator and its runtime environment |
| Docker container | Runs the AWS Emulator application |
| AWS Emulator | Handles supported AWS API requests locally |
| AWS CLI | Sends commands to the emulator |

Docker is not AWS Emulator itself. It is the container platform used to run AWS Emulator.

### How the communication works

1. Docker starts the AWS Emulator container.
2. The emulator listens on port 9297 inside the container.
3. Docker maps that port to `127.0.0.1:9297` on the Windows machine.
4. AWS CLI sends HTTPS requests to the local endpoint.
5. Docker forwards the requests to AWS Emulator.
6. The emulator processes supported API operations and returns responses to AWS CLI.

This allows us to test supported AWS API interactions locally without sending requests to the actual AWS cloud.

## 3. Understanding the Architecture

```text
Windows 11 Laptop
       |
       |
   Docker Desktop
       |
       |
 AWS Emulator Container
       |
       | HTTPS - Port 9297
       |
   Local Endpoint
       |
       |
     AWS CLI
       |
       |
  Supported AWS APIs
       |
       |-------------------|
       |                   |
      S3                  IAM
                           |
                           |
                     Lambda Role
                           |
                           |
                    Lambda Function
                           |
                           |
                    Python Handler
                           |
                           |
                    JSON Response
```

Docker Desktop provides the environment to run the emulator. AWS Emulator processes the supported API requests, and AWS CLI provides the interface through which we interact with it.

## 4. Software and Prerequisites

I used my personal Windows 11 laptop because Docker installation was restricted on my company laptop.

The tools used were:

| Software | Purpose |
|---|---|
| Windows 11 | Operating system |
| Docker Desktop | Running containers |
| WSL2 | Linux backend for Docker Desktop |
| Python 3.11.9 | Python development |
| AWS CLI 2.42.7 | Sending AWS service API requests |
| PowerShell | Executing commands |
| AWS Emulator | Simulating supported AWS APIs locally |

### Verify Docker installation

Check the Docker version:

```powershell
docker --version
```

**Why?** This checks whether Docker is installed and available through the system PATH.

Check Docker's environment:

```powershell
docker info
```

**Why?** This displays Docker client and server information and helps verify whether the Docker engine is running.

Test Docker by running:

```powershell
docker run hello-world
```

**Why?** Docker downloads the `hello-world` image if needed, creates a container, and executes it. A successful welcome message confirms that Docker can download images and run containers.

## 5. Creating the Project Directory

Create the main project directory:

```powershell
New-Item -ItemType Directory -Force C:\aws-emulator-poc
```

**Why?** This creates a dedicated location to store the AWS Emulator POC files.

Move into the project directory:

```powershell
cd C:\aws-emulator-poc
```

**Why?** `cd` means change directory. It makes this folder the current working directory.

Create a separate folder for the Lambda project:

```powershell
New-Item -ItemType Directory -Force .\lambda-poc
```

**Why?** The Dockerfile and Lambda application files serve different purposes. Keeping them separate makes the project easier to manage.

### Project structure

```text
C:\aws-emulator-poc
│
├── Dockerfile
│
└── lambda-poc
    ├── handler.py
    ├── trust-policy.json
    ├── function.zip
    ├── event.json
    └── response.json
```

## 6. Creating the Dockerfile

I created a file named `Dockerfile` inside:

```text
C:\aws-emulator-poc
```

Open Notepad:

```powershell
notepad Dockerfile
```

Paste the following configuration:

```dockerfile
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal

ADD https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm /tmp/aws-emulator.rpm

RUN rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
    && mkdir -p /home/emulator && chown 1000 /home/emulator

USER 1000

ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0

ENTRYPOINT ["aws-emulator"]
```

Save the file as `Dockerfile`.

### Explanation of the Dockerfile

**1. FROM**

```dockerfile
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal
```

Specifies the base image.

Here, I used Amazon Linux 2023 Minimal, which provides the Linux environment required to install and run the emulator.

**2. ADD**

```dockerfile
ADD https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm /tmp/aws-emulator.rpm
```

Downloads the AWS Emulator RPM package and places it inside the image at `/tmp/aws-emulator.rpm`.

An RPM is a package format used by RPM-based Linux distributions.

**3. RUN**

```dockerfile
RUN rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
    && mkdir -p /home/emulator && chown 1000 /home/emulator
```

Executes commands during image building.

- `rpm -i` installs the emulator.
- `rm` removes the downloaded package after installation.
- `mkdir -p` creates the emulator home directory.
- `chown 1000` changes ownership of that directory to user ID 1000.

The `&&` operator ensures the next command runs only if the previous command succeeds.

**4. USER**

```dockerfile
USER 1000
```

Specifies the user that runs subsequent container processes. The emulator runs as a non-root user.

**5. ENV**

```dockerfile
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0
```

Defines environment variables inside the container.

- `HOME` specifies the emulator user's home directory.
- `EMULATOR_BIND_ADDRESS` specifies the address on which the emulator listens inside the container.

**6. ENTRYPOINT**

```dockerfile
ENTRYPOINT ["aws-emulator"]
```

Defines the main executable Docker runs when starting a container from this image.

In our case, it starts the AWS Emulator application.

**Important:** Dockerfile instructions must be saved inside a file. They should not be directly pasted into PowerShell.

If Windows saves the file as `Dockerfile.txt`, rename it:

```powershell
Rename-Item "C:\aws-emulator-poc\Dockerfile.txt" "Dockerfile"
```

## 7. Building the AWS Emulator Docker Image

Move to the main project directory:

```powershell
cd C:\aws-emulator-poc
```

Build the Docker image:

```powershell
docker build -t aws-emulator .
```

**Why do we run this command?**

A Dockerfile contains instructions, but it is not itself a runnable container.

We need to build a Docker image from those instructions.

Explanation:

- `docker build` starts the image-building process.
- `-t aws-emulator` assigns the image name.
- `.` specifies the current directory as the build context.

During the build, Docker:

1. Downloads the Amazon Linux 2023 Minimal base image.
2. Downloads the AWS Emulator RPM package.
3. Installs the emulator.
4. Creates the emulator home directory.
5. Configures the environment variables.
6. Defines the emulator as the container's entry point.

Verify the image:

```powershell
docker images
```

I confirmed that the following image was available:

```text
aws-emulator:latest
```

The image was approximately 668 MB in content size.

**Important distinction:**

- Dockerfile = instructions for building an image.
- Docker image = packaged environment created from those instructions.
- Docker container = running instance of that image.

We do not need to rebuild the image every time we restart the emulator.

## 8. Creating the Emulator Configuration Directory

Create the local configuration directory:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.aws\emulator"
```

**Why?**

The emulator generates configuration files, credentials, and certificates.

We need a location to store these files so they can be accessed from Windows.

`$env:USERPROFILE` represents the current Windows user's profile directory.

The directory will be mounted into the Docker container in the next step.

## 9. Starting the AWS Emulator Container

Start the emulator:

```powershell
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

**Why do we run this command?**

Building the Docker image only prepares the emulator environment.

To actually run AWS Emulator, we need to create and start a container from that image.

### Explanation of the parameters

- `docker run` – creates and starts the container.
- `--rm` – automatically removes the container when it stops.
- `--memory=2g` – limits the container's memory to 2 GB.
- `--memory-swap=2g` – sets the memory-plus-swap limit to 2 GB.
- `-p "127.0.0.1:9297:9297"` – publishes container port 9297 to port 9297 on the local Windows machine.
- `-v` – mounts the local emulator directory into the container.
- `aws-emulator` – identifies the Docker image.
- `-p 9297` – passes port 9297 as an argument to the emulator executable.

The port mapping follows this format:

```text
HOST_IP:HOST_PORT:CONTAINER_PORT
```

Here:

- Host IP: `127.0.0.1`
- Host port: `9297`
- Container port: `9297`

The volume mount connects:

```text
Windows:
$env:USERPROFILE\.aws\emulator

Container:
/home/emulator/.aws/emulator
```

This allows emulator-generated files to be stored in the Windows directory.

After running the command, I kept this PowerShell window open because it displayed the emulator startup logs.

The emulator displayed:

```text
https://127.0.0.1:9297
```

Health-check endpoint:

```text
https://127.0.0.1:9297/__admin/health
```

## 10. Configuring AWS CLI to Connect to the Emulator

After starting the emulator, I opened a second PowerShell window.

I configured AWS CLI to communicate with the local emulator endpoint instead of the actual AWS service endpoints.

**Run the entire configuration in one PowerShell block:**

```powershell
# Remove existing AWS credential and profile environment variables
Remove-Item Env:AWS_ACCESS_KEY_ID, Env:AWS_SECRET_ACCESS_KEY, Env:AWS_SESSION_TOKEN, Env:AWS_PROFILE -ErrorAction SilentlyContinue

# Configure the local AWS Emulator endpoint
$env:AWS_ENDPOINT_URL = "https://127.0.0.1:9297"

# Configure emulator-generated credentials
$env:AWS_SHARED_CREDENTIALS_FILE = "$env:USERPROFILE\.aws\emulator\9297\emulator_credentials"

# Configure AWS CLI configuration file
$env:AWS_CONFIG_FILE = "$env:USERPROFILE\.aws\emulator\9297\config"

# Configure the emulator CA certificate
$env:AWS_CA_BUNDLE = "$env:USERPROFILE\.aws\emulator\9297\ca.pem"

# Configure AWS region
$env:AWS_REGION = "us-east-1"
$env:AWS_DEFAULT_REGION = "us-east-1"

# Disable EC2 metadata credential lookup and host-prefix injection
$env:AWS_EC2_METADATA_DISABLED = "true"
$env:AWS_DISABLE_HOST_PREFIX_INJECTION = "true"

# Verify connection and identity
aws sts get-caller-identity
```

### Why do we run this configuration?

Each environment variable has a specific purpose.

| Environment variable | Purpose |
|---|---|
| `AWS_ENDPOINT_URL` | Directs AWS CLI requests to the local emulator |
| `AWS_SHARED_CREDENTIALS_FILE` | Uses emulator-generated credentials |
| `AWS_CONFIG_FILE` | Uses the emulator configuration file |
| `AWS_CA_BUNDLE` | Specifies the CA certificate for HTTPS validation |
| `AWS_REGION` | Sets the AWS region |
| `AWS_DEFAULT_REGION` | Sets the default AWS CLI region |
| `AWS_EC2_METADATA_DISABLED` | Prevents EC2 metadata credential lookup |
| `AWS_DISABLE_HOST_PREFIX_INJECTION` | Disables automatic host-prefix injection |

The first command removes existing credential and profile environment variables so that previously configured AWS credentials are not accidentally used.

The endpoint variable is particularly important. It tells AWS CLI to communicate with the emulator at:

```text
https://127.0.0.1:9297
```

The credentials and configuration file paths point to files generated by the emulator.

The CA bundle tells AWS CLI which certificate authority to trust when establishing the HTTPS connection.

The region is set to `us-east-1` for this POC.

**Important:** These environment variables apply only to the current PowerShell session. If I open a new PowerShell window, I need to run the configuration block again.

## 11. Verifying the AWS CLI Connection

The final command in the configuration block is:

```powershell
aws sts get-caller-identity
```

**Why do we run this command?**

`get-caller-identity` is an AWS STS operation.

It returns information about the identity associated with the current credentials, including:

- User ID
- AWS account ID
- ARN

The response was:

```json
{
  "UserId": "AIDAH5I7GEMO7ADXNFAZU",
  "Account": "000000000000",
  "Arn": "arn:aws:iam::000000000000:user/emulator"
}
```

The account ID `000000000000` confirmed that the request was being handled by the emulator.

This is an important safety check before creating resources.

## 12. Testing the S3 API

After verifying the CLI connection, I tested the S3 API:

```powershell
aws s3api list-buckets
```

**Why do we run this command?**

`list-buckets` is an S3 API operation.

It asks the service to return the buckets available to the current identity.

The emulator returned an empty bucket list. This was expected because I had not created any buckets.

The purpose was to verify that AWS CLI could send an S3 API request to the emulator and receive a response.

This provided a basic service API connectivity test before moving to IAM and Lambda.

## 13. Creating the Lambda Project Files

Move into the Lambda project directory:

```powershell
cd C:\aws-emulator-poc\lambda-poc
```

**Why?**

The Lambda application files are separate from the Dockerfile.

Keeping them in a dedicated folder makes it easier to manage the application code, trust policy, deployment ZIP, and test event.

Create the Python handler file:

```powershell
notepad handler.py
```

Add the following code:

```python
def lambda_handler(event, context):
    name = event.get('name', 'Sai')

    return {
        'message': f'Hello, {name}! Your first Lambda is running in AWS Emulator.'
    }
```

Save the file as:

```text
handler.py
```

### Understanding the Python handler

**Function definition**

```python
def lambda_handler(event, context):
```

Defines the Lambda handler function.

- `event` contains the input data passed to the Lambda function.
- `context` contains runtime information about the invocation.

**Reading the input**

```python
name = event.get('name', 'Sai')
```

Reads the `name` value from the event. If the event does not contain a name, the default value `Sai` is used.

**Returning the response**

```python
return {
    'message': f'Hello, {name}! Your first Lambda is running in AWS Emulator.'
}
```

Returns a Python dictionary containing the response message.

## 14. Creating the Lambda ZIP Package

Create the deployment package:

```powershell
Compress-Archive -Path .\handler.py -DestinationPath .\function.zip
```

**Why?**

Lambda deployment through `create-function` uses a deployment package.

For this POC, the deployment package is a ZIP archive containing the Python handler.

- `Compress-Archive` creates a ZIP archive.
- `-Path .\handler.py` identifies the source file.
- `-DestinationPath .\function.zip` specifies the output package.

The folder now contains:

```text
handler.py
function.zip
```

## 15. Creating the IAM Trust Policy

Before creating the Lambda function, we need an IAM execution role.

Lambda needs permission to assume an execution role when it runs.

Create the trust policy file:

```powershell
notepad trust-policy.json
```

Add:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

Save it as:

```text
trust-policy.json
```

### Understanding the trust policy

- `Version` specifies the IAM policy language version.
- `Effect: Allow` specifies that the action is allowed.
- `Principal` identifies the trusted service.
- `lambda.amazonaws.com` identifies the Lambda service.
- `Action: sts:AssumeRole` allows Lambda to assume the IAM role through AWS STS.

**Why is this necessary?**

The role must have a trust relationship that allows Lambda to assume it.

A trust policy controls who can assume a role. It does not automatically grant access to S3, DynamoDB, or other AWS services. Those permissions are configured separately through permission policies.

For this basic handler, I did not need to access other AWS services.

## 16. Creating the IAM Execution Role

Create the IAM role:

```powershell
aws iam create-role --role-name lambda-basic-execution-role --assume-role-policy-document file://trust-policy.json
```

**Why do we run this command?**

The trust policy is only a JSON document on the local machine.

We need to submit it to IAM so that the emulator can create an IAM role using that trust relationship.

Explanation:

- `aws iam create-role` calls the IAM CreateRole API operation.
- `--role-name` specifies the role name.
- `--assume-role-policy-document` supplies the trust policy.
- `file://trust-policy.json` tells AWS CLI to read the policy from the local file.

The emulator returned the role ARN:

```text
arn:aws:iam::000000000000:role/lambda-basic-execution-role
```

### What is an ARN?

ARN stands for Amazon Resource Name.

It uniquely identifies an AWS resource.

The role ARN contains:

- `arn` – identifies the ARN format.
- `aws` – AWS partition.
- `iam` – AWS service.
- `000000000000` – emulator account ID.
- `role/lambda-basic-execution-role` – role resource path and name.

We use this ARN when creating the Lambda function.

## 17. Creating the Lambda Function

Create the Lambda function:

```powershell
aws lambda create-function --function-name hello-local-lambda --runtime python3.12 --handler handler.lambda_handler --role arn:aws:iam::000000000000:role/lambda-basic-execution-role --zip-file fileb://function.zip --timeout 10 --memory-size 128
```

**Why do we run this command?**

This command submits the Lambda deployment package and configuration to the emulator.

It tells the Lambda service which function to create, which runtime and handler to use, which IAM role to associate with it, and how much memory and execution time to allocate.

### Explanation of the parameters

- `--function-name hello-local-lambda` – specifies the Lambda function name.
- `--runtime python3.12` – specifies the Python runtime.
- `--handler handler.lambda_handler` – identifies the Python file and function name.
- `--role` – provides the IAM execution role ARN.
- `--zip-file fileb://function.zip` – uploads the ZIP package as binary data.
- `--timeout 10` – sets the maximum execution time to 10 seconds.
- `--memory-size 128` – configures 128 MB of memory.

The emulator returned the Lambda function details.

The function ARN was:

```text
arn:aws:lambda:us-east-1:000000000000:function:hello-local-lambda
```

The function initially showed a Pending state while it was being prepared.

## 18. Creating the Lambda Test Event

Create the event JSON file:

```powershell
'{"name":"Sai"}' | Set-Content -Path .\event.json -Encoding ascii
```

**Why do we need this file?**

A Lambda function receives input through an event.

We need to provide test data to verify that our handler reads the input and produces the expected response.

The event contents are:

```json
{
  "name": "Sai"
}
```

The `Set-Content` command writes the specified text into the file.

## 19. Invoking the Lambda Function

Invoke the Lambda function:

```powershell
aws lambda invoke --function-name hello-local-lambda --cli-binary-format raw-in-base64-out --payload fileb://event.json response.json
```

**Why do we run this command?**

Creating a Lambda function only deploys the function configuration and code.

It does not prove that the handler can execute correctly.

To test the actual function, we need to invoke it.

Explanation:

- `--function-name` identifies which function should execute.
- `--cli-binary-format raw-in-base64-out` specifies how AWS CLI handles the payload.
- `--payload fileb://event.json` passes the event file.
- `response.json` specifies where AWS CLI saves the function response.

## 20. Fixing the Python BOM Issue

During the first invocation, I encountered a Python file encoding issue.

The error indicated that the handler file contained a Unicode BOM character (`U+FEFF`).

### What is a BOM?

BOM stands for Byte Order Mark.

Some text editors save UTF-8 files with a BOM at the beginning of the file.

In this case, the extra character caused an issue when the Python runtime tried to interpret the handler source.

### How did I fix it?

I rewrote the handler using UTF-8 encoding without a BOM:

```powershell
[System.IO.File]::WriteAllText("$PWD\handler.py", "def lambda_handler(event, context):`n    name = event.get('name', 'Sai')`n    return {'message': f'Hello, {name}! Your first Lambda is running in AWS Emulator.'}`n", [System.Text.UTF8Encoding]::new($false))
```

This rewrites the file using UTF-8 without a BOM.

### Recreating the ZIP package

Because the handler changed, I recreated the ZIP package:

```powershell
Remove-Item .\function.zip -ErrorAction SilentlyContinue; Compress-Archive -Path .\handler.py -DestinationPath .\function.zip
```

**Why?**

The ZIP package contains a copy of the handler file. Changing `handler.py` does not automatically update the existing ZIP.

### Updating the Lambda function code

Upload the corrected package:

```powershell
aws lambda update-function-code --function-name hello-local-lambda --zip-file fileb://function.zip
```

**Why?**

This replaces the deployed function code with the contents of the new ZIP package.

### Invoking the function again

```powershell
aws lambda invoke --function-name hello-local-lambda --cli-binary-format raw-in-base64-out --payload fileb://event.json response.json
```

Check the response:

```powershell
Get-Content .\response.json
```

The successful output was:

```json
{
  "message": "Hello, Sai! Your first Lambda is running in AWS Emulator."
}
```

The invocation returned:

```text
StatusCode: 200
ExecutedVersion: "$LATEST"
```

This confirmed that the function executed successfully.

## 21. Verifying the Created Resources

After successfully invoking the Lambda function, I verified the IAM and Lambda resources.

### Verify the IAM role

```powershell
aws iam get-role --role-name lambda-basic-execution-role
```

Retrieves the details of the IAM role and allows us to inspect its trust relationship.

### List IAM roles

```powershell
aws iam list-roles
```

Lists the IAM roles available in the emulator.

### List Lambda functions

```powershell
aws lambda list-functions
```

Returns the Lambda functions available in the emulator.

### Retrieve the Lambda function

```powershell
aws lambda get-function --function-name hello-local-lambda
```

Retrieves the function details, including its configuration and deployment information.

### Retrieve Lambda configuration

```powershell
aws lambda get-function-configuration --function-name hello-local-lambda
```

Provides the function configuration, including the runtime, handler, role, timeout, and memory settings.

## 22. Troubleshooting and Issues Faced

### Issue 1: Docker was not recognized

Initially, Docker was not installed on the company laptop, and I did not have permission to install it.

I moved the POC to my personal laptop, installed Docker Desktop, and verified the installation.

### Issue 2: Dockerfile instructions were entered into PowerShell

I initially pasted Dockerfile instructions directly into PowerShell.

PowerShell did not recognize `FROM`, `RUN`, `ENV`, and `ENTRYPOINT` because they are Dockerfile instructions.

I corrected this by creating a separate file named `Dockerfile` using Notepad.

### Issue 3: Dockerfile saved with `.txt` extension

Windows Notepad saved the file as `Dockerfile.txt`.

I renamed it to `Dockerfile` and verified the filename before building the image.

### Issue 4: Docker image existed, but Lambda folder was empty

The Docker image and Lambda project files are separate.

The Docker image is built from the Dockerfile in:

```text
C:\aws-emulator-poc
```

The Lambda files are stored separately in:

```text
C:\aws-emulator-poc\lambda-poc
```

Having the Docker image does not automatically create the Python handler or IAM trust policy. I created those files separately.

### Issue 5: Emulator endpoint connection refused

I checked whether the emulator container was running:

```powershell
docker ps
```

I verified that the port mapping appeared similar to:

```text
127.0.0.1:9297->9297/tcp
```

I also checked the local port:

```powershell
Test-NetConnection 127.0.0.1 -Port 9297
```

This helped identify whether the emulator endpoint was accessible.

### Issue 6: AWS CLI credentials not found

When I opened a new PowerShell window, the previously configured environment variables were unavailable.

I resolved this by running the AWS CLI configuration block again in the new session.

### Issue 7: Python BOM error

The first Lambda invocation encountered a Unicode BOM issue.

I rewrote the handler using UTF-8 without BOM, recreated the ZIP package, updated the Lambda code, and invoked the function again.

The second invocation completed successfully.

## 23. Restarting the AWS Emulator

It is important to understand the difference between a Docker image and a Docker container.

- An image is the packaged environment.
- A container is a running instance of that image.

To check running containers:

```powershell
docker ps
```

To check all containers:

```powershell
docker ps -a
```

To stop a running container:

```powershell
docker stop <container-id>
```

Because I used `--rm`, Docker automatically removes the container after it stops.

To start the emulator again, I use:

```powershell
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

### Why don't we rebuild the image?

The image already contains the installed AWS Emulator environment.

Restarting the container does not require rebuilding that image.

We can reuse the existing `aws-emulator:latest` image.

### What about emulator data?

The generated credentials and CA certificate are stored in the mounted local directory.

However, we should not assume that all emulator resource state will persist after restarting. We should verify the resources again and recreate them if necessary.

## 24. Final POC Outcome

I successfully built the AWS Emulator Docker image and started the emulator locally.

I verified its health endpoint, checked local port connectivity, and configured AWS CLI to communicate with the local HTTPS endpoint.

I tested the S3 API using `list-buckets`.

After that, I created a Lambda project containing a Python handler and an IAM trust policy.

I used the trust policy to create an IAM execution role and then associated that role with the Lambda function.

I packaged the Python handler into a ZIP file and deployed it through AWS CLI.

During the first invocation, I encountered a Python BOM encoding issue. I corrected the file encoding, recreated the ZIP package, updated the Lambda code, and invoked it again.

The final response was:

```json
{
  "message": "Hello, Sai! Your first Lambda is running in AWS Emulator."
}
```

The invocation returned a successful status code of `200`.

This confirmed that I was able to create and execute a Lambda function locally through AWS Emulator without deploying it to the actual AWS cloud.

## 25. How I Would Explain the POC to My Mentor

The main thing I wanted to understand was how we can run supported AWS services locally without directly deploying them into AWS.

I started by setting up Docker on my personal laptop and building a Docker image using the AWS Emulator package. Once the image was ready, I started the emulator as a container and exposed port 9297 so that I could access it from my Windows machine.

After starting it, I verified the health endpoint and configured AWS CLI to use the emulator's HTTPS endpoint, credentials, and CA certificate. I first used STS to confirm that the CLI was communicating with the emulator account, and then I tested the S3 API using the list-buckets command.

Once the connectivity was verified, I moved to the Lambda implementation. I created a Python handler that accepts a name as input and returns a greeting message. Before deploying it, I created an IAM trust policy that allows the Lambda service to assume a role. I used that policy to create an IAM execution role and then passed its ARN while creating the Lambda function.

I packaged the Python handler into a ZIP file, created the Lambda function through AWS CLI, and prepared a JSON event to test it. During the first invocation, I faced a BOM encoding issue in the Python file, so I rewrote the file using UTF-8 without BOM, recreated the ZIP package, updated the Lambda function, and invoked it again.

Finally, I received the expected response from the function with a successful status code. So, through this POC, I verified the local emulator setup, AWS CLI connectivity, S3 API response, IAM role creation, Lambda deployment, and actual Lambda execution.

The main outcome is that I now understand the end-to-end process of running and testing supported AWS service APIs locally using AWS Emulator and Docker.
