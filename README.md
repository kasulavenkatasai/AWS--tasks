Objective

The objective of this implementation is to establish private connectivity between two separate AWS accounts using AWS PrivateLink.

Account A acts as the Provider account, where we host our backend application on an EC2 instance. Account B acts as the Consumer account, which needs to access that application privately.

We use a Network Load Balancer to expose the Provider application, a VPC Endpoint Service to make it available to another AWS account, and an Interface VPC Endpoint in the Consumer account to establish the connection.

For this demonstration, we are using a Node.js application running on port 80. The final goal is to access this application from Account B without exposing the Provider EC2 instance to the public internet or connecting the entire VPC networks.




# **AWS PrivateLink Kit — Complete Console Implementation Guide**

**Example AWS Region: US East (N. Virginia) —&#x20;**`us-east-1`

This is the complete walkthrough in a clean, copyable format. You can select the text directly from this chat and paste it into Notepad.

# **1. AWS ACCOUNT CONFIGURATION**

Use the following example configuration throughout the implementation.

**Account A — Provider**

- AWS Account ID: `<ACCOUNT_A_ID>`
- Example Account ID: `123456789012`
- Region: `us-east-1`
- Region name: US East (N. Virginia)
- VPC: `<PROVIDER_VPC_ID>`
- Private subnet: `<PROVIDER_SUBNET_ID>`

**Account B — Consumer**

- AWS Account ID: `<ACCOUNT_B_ID>`
- Example Account ID: `987654321098`
- Region: `us-east-1`
- Region name: US East (N. Virginia)
- VPC: `<CONSUMER_VPC_ID>`
- Private subnet: `<CONSUMER_SUBNET_ID>`

The example account IDs are for illustration only. Replace them with the actual AWS account IDs.

**Important:**

- Both accounts must use the same AWS Region: `us-east-1`.
- Both VPCs must already exist.
- Both accounts must have suitable private subnets.
- No NAT Gateway is required.
- No VPC Peering is required.
- Provider EC2 must not have a public IP.

# **2. OBJECTIVE**

Establish private connectivity between two separate AWS accounts using AWS PrivateLink.

**Account A — Provider**

- Hosts a Node.js application on an EC2 instance.
- Uses an internal Network Load Balancer (NLB).
- Creates a VPC Endpoint Service.
- Authorizes Account B to connect to the service.

**Account B — Consumer**

- Creates an Interface VPC Endpoint.
- Connects to the Provider application through AWS PrivateLink.
- Tests connectivity from a Consumer EC2 instance.

**Session Manager**

- Provides secure terminal access to private EC2 instances.
- Uses an IAM instance role.
- Uses Systems Manager Interface VPC Endpoints.
- Does not require SSH, public IP addresses, or a NAT Gateway.

**Expected output:**

```
Hello from Account A - Provider EC2
```

# **3. CONFIGURE SESSION MANAGER IN BOTH ACCOUNTS**

Complete this configuration in Account A and Account B.

Session Manager allows you to connect to private EC2 instances directly through the AWS Console.

We will use Systems Manager Interface Endpoints instead of a NAT Gateway.

## **Step 3.1 — Create IAM Role**

Console:

IAM → Roles → Create role

1. Select AWS service.
2. Select EC2 as the use case.
3. Click Next.

## **Step 3.2 — Attach IAM Policy**

Search for:

```
AmazonSSMManagedInstanceCore
```

Select the policy and click Next.

This policy provides the permissions required for EC2 to communicate with Systems Manager.

## **Step 3.3 — Name the IAM Role**

Enter:

```
EC2-SSM-Role
```

Click Create role.

Create this role in both accounts.

Verify:

IAM → Roles → EC2-SSM-Role

Confirm that `AmazonSSMManagedInstanceCore` is attached.

## **Step 3.4 — Create Systems Manager Interface Endpoints**

Because we are not using a NAT Gateway, create Interface VPC Endpoints for Systems Manager.

Console:

VPC → Endpoints → Create endpoint

AWS Region:

```
us-east-1
```

Create the following endpoints:

**Endpoint 1**

```
com.amazonaws.us-east-1.ssm
```

