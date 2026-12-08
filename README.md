

## 2. Configure AWS Emulator Endpoint

Before executing AWS CLI commands, configure the AWS Emulator endpoint in PowerShell.

```powershell
$env:AWS_ENDPOINT_URL = "https://127.0.0.1:9297"
```

This environment variable tells the AWS CLI to send AWS service requests to the local AWS Emulator running at `127.0.0.1:9297`.

Because this variable is configured in the current PowerShell session, AWS CLI commands such as CloudFormation and STS use the emulator endpoint without requiring `--endpoint-url` in every command.

**Important:** This configuration is session-specific. If a new PowerShell window is opened, configure the variable again.

---

## 3. Start AWS Emulator Using Docker

Navigate to the AWS Emulator project directory.

```powershell
cd C:\aws-emulator-poc
```

Build the Docker image:

```powershell
docker build -t aws-emulator .
```

This command builds the Docker image using the Dockerfile in the current directory and names the image `aws-emulator`.

Start the emulator:

```powershell
docker run --rm --memory=2g --memory-swap=2g -p "127.0.0.1:9297:9297" -p "127.0.0.1:9298-9317:9298-9317" -e "EMULATOR_LISTENER_PORT_RANGE=9298-9317" -v "$env:USERPROFILE\.aws\emulator:/home/emulator/.aws/emulator" aws-emulator -p 9297
```

Explanation:

- `--rm`: Removes the container after it stops.
- `--memory=2g`: Limits container memory to 2 GB.
- `--memory-swap=2g`: Sets the memory-plus-swap limit to 2 GB.
- `-p "127.0.0.1:9297:9297"`: Exposes the emulator service port.
- `-p "127.0.0.1:9298-9317:9298-9317"`: Exposes the port range used by emulator services such as API Gateway.
- `EMULATOR_LISTENER_PORT_RANGE=9298-9317`: Configures the emulator listener port range.
- `-v`: Mounts the local emulator credentials and certificate directory into the container.
- `-p 9297`: Starts the emulator on port 9297.

The emulator runs in this PowerShell window. Keep it running while performing the remaining steps.

---

## 4. Configure AWS CLI Environment

Open a second PowerShell window and configure the AWS CLI environment.

