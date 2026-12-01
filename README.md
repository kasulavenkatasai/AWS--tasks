AWS Emulator is a tool developed by AWS that allows developers to run and test supported AWS service APIs locally, without sending requests to the actual AWS cloud.
In simple terms, it creates a local environment that behaves like AWS for the APIs it supports.

Normally, when we use AWS CLI, our commands communicate with AWS services over the internet.

With AWS Emulator, we redirect those commands to a local endpoint on our computer.
For example:
- Actual AWS: Your AWS CLI communicates with Amazon S3 in AWS.
- AWS Emulator: Your AWS CLI communicates with the locally running emulator, which handles supported S3 API requests.
- 2. Why do we need AWS Emulator?
Imagine you are developing an application that uses:
- Amazon S3 to store files.
- AWS Lambda to execute backend code.
- Amazon DynamoDB to store application data.
- Amazon SQS to manage messages.
Normally, you might need to create AWS resources and deploy your application to test these integrations.

AWS Emulator gives you another option: test supported AWS API interactions locally before deploying your application.

Its main benefits are:
1. Cost control: You don't pay for AWS resources while testing locally.
2. Faster development: You can create and test resources without repeatedly deploying to AWS.
3. Safe experimentation: Your emulator resources are separate from your actual AWS account.
4. Development and CI/CD: You can use it for local integration tests and automated test pipelines.
5. No AWS account required: You can test supported APIs without an AWS account. 
   AWS Emulator+1
3. Why do we need Docker?
AWS Emulator is an application that needs an environment in which to run.

On Windows and macOS, AWS provides a Docker-based installation method.

Docker provides an isolated container environment in which we install and run AWS Emulator.

Think of it this way:
Component	Responsibility
Docker Desktop	Runs the Docker engine
Docker image	Contains the emulator and its runtime environment
Docker container	Runs the AWS Emulator process
AWS Emulator	Handles supported AWS API requests locally
AWS CLI	Sends commands to the emulator

Docker is not AWS Emulator itself. It is the container platform we use to run AWS Emulator on Windows.

## 2. Understanding the Architecture

Before starting the implementation, it is important to understand how the different components communicate.

The architecture of this POC is:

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

**How it works:**

- Docker Desktop provides the environment to run the emulator.
- AWS Emulator runs inside a Docker container.
- The emulator exposes an HTTPS endpoint on port 9297.
- AWS CLI sends requests to that endpoint.
- The emulator processes supported AWS API requests.
- We create an IAM role and Lambda function through the CLI.
- Finally, we invoke the Lambda function and receive its execution response.

The important point is that the AWS CLI is still being used, but the requests are directed to the local emulator instead of the actual AWS cloud.

---

## 3. Software and Prerequisites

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

First, I checked the Docker version:

```powershell
docker --version
```

**Why do we run this?**

This command checks whether Docker is installed and available through the system PATH.

If Docker is installed correctly, it displays the installed version.

Next, I checked Docker's environment:

```powershell
docker info
```

**Why do we run this?**

This command displays information about the Docker client and server.

It helps verify whether the Docker engine is running and whether the CLI can communicate with it.

Then I tested Docker by running:

```powershell
docker run hello-world
```

**Why do we run this?**

This is a basic Docker connectivity test.

Docker downloads the `hello-world` image if it is not already available, creates a container, and executes it.

If the container runs successfully and prints the welcome message, it confirms that Docker can download images and run containers.

---

## 4. Creating the Project Directory

I created a main project directory:

```powershell
New-Item -ItemType Directory -Force C:\aws-emulator-poc
```

**Why do we run this?**

This creates a dedicated location to store all the files related to the AWS Emulator POC.

The `New-Item` command creates a new filesystem item.

`-ItemType Directory` specifies that the item should be a folder.

`-Force` prevents an error if the directory already exists.

Then I moved into the project directory:

```powershell
cd C:\aws-emulator-poc
```

**Why do we run this?**