**Endpoint 2**

```
com.amazonaws.us-east-1.ssmmessages
```

**Endpoint 3**

```
com.amazonaws.us-east-1.ec2messages
```

For each endpoint:

1. Select AWS services.
2. Search for the endpoint service.
3. Select Interface endpoint.
4. Select the relevant VPC.
5. Select the private subnet.
6. Enable Private DNS.
7. Attach the Systems Manager endpoint security group.
8. Click Create endpoint.

Repeat this configuration in both accounts.

For Account A, select:

```
<PROVIDER_VPC_ID>
```

For Account B, select:

```
<CONSUMER_VPC_ID>
```

## **Step 3.5 — Configure Systems Manager Security Group**

Create a security group named:

```
SSM-Endpoint-SG
```

Configure the inbound rule:

| Type  | Protocol | Port | Source                           |
| ----- | -------- | ---- | -------------------------------- |
| HTTPS | TCP      | 443  | Corresponding EC2 security group |

Configure the EC2 security group to allow outbound TCP 443 to the SSM endpoint security group.

Ensure:

- VPC DNS support is enabled.
- VPC DNS hostnames are enabled.
- Private DNS is enabled on the Interface Endpoints.
- SSM Agent is installed and running.

## **Step 3.6 — Attach IAM Role to EC2**

During EC2 launch:

1. Open EC2 → Launch instances.
2. Expand Advanced details.
3. Find IAM instance profile.
4. Select `EC2-SSM-Role`.

For an existing EC2 instance:

EC2 → Instances → Select instance → Actions → Security → Modify IAM role.

Select `EC2-SSM-Role` and save.

## **Step 3.7 — Verify Session Manager**

After launching the EC2 instance:

1. Open EC2 → Instances.
2. Select the instance.
3. Click Connect.
4. Select Session Manager.
5. Click Connect.

Run:

```
whoami
```

Run:

```
cat /etc/os-release
```

If the terminal opens and commands execute, Session Manager is working.

Repeat this verification for Provider EC2 and Consumer EC2.

**Important:** No NAT Gateway is being used. Systems Manager connectivity is provided through Interface VPC Endpoints.

# **4. ACCOUNT A — PROVIDER CONFIGURATION**

AWS Account ID:

```
<ACCOUNT_A_ID>
```

AWS Region:

```
us-east-1
```

## **Step 4.1 — Create Network Load Balancer**

Console:

EC2 → Load Balancers → Create load balancer → Network Load Balancer

Configure:

| Setting           | Value                    |
| ----------------- | ------------------------ |
| Name              | Provider-NLB             |
| Scheme            | Internal                 |
| IP address type   | IPv4                     |
| VPC               | `<PROVIDER_VPC_ID>`      |
| Subnets           | Provider private subnets |
| Listener protocol | TCP                      |
| Listener port     | 80                       |

Select an appropriate NLB security group during creation if required.

Important: An NLB created without a security group cannot have one attached later.

Click Create load balancer.

Verify:

- State: Active
- Scheme: Internal
- VPC: Provider VPC
- Availability Zones: Correct Provider subnets selected

## **Step 4.2 — Create Provider EC2**

Console:

EC2 → Instances → Launch instances

Configure:

| Setting               | Value                        |
| --------------------- | ---------------------------- |
| Name                  | Provider-EC2                 |
| AMI                   | Amazon Linux 2023            |
| Instance type         | Suitable small test instance |
| Region                | us-east-1                    |
| VPC                   | `<PROVIDER_VPC_ID>`          |
| Subnet                | `<PROVIDER_SUBNET_ID>`       |
| Auto-assign public IP | Disabled                     |
| Security group        | Provider-App-SG              |
| IAM instance profile  | EC2-SSM-Role                 |

Launch the instance.

### **Configure Provider EC2 Security Group**

Create or select:

```
Provider-App-SG
```

Configure:

| Direction | Protocol | Port | Source                      |
| --------- | -------- | ---- | --------------------------- |
| Inbound   | TCP      | 80   | NLB security group, if used |

Allow outbound TCP 443 to the Systems Manager endpoint security group.

Also ensure the NLB can reach the Provider EC2 application and health-check port.