```powershell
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

These variables configure the AWS CLI to use the emulator's credentials, configuration, CA certificate, and region.

### Verify Emulator Health

```powershell
curl.exe --cacert "$env:USERPROFILE\.aws\emulator\9297\ca.pem" https://127.0.0.1:9297/__admin/health
```

Expected output:

```text
ok
```

### Verify AWS Identity

```powershell
aws sts get-caller-identity
```

The emulator returned the account ID:

```text
000000000000
```

This confirms that the AWS CLI is communicating with the local emulator.

---

## 5. Create the Project Directory

Navigate to the project location and create the project directory.

```powershell
cd C:\aws-emulator-poc
mkdir employee-management-poc
cd employee-management-poc
```

Create the CloudFormation template:

```powershell
New-Item -ItemType File -Name template.yaml
```

Open it using Notepad:

```powershell
notepad template.yaml
```

Add the CloudFormation template defining the application's infrastructure.

### CloudFormation Resources

The template provisions the following resources:

1. **DynamoDB Table:** Creates an `Employees` table with `employeeId` as the partition key.
2. **IAM Role:** Creates an execution role for the Lambda function with the required DynamoDB and CloudWatch Logs permissions.
3. **Lambda Function:** Creates the `employee-handler` function using Python 3.12.
4. **API Gateway HTTP API:** Creates the Employee Management API.
5. **API Integration:** Connects API Gateway to Lambda using AWS_PROXY integration with payload format version 2.0.
6. **POST Route:** Handles employee submissions.
7. **GET Route:** Retrieves employee records.
8. **Lambda Permission:** Allows API Gateway to invoke the Lambda function.
9. **Default Stage:** Creates the `$default` API Gateway stage.

The Lambda function handles both GET and POST requests.

- POST: Validates employee details and stores the record in DynamoDB using `PutItem`.
- GET: Retrieves employee records from DynamoDB using `Scan`.

The template also includes the Lambda environment configuration for the DynamoDB endpoint and CA certificate.

---

## 6. Validate the CloudFormation Template

Run the following command from the project directory:

```powershell
aws cloudformation validate-template --template-body file://template.yaml
```

This validates the CloudFormation template syntax and checks whether the template can be processed.

The validation completed successfully and returned the template parameters and required IAM capability information.

---

## 7. Deploy Infrastructure Using CloudFormation

Deploy the complete infrastructure using the following command:

```powershell
aws cloudformation create-stack --stack-name EmployeeManagementStack --template-body file://template.yaml --capabilities CAPABILITY_IAM
```

**Why `CAPABILITY_IAM`?**

The CloudFormation template creates an IAM role for Lambda. The capability flag acknowledges that the stack includes IAM resources.

The `AWS_ENDPOINT_URL` environment variable configured earlier directs this command to the local emulator.

The stack creation request returned a Stack ID associated with the emulator account:

```text
arn:aws:cloudformation:us-east-1:000000000000:stack/EmployeeManagementStack/a7f702ff-5edb-d2ef-adaf-e89cf4ceecf0
```

### Verify Stack Status

```powershell
aws cloudformation describe-stacks --stack-name EmployeeManagementStack
```

The stack reached:

```text
CREATE_COMPLETE
```

The CloudFormation outputs included:

- DynamoDB table name: `Employees`
- Lambda function name: `employee-handler`
- API ID: `mp67t4dbd4`
- API endpoint: `https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4`
- Employees API URL: `https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees`

These outputs are used to test the backend and configure the frontend.

---

## 8. Test API Gateway and Lambda

Before connecting the frontend, test the backend directly.

### Check API Gateway Port

```powershell
Test-NetConnection 127.0.0.1 -Port 9298
```

The port check returned:

```text
TcpTestSucceeded : True
```

### Test GET Request

```powershell
curl.exe --cacert "$env:USERPROFILE\.aws\emulator\9297\ca.pem" "https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees"
```

Initially, the API returned:

```json
{
  "count": 0,
  "items": []
}
```

This confirmed that the GET endpoint was responding and no employee records were present yet.

### Prepare Employee JSON

Create a JSON file containing employee details:

```powershell
$body = '{"name":"Sai","age":22,"department":"Cloud Engineering"}'; [System.IO.File]::WriteAllText("$PWD\employee.json", $body, [System.Text.UTF8Encoding]::new($false))
```

Verify the JSON file:

```powershell
Get-Content .\employee.json
```

Output:

```json
{"name":"Sai","age":22,"department":"Cloud Engineering"}
```

### Test POST Request

```powershell
curl.exe --cacert "$env:USERPROFILE\.aws\emulator\9297\ca.pem" -X POST "https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees" -H "Content-Type: application/json" --data-binary "@employee.json"
```

The API returned:

```json
{
  "message": "Employee saved successfully.",
  "employee": {
    "employeeId": "7fc49c64-e7e0-4cd9-9db8-91248eb091e9",
    "name": "Sai",
    "age": 22,
    "department": "Cloud Engineering"
  }
}
```

### Verify GET Request Again

```powershell
curl.exe --cacert "$env:USERPROFILE\.aws\emulator\9297\ca.pem" "https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4/employees"
```

The API returned the saved employee record:

```json
{
  "count": 1,
  "items": [
    {
      "age": 22,
      "name": "Sai",
      "department": "Cloud Engineering",
      "employeeId": "7fc49c64-e7e0-4cd9-9db8-91248eb091e9"
    }
  ]
}
```

This verified the backend flow:

POST request → API Gateway → Lambda → DynamoDB

GET request → API Gateway → Lambda → DynamoDB → JSON response

---

## 9. Create the Frontend

Navigate to the project directory:

```powershell
cd C:\aws-emulator-poc\employee-management-poc
```

Create the frontend directory:

```powershell
mkdir frontend
cd frontend
```

Create the frontend files:

```powershell
New-Item -ItemType File -Force index.html, style.css, script.js
```

Open the HTML file:

```powershell
notepad index.html
```

Open the CSS file:

```powershell
notepad style.css
```

Open the JavaScript file:

```powershell
notepad script.js
```

### Frontend Functionality

**index.html**
- Contains the employee form.
- Provides Name, Age, and Department input fields.
- Contains the Submit button.
- Displays the employee records in a table.

**style.css**
- Defines the page layout and styling.
- Styles the form, button, and employee table.
- Includes responsive styling for smaller screens.

**script.js**
- Defines the API Gateway base URL.
- Sends POST requests when the form is submitted.
- Sends GET requests to retrieve existing employees.
- Displays the retrieved records in the HTML table.
- Reloads the employee list after a successful submission.

The API base URL configured in JavaScript is:

```javascript
const API_URL = "https://127.0.0.1:9298/_aws/execute-api/mp67t4dbd4";
```

The frontend uses JavaScript Fetch API to communicate with API Gateway.

---

## 10. Run the Frontend Using Python HTTP Server

Navigate to the frontend directory:

```powershell
cd C:\aws-emulator-poc\employee-management-poc\frontend
```

Start the local Python HTTP server:

```powershell
python -m http.server 8000
```

The server displays:

```text
Serving HTTP on :: port 8000 (http://[::]:8000/) ...
```

Open the application in a browser:

```text
http://localhost:8000
```

The Python HTTP server serves the frontend files locally. It does not provision AWS infrastructure or host the application on AWS.

---

## 11. Browser Certificate Configuration

The emulator uses a local CA certificate. PowerShell API requests worked when the certificate was explicitly supplied using `--cacert`.

To add the emulator CA certificate to the current Windows user's trusted Root certificate store, run:

```powershell
certutil -user -addstore -f Root "$env:USERPROFILE\.aws\emulator\9297\ca.pem"
```

The command returned:

```text
Root "Trusted Root Certification Authorities"
Signature matches Public Key
Certificate "rcgen self signed cert" added to store.
CertUtil: -addstore command completed successfully.
```

Restart the browser and verify that the API endpoint can be opened without a certificate warning.

If the frontend still cannot retrieve employee records, inspect the browser Developer Tools Console and Network tab for certificate or CORS errors.

**Note:** Backend POST and GET requests were successfully verified using PowerShell. Browser certificate and frontend-to-API connectivity still require final verification.

---
