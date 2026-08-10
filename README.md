
# Task 1 — IAM Roles to DynamoDB

### Requirements

1. Create a DynamoDB table and Lambda using CloudFormation.
2. Write Lambda code to list all IAM roles in the account.
3. Store the following role details in DynamoDB:

   * Role name
   * Role ARN — Primary Key
   * Role policy

### AWS Services

* AWS CloudFormation
* AWS Lambda
* AWS IAM
* Amazon DynamoDB

### Workflow

```text
CloudFormation
     │
     ├── Lambda
     └── DynamoDB
          ▲
          │
Lambda ──► IAM
          │
          └── List Roles
                │
                ▼
          Store Role Details
          in DynamoDB
```

---

# Task 2 — Event-Driven IAM Role Monitoring

### Requirements

1. Create an EventBridge Event Rule for **CreateRole** and create an SNS topic using CloudFormation.
2. Add Lambda as the target for the CreateRole Event Rule.
3. Take the role name from the EventBridge event and store:

   * Role name
   * Role ARN — Primary Key
   * Role policy
4. Send an email through the SNS topic containing the created Role Name.

### AWS Services

* AWS CloudFormation
* AWS EventBridge
* AWS Lambda
* AWS IAM
* Amazon SNS
* Amazon DynamoDB

### Workflow

```text
Create IAM Role
      │
      ▼
CloudTrail / EventBridge
      │
      ▼
EventBridge Rule
      │
      ├──────────────► Lambda
      │                  │
      │                  ▼
      │              DynamoDB
      │
      └──────────────► SNS
                         │
                         ▼
                       Email
```

---

# Task 3 — Cross-Account AWS Automation

### Requirements

1. Assume a role in another AWS account and retrieve an object from S3.
2. Create a Step Function using CloudFormation.
3. Use assumed-role credentials to create a Lambda resource in another account.
4. Call the Step Function.
5. After the Lambda is triggered, describe the created CloudFormation stack.
6. Store the stack details in S3 in the other account.

### Accounts

**Account A**

```text
153058522259
```

**Account B**

```text
885922397154
```

### AWS Services

* AWS STS
* AWS IAM
* AWS Lambda
* Amazon S3
* AWS CloudFormation
* AWS Step Functions

### Implemented Workflow

```text
Account A
│
├── Step Functions
│       │
│       ▼
├── CrossAccountLambda
│       │
│       │ AssumeRole
│       ▼
│
Account B
│
├── Task3CrossAccountRole
│
├── S3
│   └── test_file.txt
│
├── CloudFormation
│   └── CrossAccountStack
│       └── CrossAccountCreatedLambda
│
└── S3
    └── stack-details.json
```

### Verified Result

The cross-account Lambda successfully:

* Assumed the Account B role.
* Read `test_file.txt` from Account B.
* Created a CloudFormation stack in Account B.
* Waited for `CREATE_COMPLETE`.
* Described the created stack.
* Uploaded `stack-details.json` to Account B S3.

---

# Task 4 — CloudFormation Stack Tracking

### Requirements

1. Create Lambda and DynamoDB using CloudFormation.
2. Lambda lists all CloudFormation stacks in the account and stores them in DynamoDB.
3. Enable DynamoDB Streams and configure Lambda as the trigger.
4. Manually modify a DynamoDB value.
5. Identify the exact modified key.
6. Use `DescribeStacks` to retrieve the modified stack details.

### Answer

Using CloudFormation, we created a Lambda function, DynamoDB table, and IAM role. The Lambda listed all CloudFormation stacks and stored them in DynamoDB. After manually modifying a DynamoDB record, DynamoDB Streams triggered the Lambda, which identified the modified stack and used DescribeStacks to retrieve and display the latest stack details in CloudWatch Logs.

### AWS Services

* AWS CloudFormation
* AWS Lambda
* Amazon DynamoDB
* DynamoDB Streams
* AWS CloudFormation API
* Amazon CloudWatch Logs

---

# Task 5 — S3 Event-Driven JSON Processing

### Requirements