### **Connect Using Session Manager**

1. Open EC2 → Instances.
2. Select Provider-EC2.
3. Click Connect.
4. Select Session Manager.
5. Click Connect.

### **Install Node.js**

Run:

```
sudo dnf install -y nodejs
```

Verify:

```
node --version
npm --version
```

**Important — No NAT Gateway:**

The Systems Manager endpoints provide access to Systems Manager, not general internet access.

Therefore, the Node.js installation command requires an accessible package repository.

For this no-NAT implementation, use one of the following:

- An approved internal package repository.
- An Amazon Linux AMI with Node.js already installed.
- Installation artifacts stored in S3, with a suitable S3 VPC endpoint and required permissions.

Do not assume that SSM endpoints provide access to external package repositories.

### **Create Node.js Application**

Run:

```
mkdir -p ~/provider-app
cd ~/provider-app
nano server.js
```

Paste:

```
const http = require("http");

http.createServer((req, res) => {
    res.end("Hello from Account A - Provider EC2");
}).listen(80, "0.0.0.0");
```

Save the file.

Start the application:

```
sudo node server.js
```

Test locally:

```
curl http://localhost
```

Expected response:

```
Hello from Account A - Provider EC2
```

Keep the application running during testing.

## **Step 4.3 — Create Target Group**

Console:

EC2 → Target Groups → Create target group

Configure:

| Setting               | Value               |
| --------------------- | ------------------- |
| Target type           | Instances           |
| Name                  | Provider-TG         |
| Protocol              | TCP                 |
| Port                  | 80                  |
| VPC                   | `<PROVIDER_VPC_ID>` |
| Health check protocol | TCP                 |
| Health check port     | Traffic port        |

Click Next.

Under Register targets:

1. Select Provider-EC2.
2. Enter port 80.
3. Click Include as pending below.
4. Click Create target group.

Verify:

EC2 → Target Groups → Provider-TG → Targets

Wait until the EC2 target becomes:

```
Healthy
```

If the target is unhealthy, check:

- Node.js application is running.
- Application listens on port 80.
- Security group rules allow NLB traffic.
- Health-check configuration is correct.

## **Step 4.4 — Attach Target Group to NLB**

Console:

EC2 → Load Balancers → Provider-NLB → Listeners and rules

Select the TCP 80 listener.

Edit the default action.

Configure:

| Setting      | Value                    |
| ------------ | ------------------------ |
| Protocol     | TCP                      |
| Port         | 80                       |
| Action       | Forward to target groups |
| Target Group | Provider-TG              |

If the listener does not exist, add a TCP listener on port 80 and configure the forwarding action.

Save the changes.

Verify:

```
TCP : 80 → Provider-TG
```

Ensure the Provider EC2 security group allows the NLB-to-target traffic and health checks.

## **Step 4.5 — Create VPC Endpoint Service**

Console:

VPC → Endpoint services → Create endpoint service

Configure:

| Setting             | Value                 |
| ------------------- | --------------------- |
| Load balancer type  | Network Load Balancer |
| Load balancer       | Provider-NLB          |
| Acceptance required | Enable                |

Click Create.

Open the newly created Endpoint Service.

Verify that Provider-NLB is associated.

Copy the generated Service Name.

Example:

```
com.amazonaws.vpce.us-east-1.vpce-svc-xxxxxxxxxxxxxxxxx
```

Save this value as:

```
<PROVIDER_SERVICE_NAME>
```

Use the actual Service Name generated by AWS.

Purpose:

The Endpoint Service exposes the application behind the NLB to authorized Consumer accounts.

## **Step 4.6 — Authorize Account B**

Console:

VPC → Endpoint services → Select Provider service → Allowed principals

Click Allow principals.

Enter:

```
arn:aws:iam::<ACCOUNT_B_ID>:root
```

Example using the sample Account B ID:

```
arn:aws:iam::987654321098:root
```

Click Allow principals.

Verify that Account B appears in the Allowed Principals list.

Keep the generated Service Name ready for Account B.

# **5. ACCOUNT B — CONSUMER CONFIGURATION**

AWS Account ID:

