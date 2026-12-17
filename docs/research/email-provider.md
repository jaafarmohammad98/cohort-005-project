# Which email provider should Cadence send Notifications through?

Research for issue #7 (child of map #4, "Notification system spec"). Researched 2026-12-17 from provider docs, pricing pages and RFC 8058. Prices and limits change often, so check them again before signing up.

## Answer

**Use Resend, behind a small `EmailSender` interface in Cadence.** Development and tests use a local adapter that never makes a network call. Resend is the production adapter.

- It costs nothing at Cadence's current scale. The free plan allows 3,000 emails a month and 100 a day. Pro is $20 a month for 50,000 [R1].
- The Node SDK (`resend`, MIT) is a single `emails.send()` call [R2]. It also verifies webhooks: `resend.webhooks.verify()` checks Svix-signed requests [R5].
- Bounce and complaint events arrive as signed webhooks: `email.bounced`, `email.complained`, `email.suppressed`, and others [R4].
- You can set custom headers per message, which RFC 8058 one-click unsubscribe needs [R3]. Cadence keeps its own unsubscribe endpoint and its own per-kind preferences.
- Test recipients (`delivered@`, `bounced@`, `complained@`, `suppressed@resend.dev`) let you exercise the bounce and complaint webhook path against the real API without hurting the domain's reputation. These sends still count against the quota [R6].

**Main trade-off:** Postmark has the stronger transactional-deliverability reputation and better test tooling (a `POSTMARK_API_TEST` token and Sandbox servers) [P3][P4]. But its free plan is only 100 emails a month, and its webhooks are **not signed** [P1][P5]. If deliverability turns into a real problem, moving to Postmark later is cheap because the `EmailSender` interface sits in front of either one.

## Comparison

| | Resend | Postmark | SendGrid (Twilio) | Amazon SES |
|---|---|---|---|---|
| **Free / small-scale cost** | Free: 3,000/mo, 100/day. Pro: $20/mo for 50k, then $0.90 per 1k [R1] | Developer: 100/mo free, no overage allowed. Basic: $15/mo for 10k, then $1.80 per 1k [P1] | 60-day trial at 100/day. Sending **stops** after the trial unless you pay. Essentials from $19.95/mo [S1][S2] | $0.10 per 1k plus $0.12/GB of attachments. No email allowance of its own; new AWS accounts get up to $200 in general credits [A1] |
| **Node SDK** | `resend` (MIT). Built-in webhook verify helper [R2][R5] | `postmark` (MIT). 4.x is end-of-life, use 5.x. Node 18+ [P6] | `@sendgrid/mail` plus `@sendgrid/eventwebhook` (MIT), maintained by Twilio [S3] | AWS SDK v3 `@aws-sdk/client-sesv2` (SESv2 `SendEmail`) [A3] |
| **Deliverability posture** | Shared IPs by default. Dedicated IPs need the Scale plan and more than 3,000 emails a day [R7] | Built for transactional email. Publishes live delivery metrics. Keeps transactional and broadcast mail apart with Message Streams [P1][P7] | Large shared pools, so reputation depends on the pool. Inbox providers may hide the one-click button when sender reputation is low [S4] | New accounts start in a **sandbox**: verified recipients only, 200 messages a day, 1 per second. Production access is reviewed within about 96 hours [A2] |
| **RFC 8058 one-click** | Custom `headers` per send. You host the POST endpoint. Not automatic for transactional mail [R3] | Automatic on Broadcast streams, where Postmark manages the list and you can't edit the headers. On transactional streams you add your own headers [P2] | Can insert `List-Unsubscribe` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` through subscription tracking, or you set them yourself in personalizations [S4] | Automatic through contact lists and topics (`ListManagementOptions`, Easy DKIM only), where SES owns the preference. You can also set your own headers [A4] |
| **Bounce / complaint events** | Webhooks, Svix-signed (`svix-id`, `svix-timestamp`, `svix-signature`) [R4][R5] | Webhooks for bounce, spam complaint, delivery, open, click and subscription change. **No HMAC signing**: only basic auth in the URL and IP allowlisting [P5] | Event Webhook, signed with ECDSA (`X-Twilio-Email-Event-Webhook-Signature`), with optional OAuth [S5] | SNS topic, event publishing (SNS or Firehose), or feedback by email. To get them into a Node app you need an SNS HTTPS subscription and SNS signature checks [A5] |
| **Test / no-real-send mode** | `*@resend.dev` test recipients fire the real webhook events and count against quota. There is no API "dry run" [R6] | `POSTMARK_API_TEST` token validates the call without sending. `test@blackhole.postmarkapp.com` counts against usage. Sandbox servers let you test bounces and webhooks without delivering [P3][P4] | `mail_settings.sandbox_mode` validates only, returns 200, sends no webhook events and uses no credits [S6] | Mailbox simulator (`success@`, `bounce@`, `complaint@`, `ooto@`, `suppressionlist@simulator.amazonses.com`). It doesn't count toward quota or reputation but is billed [A6] |

## Implications for Cadence's spec

