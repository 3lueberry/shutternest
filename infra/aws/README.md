# AWS deployment runbook

See the [deployment overview](../../README.md) for the architecture and service prerequisites.

## Database and release

Create an application database with PostgreSQL 15 or later, a migration owner, and a separate runtime login. Choose the names and passwords yourself. Use `psql`'s interactive `\password` command or your approved secret store rather than putting passwords in command arguments. Place the [RDS CA bundle](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html) at the absolute path configured in `DATABASE_CA_PATH`. Use the real RDS endpoint and do not add SSL parameters to `DATABASE_URL`; the application configures TLS and hostname verification from the CA bundle.

Run `npm run migrate` with the migration owner's `DATABASE_URL`. After migrating, the owner grants the runtime role access (replace the example database and role names with your own):

```sql
GRANT CONNECT ON DATABASE gallery_database TO gallery_runtime;
GRANT USAGE ON SCHEMA public TO gallery_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public."user", public."session", public."account", public."verification",
  public.photos, public.sign_in_limits, public.photo_deletions
TO gallery_runtime;
```

Build once on matching Linux architecture and copy the release source, lockfile, and build output to each target. Do not include secrets, `.next/cache`, or platform-specific dependencies from another machine. Both targets must use the same build output because it contains the Next.js Server Action encryption key. For incompatible releases, use an atomic target-group cutover or a maintenance window.

On each target:

1. Run `npm ci --omit=dev` in the release and make it available at `/opt/shutternest/current`. Ensure the `shutternest` service user and group exist and can read the release and CA certificate.
2. Set up `/etc/shutternest/runtime.env` using the [environment template](../../.env.example). Generate the shared secret separately (for example, `openssl rand -hex 32`). Leave static AWS credentials unset so the SDK uses the instance role.
3. Copy [shutternest.service](shutternest.service) to `/etc/systemd/system/shutternest.service`. Adjust `ExecStart` if Node is not at `/usr/local/bin/node`, then run:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now shutternest
   sudo systemctl status shutternest --no-pager
   ```

Enable `AUTH_TRUST_ALB` only when the app is reached exclusively through the ALB with [X-Forwarded-For append mode](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/x-forwarded-headers.html) and client-port inclusion off. Configure the HTTP-to-HTTPS listener redirect and leave target stickiness disabled. Give the private subnets egress for the services they need, through a NAT gateway or applicable VPC endpoints.

## Verify from EC2

Connect to a private EC2 app target through Systems Manager Session Manager or EC2 Instance Connect Endpoint. Run these commands with the PostgreSQL client and AWS CLI v2 installed. Replace the placeholders with your selected values. Keep passwords and secret files out of command output and screenshots.

**RDS:** use the runtime database login. Enter its password at the prompt. `\conninfo` shows the TLS connection, and the query verifies the login can read an application table.

```sh
psql "host=<rds-endpoint> port=5432 dbname=<database> user=<runtime-role> sslmode=verify-full sslrootcert=/etc/shutternest/rds-global-bundle.pem" \
  -W -v ON_ERROR_STOP=1 \
  -c '\conninfo' \
  -c 'SELECT current_database(), current_user, count(*) AS photo_count FROM public.photos;'
```

See [RDS PostgreSQL TLS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html).

**S3:** use the EC2 instance role with no static credentials. Create a disposable object in the granted prefix, read its metadata, then remove it. Use an unused key; the conditional upload prevents accidentally overwriting an existing object.

```sh
shutternest_bucket='<bucket>'
shutternest_region='<region>'
shutternest_key="photos/_connectivity/$(cat /proc/sys/kernel/random/uuid).txt"
shutternest_probe=$(mktemp)
printf 'ShutterNest EC2 connectivity check\n' > "$shutternest_probe"
if aws s3api put-object --bucket "$shutternest_bucket" --key "$shutternest_key" \
     --if-none-match '*' --body "$shutternest_probe" --region "$shutternest_region"; then
  aws s3api head-object --bucket "$shutternest_bucket" --key "$shutternest_key" \
    --region "$shutternest_region" --query '{Bytes:ContentLength,Modified:LastModified}'
  aws s3api delete-object --bucket "$shutternest_bucket" --key "$shutternest_key" \
    --region "$shutternest_region"
fi
unlink "$shutternest_probe"
```

The [S3 metadata check](https://docs.aws.amazon.com/cli/latest/reference/s3api/head-object.html) uses the same `s3:GetObject` permission as image retrieval. On versioned buckets, configure lifecycle rules for noncurrent versions and delete markers if retention is not required.

Finally, access the app through the HTTPS hostname. Verify that a signed-in session and photos remain available while one app target is drained, then return the target to service.

## Logs and object cleanup

- If object-level auditing is needed, configure [CloudTrail S3 data events](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html) for the bucket and photo prefix. Management events alone do not capture object reads and writes.
- Configure the CloudWatch Agent to collect `/var/log/shutternest/app.log` in separate instance streams with explicit retention. A metric filter for `{ $.event = "photo_upload_failed" }` can drive a CloudWatch alarm and SNS notification. Expected file-validation failures do not emit this event.
- Photo deletion removes database visibility immediately and queues S3 deletion. Run `npm run clean:photos` from an instance with the application runtime environment and instance role to retry pending deletions after an outage. Monitor `photo_cleanup_failed` if unattended retries are needed.
