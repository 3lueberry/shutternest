# ShutterNest

A private photo gallery for small groups. It runs on Next.js 16 and Node.js 24, with PostgreSQL for accounts and photo metadata and Amazon S3 for image storage. Members can customize their gallery, browse other members' photos, and upload JPEGs up to 5 MiB when permitted.

## How it works

- **Interface:** Next.js App Router, React, and TypeScript. The gallery has an editable title and a profile thumbnail chosen from its own photos. Browse other members from any gallery without leaving the signed-in experience.
- **Accounts:** Better Auth uses PostgreSQL-backed sessions and Argon2id password hashing. The server checks membership, account status, ownership, and upload permission on writes. There is no public signup.
- **Photos:** Sharp validates and normalizes uploaded JPEGs. PostgreSQL stores the gallery and object metadata; S3 stores the bytes. Images are served through an authenticated route, so the bucket never needs public access. Deleted photos disappear from the app immediately; queued object deletions can be retried.

```mermaid
flowchart LR
    Browser -->|HTTPS| ALB["Application Load Balancer"]
    ALB --> A["EC2 · Next.js"]
    ALB --> B["EC2 · Next.js"]
    A & B -->|TLS| RDS[("RDS · PostgreSQL")]
    A & B -->|Instance role| S3[("Private S3 bucket")]
```

A single release runs across both EC2 targets. Shared database-backed sessions and private object storage let either target serve the same gallery without sticky sessions.

## Deploy on AWS

1. **Prepare the network.** Use an internet-facing Application Load Balancer (ALB) in two Availability Zones and place the Ubuntu EC2 targets in private subnets. Allow inbound TCP 3000 on the targets only from the ALB security group. Allow inbound TCP 5432 on RDS only from the EC2 security group. Use an ACM certificate in the ALB's region and point your DNS hostname at the load balancer.
2. **Prepare RDS and S3.** Choose a database name and separate credentials for the migration owner and runtime login on a private RDS for PostgreSQL instance (PostgreSQL 17 is recommended; 15 or newer is required). Select a private S3 bucket name in the same region, block public access, and enable default encryption. Attach an EC2 instance role with `s3:GetObject`, `s3:PutObject`, and `s3:DeleteObject` limited to `arn:aws:s3:::<bucket>/photos/*`. The application does not require bucket listing or AWS access keys. Associate an S3 gateway endpoint with the EC2 subnet route tables.
3. **Build and migrate.** Install Node.js 24 on Ubuntu. From the release source, run `npm ci` and `npm run build` on the same Linux architecture as the EC2 targets. Apply the migrations once with `npm run migrate`, using the migration owner's connection string and the [Amazon RDS CA bundle](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html). Grant the runtime login database connection, schema usage, and data privileges on the application tables, not ownership or schema changes. See the [AWS runbook](infra/aws/README.md) for the grants and release layout.
4. **Start the service.** Deploy the same build to both targets. Fill in [.env.example](.env.example) with your chosen AWS settings and store it outside the release as `/etc/shutternest/runtime.env` (root-owned, mode `0600`). Use a strong, shared application secret on both targets, the real RDS endpoint, and a URL-encoded database password. Install the provided [systemd unit](infra/aws/shutternest.service) and attach both targets to an HTTP target group on port 3000 with [health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html) on `/api/health`. Terminate HTTPS at the ALB.
5. **Verify from EC2.** Run the [RDS TLS and S3 read/write checks](infra/aws/README.md#verify-from-ec2) before testing sign-in, upload, and image access through the public HTTPS hostname. The health endpoint checks only that the application process responds; it does not test either dependency.

The [AWS runbook](infra/aws/README.md) also covers CloudWatch, CloudTrail, and retrying queued photo deletions.