`cd` means change directory. It makes the project folder the current working directory so that subsequent relative file paths and Docker commands use the correct location.

I created a separate folder for the Lambda project:

```powershell
New-Item -ItemType Directory -Force .\lambda-poc
```

**Why do we keep a separate folder?**

The Dockerfile and Lambda application files serve different purposes.

- The main folder contains the Dockerfile used to build the emulator image.
- The `lambda-poc` folder contains the Python handler, IAM trust policy, ZIP package, and test event.

This keeps the emulator setup separate from the application being tested.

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

---

## 5. Creating the Dockerfile

I created a file named `Dockerfile` inside:

```text
C:\aws-emulator-poc
```

I opened Notepad using:

```powershell
notepad Dockerfile
```

**Why do we use Notepad here?**

A Dockerfile is a text file containing instructions that Docker reads during the image-building process.

Commands such as `FROM`, `RUN`, `ENV`, and `ENTRYPOINT` are Dockerfile instructions. They are not PowerShell commands.

Therefore, we write these instructions into a file and ask Docker to build an image from that file.

I added the following configuration:

```dockerfile
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal

ADD https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm /tmp/aws-emulator.rpm

RUN rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
    && mkdir -p /home/emulator && chown 1000 /home/emulator

USER 1000

ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0

ENTRYPOINT ["aws-emulator"]
```

### Explanation of each Dockerfile instruction

**1. FROM**

```dockerfile
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal
```

`FROM` specifies the base image.

Here, I used Amazon Linux 2023 Minimal, which provides the Linux environment required to install and run the emulator.

Docker uses this image as the starting point for building our custom image.

**2. ADD**

```dockerfile
ADD https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm /tmp/aws-emulator.rpm
```

`ADD` downloads the AWS Emulator RPM package from the specified location and places it inside the image at `/tmp/aws-emulator.rpm`.

An RPM is a package format used by RPM-based Linux distributions.

The `x86_64` package is intended for the AMD64 architecture used by my laptop.

**3. RUN**

```dockerfile
RUN rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
    && mkdir -p /home/emulator && chown 1000 /home/emulator
```

`RUN` executes commands during the Docker image build process.

Here, it performs three operations:

- `rpm -i` installs the AWS Emulator package.
- `rm` removes the downloaded RPM file after installation.
- `mkdir -p` creates the emulator's home directory.
- `chown 1000` changes ownership of that directory to user ID 1000.

The `&&` operator ensures that the next operation runs only if the previous operation succeeds.

**4. USER**

```dockerfile
USER 1000
```

This specifies the user that runs subsequent container processes.

The emulator runs as a non-root user rather than as the root user.

**5. ENV**

```dockerfile
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0
```

`ENV` defines environment variables inside the container.

- `HOME` specifies the emulator user's home directory.
- `EMULATOR_BIND_ADDRESS` specifies the address on which the emulator listens inside the container.

The `0.0.0.0` address allows the service to listen on the container's available network interfaces.

**6. ENTRYPOINT**

```dockerfile
ENTRYPOINT ["aws-emulator"]
```

`ENTRYPOINT` defines the main executable that Docker runs when starting a container from this image.

In our case, it starts the AWS Emulator application.

I saved the file as `Dockerfile`.

**Important:** Windows Notepad may save the file as `Dockerfile.txt`. I checked the extension and renamed it if necessary:

```powershell
Rename-Item "C:\aws-emulator-poc\Dockerfile.txt" "Dockerfile"
```

---

## 6. Building the AWS Emulator Docker Image

After creating the Dockerfile, I moved to the main project directory:

```powershell
cd C:\aws-emulator-poc
```

Then I built the image:

```powershell
docker build -t aws-emulator .
```

### Why do we run this command?

A Dockerfile contains instructions, but it is not itself a runnable container.

We need to build a Docker image from those instructions.

The `docker build` command reads the Dockerfile and executes its instructions to produce the image.

### Understanding the parameters