1. **Cadence owns the unsubscribe and preferences.** Map #4 gives Students and Instructors per-kind Notifications (Activity Notifications and Study Reminders), batching and a daily digest. Every provider's managed-unsubscribe feature (Postmark Broadcast, SES contact lists, SendGrid subscription tracking) would create a second copy of preference state that drifts from the inbox model. So for every email Cadence should:
   - set `List-Unsubscribe: <https://…/email/unsubscribe/<opaque-token>>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` itself;
   - accept a cookieless `POST` at that URL with no redirects and no confirmation step, and identify the recipient and Notification kind from the opaque token alone (RFC 8058 §3.1);
   - serve a normal preferences page on `GET`, because anti-spam scanners follow links with GET, so a GET must never unsubscribe [S4];
   - stop sending within 48 hours [R3].
2. **DKIM must cover those headers.** RFC 8058 §4 says the `List-Unsubscribe` and `List-Unsubscribe-Post` headers must be in the DKIM signature's `h=` tag, or receivers should not offer one-click [RFC]. Once the domain is verified in Resend, send one email and check `h=` in the received `DKIM-Signature`. **The Resend docs we read don't state this.**
3. **Bounces and complaints feed suppression.** A `POST /webhooks/email` route verifies the Svix signature against the **raw body** [R5], dedupes on `svix-id` [R4], and on `email.bounced`, `email.complained` or `email.suppressed` marks the recipient's address as undeliverable. That record lives in the delivery-attempt/outbox table in the "data model and delivery pipeline" ticket.
4. **Development never sends real email.** The default `EmailSender` in dev and test writes to the console and/or a SQLite `dev_outbox` table. Only a production config with `RESEND_API_KEY` selects the Resend adapter. To test the real API on purpose, send only to `*@resend.dev`.
5. **Volume check.** Gmail and Yahoo's bulk-sender rules (one-click unsubscribe required) apply above 5,000 messages a day to their domains [R3]. Cadence should meet them from day one anyway.

## Why not the others

- **SendGrid:** no lasting free tier, since sending stops after the 60-day trial [S2]. Shared-pool reputation, and the most setup surface for what Cadence needs.
- **Amazon SES:** cheapest per email [A1], but it needs an AWS account, a production-access review to leave the sandbox [A2], and SNS plumbing plus SNS signature checks for bounces [A5]. Worth another look only if volume reaches hundreds of thousands a month.
- **Postmark:** the strongest alternative, and the switch target if inbox placement becomes a problem. It loses on free-tier size [P1] and on unsigned webhooks [P5].

## Sources

- [RFC] RFC 8058, Signaling One-Click Functionality for List Email Headers. https://www.rfc-editor.org/rfc/rfc8058.html (§1, §3.1, §3.2, §4)
- [R1] Resend pricing. https://resend.com/pricing
- [R2] resend-node README. https://github.com/resend/resend-node
- [R3] Resend: Add unsubscribe to transactional emails. https://resend.com/docs/dashboard/emails/add-unsubscribe-to-transactional-emails
- [R4] Resend webhook event types. https://resend.com/docs/dashboard/webhooks/event-types
- [R5] Resend: Verify webhook requests. https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests
- [R6] Resend: Send test emails. https://resend.com/docs/dashboard/emails/send-test-emails
- [R7] Resend: How do dedicated IPs work. https://resend.com/docs/knowledge-base/how-do-dedicated-ips-work
- [P1] Postmark pricing. https://postmarkapp.com/pricing
- [P2] Postmark: How to include a List-Unsubscribe header. https://postmarkapp.com/support/article/1299-how-to-include-a-list-unsubscribe-header
- [P3] Postmark API overview (test token). https://postmarkapp.com/developer/api/overview
- [P4] Postmark: Best practices for testing your emails. https://postmarkapp.com/support/article/1213-best-practices-for-testing-your-emails-through-postmark
- [P5] Postmark webhooks overview. https://postmarkapp.com/developer/webhooks/webhooks-overview
- [P6] postmark.js README. https://github.com/ActiveCampaign/postmark.js
- [P7] Postmark transactional email page (delivery metrics). https://postmarkapp.com/transactional-email
- [S1] Twilio SendGrid Email API pricing. https://www.twilio.com/en-us/products/email-api/pricing
- [S2] SendGrid Trial Account Plan (support). https://support.sendgrid.com/hc/en-us/articles/35270136965403
- [S3] sendgrid-nodejs README. https://github.com/sendgrid/sendgrid-nodejs
- [S4] SendGrid List-Unsubscribe docs. https://www.twilio.com/docs/sendgrid/ui/sending-email/list-unsubscribe
- [S5] SendGrid Event Webhook security features. https://www.twilio.com/docs/sendgrid/for-developers/tracking-events/getting-started-event-webhook-security-features
- [S6] SendGrid sandbox mode. https://www.twilio.com/docs/sendgrid/for-developers/sending-email/sandbox-mode
- [A1] Amazon SES pricing. https://aws.amazon.com/ses/pricing/
- [A2] SES production access and sandbox. https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html
- [A3] SESv2 SendEmail API. https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html
- [A4] SES subscription management. https://docs.aws.amazon.com/ses/latest/dg/sending-email-subscription-management.html
- [A5] SES event notifications. https://docs.aws.amazon.com/ses/latest/dg/monitor-sending-activity-using-notifications.html
- [A6] SES mailbox simulator. https://docs.aws.amazon.com/ses/latest/dg/send-an-email-from-console.html