```
<ACCOUNT_B_ID>
```

AWS Region:

```
us-east-1
```

## **Step 5.1 — Create Consumer EC2**

Console:

EC2 → Instances → Launch instances

Configure:

| Setting               | Value                        |
| --------------------- | ---------------------------- |
| Name                  | Consumer-EC2                 |
| AMI                   | Amazon Linux 2023            |
| Instance type         | Suitable small test instance |
| Region                | us-east-1                    |
| VPC                   | `<CONSUMER_VPC_ID>`          |
| Subnet                | `<CONSUMER_SUBNET_ID>`       |
| Auto-assign public IP | Disabled                     |
| Security group        | Consumer-EC2-SG              |
| IAM instance profile  | EC2-SSM-Role                 |

Launch the instance.

Ensure that Account B already has:

- IAM role `EC2-SSM-Role`.
- `AmazonSSMManagedInstanceCore` attached.
- Systems Manager Interface Endpoints configured.

### **Connect Using Session Manager**

1. Open EC2 → Instances.
2. Select Consumer-EC2.
3. Click Connect.
4. Select Session Manager.
5. Click Connect.

Verify:

```
whoami
```

Keep the Consumer EC2 instance available for the final test.

### **Configure Consumer EC2 Security Group**

Ensure `Consumer-EC2-SG` allows outbound TCP port 80 to the Interface Endpoint security group.

## **Step 5.2 — Create Interface VPC Endpoint**

Console:

VPC → Endpoints → Create endpoint

Configure:

| Setting          | Value                      |
| ---------------- | -------------------------- |
| Name             | Consumer-Endpoint          |
| Service category | Other endpoint services    |
| Service Name     | `<PROVIDER_SERVICE_NAME>`  |
| Region           | us-east-1                  |
| VPC              | `<CONSUMER_VPC_ID>`        |
| Subnets          | Consumer private subnet(s) |
| IP address type  | IPv4                       |
| Security group   | Consumer-Endpoint-SG       |

Paste the exact Service Name copied from Account A.

Click Verify service.

After successful verification, create the endpoint.

### **Configure Consumer Endpoint Security Group**

Create or select:

```
Consumer-Endpoint-SG
```

Configure:

| Direction | Protocol | Port | Source                      |
| --------- | -------- | ---- | --------------------------- |
| Inbound   | TCP      | 80   | Consumer EC2 security group |

Ensure Consumer EC2 security group permits outbound TCP 80 to this endpoint security group.

Verify:

VPC → Endpoints → Consumer-Endpoint

The status may initially show:

```
Pending acceptance
```

This is expected because manual acceptance is enabled on the Provider service.

## **Step 5.3 — Accept Endpoint Connection**

Switch back to Account A.

Account ID:

```
<ACCOUNT_A_ID>
```

Console:

VPC → Endpoint services → Select Provider service → Endpoint connections

1. Find the pending request from Account B.
2. Select the request.
3. Choose Actions.
4. Select Accept endpoint connection request.
5. Confirm the action.

Switch back to Account B.

Open:

VPC → Endpoints → Consumer-Endpoint

Refresh the page.

Verify that the endpoint status becomes:

```
Available
```

# **6. TEST PRIVATELINK CONNECTIVITY**

## **Step 6.1 — Copy Endpoint DNS Name**

In Account B:

1. Open VPC → Endpoints.
2. Select Consumer-Endpoint.
3. Open endpoint details.
4. Find the DNS names section.
5. Copy one of the AWS-generated endpoint DNS names.

Save the actual value as:

```
<ENDPOINT_DNS_NAME>
```

Do not construct or guess this DNS name.

## **Step 6.2 — Connect to Consumer EC2**

1. Open EC2 → Instances.
2. Select Consumer-EC2.
3. Click Connect.
4. Select Session Manager.
5. Click Connect.

## **Step 6.3 — Run curl Command**

Run:

```
curl http://<ENDPOINT_DNS_NAME>
```

Replace the placeholder with the actual endpoint DNS name.

Expected response:


Hello from Account A - Provider EC2


This confirms that Account B can reach the application running on Provider EC2 through AWS PrivateLink.