- `docker build` – starts the image-building process.
- `-t aws-emulator` – assigns the image the name `aws-emulator`.
- `.` – specifies the current directory as the build context.

The build context is the directory Docker can access when processing the Dockerfile.

During the build, Docker:

1. Downloads the Amazon Linux 2023 Minimal base image.
2. Downloads the AWS Emulator RPM package.
3. Installs the emulator.
4. Creates the emulator home directory.
5. Configures the environment variables.
6. Defines the emulator as the container's entry point.

After the build completed, I verified the image:

```powershell
docker images
```

This command lists locally available Docker images.

I confirmed that the following image was available:

```text
aws-emulator:latest
```

The image was approximately 668 MB in content size.

**Important distinction:**

- Dockerfile = instructions for building an image.
- Docker image = packaged environment created from those instructions.
- Docker container = running instance of that image.

We do not need to rebuild the image every time we restart the emulator. We can reuse the existing image.

---

## 7. Creating the Emulator Configuration Directory

Before starting the emulator, I created a local directory:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.aws\emulator"
```

### Why do we need this directory?

The emulator generates configuration files, credentials, and certificates.

We need a location to store these files so they can be accessed from Windows.

`$env:USERPROFILE` represents the current Windows user's profile directory.

For example, it resolves to a path similar to:

```text
C:\Users\<username>
```

The resulting directory is:

```text
C:\Users\<username>\.aws\emulator
```

The directory will be mounted into the Docker container in the next step.

---

## 8. Starting the AWS Emulator Container

I started the emulator using:

```powershell
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

### Why do we run this command?

Building the Docker image only prepares the emulator environment.

To actually run the emulator, we need to create and start a container from that image.

`docker run` creates and starts the container.

### Understanding every parameter

**1. `--rm`**

Automatically removes the container when it stops.

This avoids keeping stopped containers after each run.

**2. `--memory=2g`**

Limits the container's memory to 2 GB.

**3. `--memory-swap=2g`**

Sets the memory-plus-swap limit to 2 GB.

**4. `-p "127.0.0.1:9297:9297"`**

Publishes the container's port 9297 to port 9297 on the Windows host.

The format is:

```text
HOST_IP:HOST_PORT:CONTAINER_PORT
```

Here:

- Host IP: `127.0.0.1`
- Host port: `9297`
- Container port: `9297`

Binding to `127.0.0.1` means the published endpoint is accessible through the local machine rather than being exposed on all host network interfaces.

**5. `-v`**

```powershell
-v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator"
```

This creates a volume mount.

The left side is the Windows directory, and the right side is the directory inside the container.

This allows emulator-generated files to be stored in the Windows directory.

**6. `aws-emulator`**

This identifies the Docker image from which the container is created.

**7. `-p 9297`**

This passes port 9297 as an argument to the emulator executable.

After running the command, I kept this PowerShell window open because it was displaying the emulator's startup logs.

The emulator started and displayed the HTTPS endpoint:

```text
https://127.0.0.1:9297
```

It also displayed the health-check endpoint:

```text
https://127.0.0.1:9297/__admin/health
```

---

## 9. Verifying the Emulator

After starting the emulator, I opened another PowerShell window.

We perform these checks to make sure the container is running correctly and that the local endpoint is accessible.

### Check 1: Verify the certificate

```powershell
Test-Path "$env:USERPROFILE\.aws\emulator\9297\ca.pem"
```

**Why?**

The emulator uses HTTPS, so the client needs to trust the emulator's certificate authority.

This command checks whether the generated CA certificate file exists.

The output was:

```text
True
```

### Check 2: Verify the health endpoint

```powershell
curl.exe --cacert "$env:USERPROFILE\.aws\emulator\9297\ca.pem" https://127.0.0.1:9297/__admin/health
```

**Why?**

This sends an HTTPS request to the emulator's health endpoint.

The `--cacert` option tells curl to use the emulator's CA certificate when validating the HTTPS connection.

