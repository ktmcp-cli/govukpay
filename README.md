![Banner](https://raw.githubusercontent.com/ktmcp-cli/govukpay/main/banner.svg)

> "Six months ago, everyone was talking about MCPs. And I was like, screw MCPs. Every MCP would be better as a CLI."
>
> — [Peter Steinberger](https://twitter.com/steipete), Founder of OpenClaw
> [Watch on YouTube (~2:39:00)](https://www.youtube.com/@lexfridman) | [Lex Fridman Podcast #491](https://lexfridman.com/peter-steinberger/)

# GOV.UK Pay CLI

> **Warning: Unofficial CLI** - Not officially sponsored or affiliated with the UK Government Digital Service.

Command-line interface for the GOV.UK Pay API — the UK government's payments platform. Create and manage payments, refunds, and disputes from your terminal.

## Installation

```bash
npm install -g @ktmcp-cli/govukpay
```

## Setup

```bash
govukpay config set --api-key <your-api-key>
```

Get your API key from the [GOV.UK Pay console](https://www.payments.service.gov.uk).

## Commands

### Config

```bash
govukpay config set --api-key <key>
govukpay config show
```

### Payments

```bash
# Create a payment
govukpay payments create \
  --amount 1000 \
  --reference "order-001" \
  --description "Service payment" \
  --return-url "https://example.com/return"

# Get a payment
govukpay payments get <payment-id>

# Search payments
govukpay payments search
govukpay payments search --state success
govukpay payments search --reference "order-001"
govukpay payments search --from 2024-01-01 --to 2024-12-31

# Cancel or capture
govukpay payments cancel <payment-id>
govukpay payments capture <payment-id>

# View event history
govukpay payments events <payment-id>
```

### Refunds

```bash
govukpay refunds create <payment-id> --amount 500
govukpay refunds list <payment-id>
govukpay refunds get <payment-id> <refund-id>
```

### Disputes

```bash
govukpay disputes list
govukpay disputes list --state needs_response
govukpay disputes list --from 2024-01-01
```

## JSON Output

All commands support `--json` for structured output:

```bash
govukpay payments search --state success --json
govukpay refunds list <payment-id> --json
govukpay disputes list --json
```

## Notes

- Amounts are in pence (e.g. 1000 = £10.00)
- Payment states: created, started, submitted, success, failed, cancelled, error
- Dispute states: needs_response, under_review, won, lost

## License

MIT


---

## Support KTMCP

If you find this CLI useful, we'd greatly appreciate your support! Share your experience on:
- Reddit
- Twitter/X
- Hacker News

**Incentive:** Users who can demonstrate that their support/advocacy helped advance KTMCP will have their feature requests and issues prioritized.

Just be mindful - these are real accounts and real communities. Authentic mentions and genuine recommendations go a long way!

## Support This Project

If you find this CLI useful, we'd appreciate support across Reddit, Twitter, Hacker News, or Moltbook. Please be mindful - these are real community accounts. Contributors who can demonstrate their support helped advance KTMCP will have their PRs and feature requests prioritized.
