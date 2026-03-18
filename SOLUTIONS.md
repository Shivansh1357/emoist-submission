# Task 2 — Scenario Answers

---

## Scenario 1 — Therapist list does not load after login

### Three possible causes and how to diagnose them

| # | Possible Cause | Diagnosis |
|---|---|---|
| 1 | **Backend `/api/therapists` endpoint is down or returning errors.** The EC2 instance may have crashed, the Node process may have exited, or the route may be throwing an unhandled exception. | Open the browser DevTools → Network tab and inspect the request to `/api/therapists`. Check the HTTP status code and response body. If it is a 5xx, the problem is server-side. |
| 2 | **CORS misconfiguration.** The frontend on Vercel (`*.vercel.app`) is making a cross-origin request to the EC2 backend. If the backend does not return the correct `Access-Control-Allow-Origin` header, the browser silently blocks the response. | In the browser DevTools → Console, look for a CORS error message. On the backend, verify that the CORS middleware is configured to allow the Vercel origin. |
| 3 | **Authentication token not being forwarded.** The frontend may authenticate the user via Supabase but fail to attach the JWT/session token to the subsequent API call to `/api/therapists`, causing the backend to reject it with a `401 Unauthorized`. | Check the Network tab for the outgoing request headers — confirm the `Authorization` header is present. Check the backend logs for `401` responses immediately after login. |

### First 5 commands after SSH-ing into the backend server

```bash
# 1. Check if the backend process is running
ps aux | grep node

# 2. Check recent application logs for errors
journalctl -u emotist-api --since "10 minutes ago" --no-pager
# (or: tail -200 /var/log/emotist/app.log)

# 3. Check system resource usage (CPU, memory, disk)
top -bn1 | head -20 && df -h

# 4. Test the endpoint locally on the server to rule out network issues
curl -v http://localhost:3000/api/therapists

# 5. Check if the port is listening and there are no firewall/security-group issues
ss -tlnp | grep 3000
```

---

## Scenario 2 — Users cannot log in (`AuthError: Invalid JWT`)

### What could cause this issue?

- **Expired or rotated JWT secret.** If the Supabase JWT secret was recently rotated or changed in the Supabase dashboard but the backend still uses the old secret, every token verification will fail with "Invalid JWT."
- **Clock skew.** JWTs contain `iat` (issued-at) and `exp` (expiry) claims. If the EC2 server's system clock is significantly out of sync, valid tokens appear expired or not-yet-valid.
- **Misconfigured environment variables.** The `SUPABASE_JWT_SECRET` (or `SUPABASE_URL` / `SUPABASE_ANON_KEY`) on the backend may be pointing at the wrong Supabase project, or may be empty/truncated after a deployment.
- **Token tampering or corruption.** A frontend bug could be modifying the token string (e.g., trimming, encoding issues) before sending it.

### What systems might be involved?

1. **Supabase Auth** — issues the JWT upon login.
2. **Frontend (Vercel)** — stores and forwards the token.
3. **Backend (EC2)** — verifies the token using the shared JWT secret.
4. **Supabase Database** — if Row Level Security policies depend on the JWT claims.

### How to troubleshoot

1. Copy a failing JWT from the frontend (DevTools → Application → Local Storage or Network headers).
2. Decode it at [jwt.io](https://jwt.io) — check the `exp`, `iss`, and `aud` claims.
3. On the backend server, verify the `SUPABASE_JWT_SECRET` environment variable matches the one shown in the Supabase dashboard → Settings → API → JWT Secret.
4. Run `date` on the EC2 instance and compare it to actual UTC. If skewed, fix NTP: `sudo systemctl restart chronyd`.
5. Check the backend logs around the time of the error to see if the issue is consistent or intermittent.

---

## Scenario 3 — `502 Bad Gateway` with unhealthy targets

### What does 502 Bad Gateway usually mean?

A **502 Bad Gateway** means the load balancer (acting as a reverse proxy) tried to forward the request to a backend target but either:
- Could not establish a TCP connection to the target, or
- Received an invalid / no response from the target.

In short, the load balancer is healthy, but the backend behind it is not responding properly.

### What could cause the backend to become unhealthy?

- The Node.js process has crashed and is no longer listening on the expected port.
- The EC2 instance has run out of memory or CPU, causing the health-check endpoint to time out.
- A recent deployment introduced a startup error (e.g., missing environment variable, broken dependency) so the app fails to boot.
- The security group or iptables rules on the instance were changed and now block the health-check port.
- Disk is full, preventing the app from writing logs or temp files it needs at startup.

### Steps to investigate

1. **Check Target Group health in AWS Console** → EC2 → Target Groups → look at the health check path, status codes, and failure reason.
2. **SSH into the instance:**
   ```bash
   # Is the app running?
   ps aux | grep node

   # Check the app logs
   journalctl -u emotist-api --since "30 minutes ago" --no-pager

   # Test the health check endpoint locally
   curl -v http://localhost:3000/health

   # Check resource usage
   free -m && df -h

   # Check if the port is listening
   ss -tlnp | grep 3000
   ```
3. If the process is down, attempt to restart it and watch logs for startup errors.
4. If the process is running but the health check fails, check whether the health check path and expected status code in the Target Group config match what the app actually returns.
5. Review recent deployments or infrastructure changes that coincide with the start of the issue.

---

## Scenario 4 — Emails not being sent (`Redis connection failed`)

### What does this error indicate?

The application uses **BullMQ** for background job processing, and BullMQ depends on **Redis** as its message broker. The error means the application cannot connect to the Redis instance — either Redis is down, unreachable, or the connection credentials/host have changed.

### What impact would this have on the system?

- **All BullMQ queues stop processing.** Any jobs that are already in the queue (email sending, notifications, scheduled tasks) will not be picked up.
- **New jobs cannot be enqueued.** Attempts to add jobs will throw errors, potentially causing user-facing 500 errors if not properly caught.
- **Emails stop being sent** because the email-sending worker cannot dequeue jobs.
- Other features that rely on background processing (e.g., report generation, webhooks) will also be affected.

### How to fix it

1. **Check Redis status:**
   ```bash
   # If Redis is on the same server
   systemctl status redis
   redis-cli ping   # should respond PONG

   # If Redis is managed (e.g., ElastiCache), check the AWS Console for node status
   ```
2. **Verify connectivity from the backend server:**
   ```bash
   # Test TCP connection to the Redis host
   nc -zv <redis-host> 6379

   # Check environment variables
   echo $REDIS_URL
   ```
3. **If Redis is down**, restart it:
   ```bash
   sudo systemctl restart redis
   ```
4. **If it's a network/security-group issue**, verify the security group attached to the Redis instance allows inbound on port 6379 from the backend's security group.
5. **Once Redis is back**, the BullMQ workers should automatically reconnect (BullMQ has built-in retry logic). Monitor the application logs to confirm jobs are being processed again.
6. **Check for stuck/failed jobs** using a tool like `bull-board` or the BullMQ CLI to see if any jobs need to be retried.