The response was:

```text
ok
```

This confirmed that the health endpoint was responding.

### Check 3: Verify port connectivity

```powershell
Test-NetConnection 127.0.0.1 -Port 9297
```

**Why?**

This checks whether a TCP connection can be established to port 9297 on the local machine.

The important result is:

```text
TcpTestSucceeded : True
```

This confirms that the local port is reachable.

---

## 10. Configuring AWS CLI to Connect to the Emulator

Now that the emulator was running, I configured AWS CLI to send requests to its local endpoint.

I used a second PowerShell window for the AWS CLI commands.

First, I removed existing AWS credential and profile environment variables from that session:

```powershell
Remove-Item Env:AWS_ACCESS_KEY_ID, Env:AWS_SECRET_ACCESS_KEY, Env:AWS_SESSION_TOKEN, Env:AWS_PROFILE -ErrorAction SilentlyContinue
```

### Why do we run this?

The AWS CLI can use environment variables or profiles to determine which credentials to use.

I removed these variables to avoid accidentally using previously configured AWS credentials or profiles.

`-ErrorAction SilentlyContinue` prevents unnecessary error messages if those variables are not set.

Then I configured the emulator endpoint:

```powershell
$env:AWS_ENDPOINT_URL = "https://127.0.0.1:9297"
```

**Why?**

This tells AWS CLI where to send its service requests.

Normally, AWS CLI sends requests to AWS service endpoints.

Here, we override the endpoint so requests go to our local emulator.

I configured the emulator credentials file:

```powershell
$env:AWS_SHARED_CREDENTIALS_FILE = "$env:USERPROFILE\.aws\emulator\9297\emulator_credentials"
```

**Why?**

The emulator generated its own credentials file.

This environment variable tells AWS CLI to read credentials from that file instead of the default shared credentials file.

I configured the AWS CLI configuration file:

```powershell
$env:AWS_CONFIG_FILE = "$env:USERPROFILE\.aws\emulator\9297\config"
```

**Why?**

This tells AWS CLI where to find the emulator's configuration settings.

I configured the CA certificate:

```powershell
$env:AWS_CA_BUNDLE = "$env:USERPROFILE\.aws\emulator\9297\ca.pem"
```

**Why?**

The emulator uses HTTPS with its own certificate authority.

This tells AWS CLI which CA certificate to trust when establishing the HTTPS connection.

I selected the AWS region:

```powershell
$env:AWS_REGION = "us-east-1"
$env:AWS_DEFAULT_REGION = "us-east-1"
```

**Why?**

AWS CLI requires a region for many service requests.

I selected `us-east-1` for this POC.

I also configured:

```powershell
$env:AWS_EC2_METADATA_DISABLED = "true"
$env:AWS_DISABLE_HOST_PREFIX_INJECTION = "true"
```

**Why?**

- `AWS_EC2_METADATA_DISABLED` prevents the AWS CLI from attempting to retrieve credentials through EC2 instance metadata.
- `AWS_DISABLE_HOST_PREFIX_INJECTION` disables automatic host-prefix injection in service endpoint handling.

These settings help keep the CLI communication aligned with our local emulator endpoint.

**Important:** These environment variables apply only to the current PowerShell session. If I open another PowerShell window, I need to configure them again.

---

## 11. Verifying the AWS CLI Connection

Before creating any resources, I checked the identity returned by the emulator:

```powershell
aws sts get-caller-identity
```

### Why do we run this command?

`get-caller-identity` is an AWS STS operation.

It returns information about the identity associated with the current credentials, including:

- User ID
- AWS account ID
- ARN

This is an important verification step because we need to confirm that AWS CLI is communicating with the emulator rather than the actual AWS cloud.

The response was:

```json
{
  "UserId": "AIDAH5I7GEMO7ADXNFAZU",
  "Account": "000000000000",
  "Arn": "arn:aws:iam::000000000000:user/emulator"
}
```

The account ID:

