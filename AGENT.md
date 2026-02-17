# AGENT.md — GOV.UK Pay CLI for AI Agents

## Overview

The `govukpay` CLI provides access to the GOV.UK Pay API for UK government payments.

## Prerequisites

```bash
govukpay config set --api-key <key>
```

## All Commands

### Config
```bash
govukpay config set --api-key <key>
govukpay config show
```

### Payments
```bash
govukpay payments create --amount <pence> --reference <ref> --description <desc> --return-url <url>
govukpay payments get <id>
govukpay payments search
govukpay payments search --state success
govukpay payments search --reference <ref>
govukpay payments search --from 2024-01-01 --to 2024-12-31
govukpay payments cancel <id>
govukpay payments capture <id>
govukpay payments events <id>
```

### Refunds
```bash
govukpay refunds create <payment-id> --amount <pence>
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

Always use `--json` when parsing programmatically:
```bash
govukpay payments search --json
govukpay refunds list <id> --json
govukpay disputes list --json
```

## Notes
- Amounts are in pence (1000 = £10.00)
- Payment states: created, started, submitted, success, failed, cancelled, error
- Dispute states: needs_response, under_review, won, lost