1. Create a DynamoDB table with both Primary and Sort keys.
2. Create a Lambda function.
3. Create an S3 bucket.
4. Create all resources using CloudFormation.
5. Use CloudFormation intrinsic functions such as `Ref`.
6. Pass the DynamoDB table, S3 bucket, and specific S3 prefix to the Lambda through environment variables.
7. Upload an object to the specified S3 prefix.
8. Configure an S3 event to send notifications to SNS.
9. Create SNS using CloudFormation.
10. Configure SNS to invoke Lambda.
11. Lambda checks the uploaded file extension.
12. If the file is JSON:

    * Retrieve the file.
    * Read its key-value pairs.
    * Verify the required Primary and Sort keys.
    * Store the data in DynamoDB.

### AWS Services

* AWS CloudFormation
* AWS Lambda
* Amazon S3
* Amazon SNS
* Amazon DynamoDB

### Workflow

```text
Upload JSON File
       │
       ▼
S3 Bucket
       │
       ▼
S3 Event
       │
       ▼
SNS
       │
       ▼
Lambda
       │
       ├── Check File Extension
       │
       ├── Get JSON Object
       │
       ├── Validate Primary + Sort Keys
       │
       ▼
   DynamoDB
```

---

# Task 6 — API Gateway + S3 Static Website

### Requirements

1. Create a simple HTML file with a button.
2. Create an API Gateway and attach Lambda.
3. Host the HTML file using S3 Static Website Hosting.
4. When the button is clicked, display all IAM roles in the account.

### AWS Services

* Amazon S3
* S3 Static Website Hosting
* Amazon API Gateway
* AWS Lambda
* AWS IAM

### Workflow

```text
User
 │
 ▼
S3 Static Website
 │
 │ Click Button
 ▼
API Gateway
 │
 ▼
Lambda
 │
 ▼
IAM
 │
 ▼
List Roles
 │
 ▼
HTML Response
```

---

# Task 7 — IAM Policy Change Detection

### Requirements

Create the following resources using CloudFormation:

* Lambda
* IAM Role
* SQS with Lambda trigger
* CloudWatch/EventBridge Event Rule
* DynamoDB
* S3

The EventBridge rule monitors:

```text
AttachRolePolicy
DeleteRolePolicy
```

### Initial Database

Enter test role details into DynamoDB.

Example:

```text
Primary Key: RoleName
Sort Key: List of Policies
```

Then attach or remove policies from one of the roles.

### Lambda Functionality

The Lambda should:

1. Poll messages from SQS.
2. Identify the IAM role affected by the event.
3. Compare the current role policies with the DynamoDB record.
4. Detect policy changes.
5. Update DynamoDB with a key indicating that a change occurred.
6. Retrieve the role policy.
7. Save the policy information as a file in S3.

### Architecture

```text
IAM Role
   │
   │ AttachRolePolicy /
   │ DeleteRolePolicy
   ▼
CloudTrail
   │
   ▼
EventBridge
   │
   ▼
SQS
   │
   ▼
Lambda
   │
   ├── Get Current Role Policies
   │
   ├── Compare with DynamoDB
   │
   ├── Detect Change
   │
   ├── Update DynamoDB
   │
   └── Save Policy → S3
```

### AWS Services

* AWS CloudFormation
* AWS IAM
* AWS CloudTrail
* Amazon EventBridge
* Amazon SQS
* AWS Lambda
* Amazon DynamoDB
* Amazon S3
* Amazon CloudWatch

---

# 🛠️ Technologies & AWS Services

| Category               | Services               |
| ---------------------- | ---------------------- |
| Compute                | AWS Lambda             |
| Storage                | Amazon S3              |
| Database               | Amazon DynamoDB        |
| Messaging              | Amazon SQS, Amazon SNS |
| API                    | Amazon API Gateway     |
| Events                 | Amazon EventBridge     |
| Workflow               | AWS Step Functions     |
| Infrastructure as Code | AWS CloudFormation     |
| Identity               | AWS IAM                |
| Authentication         | AWS STS / AssumeRole   |
| Auditing               | AWS CloudTrail         |
| Monitoring             | Amazon CloudWatch      |
| Encryption             | AWS KMS                |
| Version Control        | Git / GitHub           |
| Runtime                | Node.js                |

---

# 🔐 Security

No AWS access keys, secret keys, passwords, or other sensitive credentials should be committed to this repository.

AWS IAM roles and temporary credentials are used wherever possible.

---

# 👨‍💻 Author

**Venkata Sai**

B.Tech Student | AWS & Cloud Computing