```text
000000000000
```

confirmed that the request was being handled by the emulator.

I checked this before creating resources to avoid accidentally sending commands to my real AWS account.

---

## 12. Testing the S3 API

After verifying the CLI connection, I tested the S3 API:

```powershell
aws s3api list-buckets
```

### Why do we run this command?

`list-buckets` is an S3 API operation.

It asks the service to return the buckets available to the current identity.

In our case, the emulator returned an empty bucket list.

This was expected because I had not created any buckets.

The purpose of this step was not to create an S3 resource. It was to verify that the AWS CLI could send an S3 API request to the emulator and receive a valid response.

This provided a basic service API connectivity test before moving to IAM and Lambda.

---

## 13. Creating the Lambda Project Files

After verifying the emulator and S3 API, I moved into the Lambda project directory:

```powershell
cd C:\aws-emulator-poc\lambda-poc
```

### Why do we use this folder?

The Lambda application files are separate from the Dockerfile.

Keeping them in a dedicated folder makes it easier to manage the application code, trust policy, deployment ZIP, and test event.

I created the Python handler file:

```powershell
notepad handler.py
```

I added this code:

```python
def lambda_handler(event, context):
    name = event.get('name', 'Sai')

    return {
        'message': f'Hello, {name}! Your first Lambda is running in AWS Emulator.'
    }
```

I saved it as:

```text
handler.py
```

### Understanding the Python handler

**1. Function definition**

```python
def lambda_handler(event, context):
```

This defines the Lambda handler function.

AWS Lambda calls this function when the Lambda is invoked.

It accepts two parameters:

- `event` – contains the input data passed to the Lambda function.
- `context` – contains runtime information about the invocation.

**2. Reading the input**

```python
name = event.get('name', 'Sai')
```

This reads the `name` value from the event.

If the event contains a name, that value is used.

If the event does not contain a name, the default value `Sai` is used.

**3. Returning the response**

```python
return {
    'message': f'Hello, {name}! Your first Lambda is running in AWS Emulator.'
}
```

This returns a Python dictionary containing the response message.

The Lambda runtime serializes the returned value into the response format.

---

## 14. Creating the Lambda ZIP Package

The Lambda function code needs to be packaged into a ZIP file before we can upload it through the AWS CLI.

I executed:

```powershell
Compress-Archive -Path .\handler.py -DestinationPath .\function.zip
```

### Why do we run this command?

Lambda deployment through `create-function` uses a deployment package.

For this POC, the deployment package is a ZIP archive containing the Python handler.

Explanation:

- `Compress-Archive` creates a ZIP archive.
- `-Path .\handler.py` identifies the source file.
- `-DestinationPath .\function.zip` specifies the output package.

After executing the command, the folder contains:

```text
handler.py
function.zip
```

The ZIP file is what we pass to the Lambda creation command.

---

## 15. Creating the IAM Trust Policy

Before creating the Lambda function, we need an IAM execution role.

Lambda needs permission to assume an execution role when it runs.

To define this trust relationship, I created a JSON file:

```powershell
notepad trust-policy.json
```

I added:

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

I saved it as:

```text
trust-policy.json
```

### Understanding the trust policy

This JSON document defines who is allowed to assume the IAM role.

**1. Version**

```json
"Version": "2012-10-17"
```

Specifies the IAM policy language version.

**2. Effect**

```json
"Effect": "Allow"
```

Specifies that the action is allowed.

**3. Principal**

```json
"Principal": {
  "Service": "lambda.amazonaws.com"
}
```

Identifies the trusted AWS service.

Here, the Lambda service is the principal that is allowed to assume the role.

**4. Action**

```json
"Action": "sts:AssumeRole"
```

This allows the Lambda service to assume the IAM role through AWS Security Token Service.

### Why is this necessary?

Creating a Lambda function requires an execution role ARN.

The role must have a trust relationship that allows Lambda to assume it.

Without the correct trust relationship, Lambda would not be able to assume the role for execution.

**Important distinction:** A trust policy controls who can assume a role. It does not automatically grant access to S3, DynamoDB, or other AWS services. Those permissions are configured separately through permission policies.

For this basic handler, I did not need to access other AWS services.

---

## 16. Creating the IAM Execution Role

After creating the trust policy, I created the IAM role using:

```powershell
aws iam create-role --role-name lambda-basic-execution-role --assume-role-policy-document file://trust-policy.json
```

### Why do we run this command?

The trust policy is only a JSON document on the local machine.

We need to submit it to IAM so that the emulator can create an IAM role using that trust relationship.

This command creates the role in the emulator.

### Understanding the command

**1. `aws iam create-role`**

Calls the IAM CreateRole API operation.

**2. `--role-name lambda-basic-execution-role`**

Specifies the name of the role we want to create.

**3. `--assume-role-policy-document`**

Specifies the trust policy that determines which principal can assume the role.

**4. `file://trust-policy.json`**

Tells AWS CLI to read the policy document from the local file.

The `file://` prefix is important because it identifies the value as a file path rather than inline JSON.

The emulator returned the role details, including:

```text
arn:aws:iam::000000000000:role/lambda-basic-execution-role
```

This is the IAM role ARN.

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

---

## 17. Creating the Lambda Function

After creating the IAM execution role and ZIP package, I created the Lambda function:

```powershell
aws lambda create-function --function-name hello-local-lambda --runtime python3.12 --handler handler.lambda_handler --role arn:aws:iam::000000000000:role/lambda-basic-execution-role --zip-file fileb://function.zip --timeout 10 --memory-size 128
```

### Why do we run this command?

This command submits the Lambda deployment package and configuration to the emulator.

It tells the Lambda service:

- Which function to create.
- Which runtime to use.
- Which handler to execute.
- Which IAM role to associate with the function.
- Which ZIP package contains the code.
- How much memory and execution time to allocate.

### Explanation of each parameter

**1. Function name**

```powershell
--function-name hello-local-lambda
```

Defines the Lambda function's name.

**2. Runtime**

```powershell
--runtime python3.12
```

Specifies the Python runtime expected by the function.

The emulator must support the selected runtime.

**3. Handler**

```powershell
--handler handler.lambda_handler
```

Identifies the handler.

The format is:

```text
filename.function_name
```

Here:

- `handler` refers to `handler.py`.
- `lambda_handler` refers to the function inside that file.

**4. Role**

```powershell
--role arn:aws:iam::000000000000:role/lambda-basic-execution-role
```

Associates the previously created IAM execution role with the Lambda function.

This is why we created the IAM role first.

**5. ZIP package**

```powershell
--zip-file fileb://function.zip
```

Uploads the deployment package.

The `fileb://` prefix tells AWS CLI to read the file as binary data.

**6. Timeout**

```powershell
--timeout 10
```

Sets the maximum execution time to 10 seconds.

**7. Memory**

```powershell
--memory-size 128
```

Configures 128 MB of memory for the Lambda function.

After executing the command, the emulator returned the Lambda function details.

The function ARN was:

```text
arn:aws:lambda:us-east-1:000000000000:function:hello-local-lambda
```

The function initially showed a Pending state while it was being prepared.

---

## 18. Creating the Lambda Test Event

Next, I created a JSON event file:

```powershell
'{"name":"Sai"}' | Set-Content -Path .\event.json -Encoding ascii
```

### Why do we need this file?

A Lambda function receives input through an event.

We need to provide test data to verify that our handler reads the input and produces the expected response.

The command creates a file named `event.json`.

The event contents are:

```json
{
  "name": "Sai"
}
```

The `Set-Content` command writes the specified text into the file.

I used ASCII encoding to avoid introducing a UTF-8 BOM into this simple JSON input file.

---

## 19. Invoking the Lambda Function

After creating the function and test event, I invoked the Lambda function:

```powershell
aws lambda invoke --function-name hello-local-lambda --cli-binary-format raw-in-base64-out --payload fileb://event.json response.json
```

### Why do we run this command?

Creating a Lambda function only deploys the function configuration and code.

It does not prove that the handler can execute correctly.

To test the actual function, we need to invoke it.

This command sends an invocation request to the Lambda API through the emulator.

### Understanding the parameters

**1. Function name**

```powershell
--function-name hello-local-lambda
```

Identifies which Lambda function should execute.

**2. CLI binary format**

```powershell
--cli-binary-format raw-in-base64-out
```

Specifies how AWS CLI handles the payload value.

This is useful when passing raw JSON payloads through the CLI.

**3. Payload**

```powershell
--payload fileb://event.json
```

Reads the input event from the JSON file and passes it to the function.

**4. Response file**

```powershell
response.json
```

Specifies where AWS CLI should save the function's returned response.

The CLI returned invocation metadata, including the status code and executed version.

---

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

### Understanding this command

- `[System.IO.File]::WriteAllText` writes text into a file.
- `$PWD` represents the current working directory.
- `handler.py` identifies the file to update.
- The string contains the Python handler code.
- `` `n `` represents a newline in PowerShell.
- `[System.Text.UTF8Encoding]::new($false)` creates UTF-8 encoding without a BOM.

The command rewrites the file with the required encoding.

### Recreating the ZIP package

Because the Python handler changed, the old ZIP package was no longer up to date.

I removed the old ZIP and created a new one:

```powershell
Remove-Item .\function.zip -ErrorAction SilentlyContinue; Compress-Archive -Path .\handler.py -DestinationPath .\function.zip
```

**Why?**

The ZIP package contains a copy of the handler file.

Changing `handler.py` does not automatically update the existing ZIP.

Therefore, we must package the updated file again.

### Updating the Lambda function code

I uploaded the new package:

```powershell
aws lambda update-function-code --function-name hello-local-lambda --zip-file fileb://function.zip
```

**Why?**

The `update-function-code` operation replaces the deployed function code with the contents of the new ZIP package.

This ensures the Lambda function uses the corrected handler.

### Invoking the function again

```powershell
aws lambda invoke --function-name hello-local-lambda --cli-binary-format raw-in-base64-out --payload fileb://event.json response.json
```

I checked the response:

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

---

## 21. Verifying the Created Resources

After successfully invoking the Lambda function, I verified the IAM and Lambda resources using the AWS CLI.

### Verify the IAM role

```powershell
aws iam get-role --role-name lambda-basic-execution-role
```

**Why?**

This retrieves the details of the IAM role.

It helps verify that the role exists and allows us to inspect its trust relationship.

### List IAM roles

```powershell
aws iam list-roles
```

**Why?**

This lists the IAM roles available in the emulator.

It is useful when we want to inspect the roles created during the POC.

### List Lambda functions

```powershell
aws lambda list-functions
```

**Why?**

This returns the Lambda functions available in the emulator.

We can confirm that `hello-local-lambda` appears in the response.

### Retrieve the Lambda function

```powershell
aws lambda get-function --function-name hello-local-lambda
```

**Why?**

This retrieves the function details, including its configuration and deployment information.

### Retrieve Lambda configuration

```powershell
aws lambda get-function-configuration --function-name hello-local-lambda
```

**Why?**

This provides the function configuration, including the runtime, handler, role, timeout, and memory settings.

These verification commands help confirm that the resources were created correctly.

---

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

Having the Docker image does not automatically create the Python handler or IAM trust policy.

I created those files separately.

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

I resolved this by configuring the emulator endpoint, credentials file, CA certificate, and region again in the new session.

### Issue 7: Python BOM error

The first Lambda invocation encountered a Unicode BOM issue.

I rewrote the handler using UTF-8 without BOM, recreated the ZIP package, updated the Lambda code, and invoked the function again.

The second invocation completed successfully.

---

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

