import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { getConfig, setConfig, isConfigured } from './config.js';
import {
  createPayment, getPayment, searchPayments, cancelPayment, capturePayment,
  createRefund, getRefund, listRefunds,
  listDisputes,
  getPaymentEvents
} from './api.js';

const program = new Command();

function printSuccess(message) { console.log(chalk.green('✓') + ' ' + message); }
function printError(message) { console.error(chalk.red('✗') + ' ' + message); }
function printJson(data) { console.log(JSON.stringify(data, null, 2)); }

function printTable(data, columns) {
  if (!data || data.length === 0) { console.log(chalk.yellow('No results found.')); return; }
  const widths = {};
  columns.forEach(col => {
    widths[col.key] = col.label.length;
    data.forEach(row => {
      const val = String(col.format ? col.format(row[col.key], row) : (row[col.key] ?? ''));
      if (val.length > widths[col.key]) widths[col.key] = val.length;
    });
    widths[col.key] = Math.min(widths[col.key], 40);
  });
  const header = columns.map(col => col.label.padEnd(widths[col.key])).join('  ');
  console.log(chalk.bold(chalk.cyan(header)));
  console.log(chalk.dim('─'.repeat(header.length)));
  data.forEach(row => {
    const line = columns.map(col => {
      const val = String(col.format ? col.format(row[col.key], row) : (row[col.key] ?? ''));
      return val.substring(0, widths[col.key]).padEnd(widths[col.key]);
    }).join('  ');
    console.log(line);
  });
  console.log(chalk.dim(`\n${data.length} result(s)`));
}

async function withSpinner(message, fn) {
  const spinner = ora(message).start();
  try {
    const result = await fn();
    spinner.stop();
    return result;
  } catch (error) {
    spinner.stop();
    throw error;
  }
}

function requireAuth() {
  if (!isConfigured()) {
    printError('GOV.UK Pay API key not configured.');
    console.log('\nRun: ' + chalk.cyan('govukpay config set --api-key <key>'));
    console.log('Get your key at: ' + chalk.cyan('https://www.payments.service.gov.uk'));
    process.exit(1);
  }
}

function fmtAmount(pence) {
  if (pence === undefined || pence === null) return '';
  return `GBP ${(pence / 100).toFixed(2)}`;
}

program
  .name('govukpay')
  .description(chalk.bold('GOV.UK Pay CLI') + ' - UK government payments platform from your terminal')
  .version('1.0.0');

// ============================================================
// CONFIG
// ============================================================

const configCmd = program.command('config').description('Manage CLI configuration');

configCmd
  .command('set')
  .description('Set configuration values')
  .option('--api-key <key>', 'GOV.UK Pay API key')
  .action((options) => {
    if (options.apiKey) {
      setConfig('apiKey', options.apiKey);
      printSuccess('API key saved');
    } else {
      printError('No options provided. Use --api-key');
    }
  });

configCmd
  .command('show')
  .description('Show current configuration')
  .action(() => {
    const apiKey = getConfig('apiKey');
    console.log(chalk.bold('\nGOV.UK Pay CLI Configuration\n'));
    console.log('API Key: ', apiKey ? chalk.green(apiKey.substring(0, 10) + '...') : chalk.red('not set'));
    console.log('');
  });

// ============================================================
// PAYMENTS
// ============================================================

const paymentsCmd = program.command('payments').description('Create and manage payments');

paymentsCmd
  .command('create')
  .description('Create a new payment')
  .requiredOption('--amount <pence>', 'Amount in pence (e.g. 1000 = £10.00)', parseInt)
  .requiredOption('--reference <ref>', 'Your payment reference')
  .requiredOption('--description <desc>', 'Payment description')
  .requiredOption('--return-url <url>', 'URL to redirect user after payment')
  .option('--email <email>', 'Pre-fill user email address')
  .option('--language <lang>', 'Language (en|cy)', 'en')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();
    try {
      const payment = await withSpinner('Creating payment...', () =>
        createPayment({
          amount: options.amount,
          reference: options.reference,
          description: options.description,
          returnUrl: options.returnUrl,
          email: options.email,
          language: options.language
        })
      );
      if (options.json) { printJson(payment); return; }
      printSuccess(`Payment created: ${payment.payment_id}`);
      console.log('Amount:       ', chalk.bold(fmtAmount(payment.amount)));
      console.log('Reference:    ', payment.reference);
      console.log('Status:       ', payment.state?.status);
      console.log('Pay URL:      ', chalk.cyan(payment._links?.next_url?.href || 'N/A'));
      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('get <payment-id>')
  .description('Get details of a payment')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();
    try {
      const payment = await withSpinner('Fetching payment...', () => getPayment(paymentId));
      if (!payment) { printError('Payment not found'); process.exit(1); }
      if (options.json) { printJson(payment); return; }
      console.log(chalk.bold('\nPayment Details\n'));
      console.log('ID:           ', chalk.cyan(payment.payment_id));
      console.log('Amount:       ', chalk.bold(fmtAmount(payment.amount)));
      console.log('Reference:    ', payment.reference);
      console.log('Description:  ', payment.description);
      console.log('Status:       ', payment.state?.status === 'success' ? chalk.green(payment.state.status) : chalk.yellow(payment.state?.status));
      console.log('Email:        ', payment.email || 'N/A');
      if (payment.card_details?.last_digits_card_number) {
        console.log('Card:         ', `**** ${payment.card_details.last_digits_card_number} (${payment.card_details.card_brand})`);
      }
      console.log('Created:      ', payment.created_date?.substring(0, 19).replace('T', ' '));
      if (payment.settlement_summary?.settled_date) {
        console.log('Settled:      ', payment.settlement_summary.settled_date);
      }
      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('search')
  .description('Search payments')
  .option('--reference <ref>', 'Filter by reference')
  .option('--email <email>', 'Filter by email')
  .option('--state <state>', 'Filter by state (created|started|submitted|success|failed|cancelled|error)')
  .option('--card-brand <brand>', 'Filter by card brand')
  .option('--from <date>', 'From date (ISO 8601)')
  .option('--to <date>', 'To date (ISO 8601)')
  .option('--limit <n>', 'Results per page', '25')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();
    try {
      const result = await withSpinner('Searching payments...', () =>
        searchPayments({
          reference: options.reference,
          email: options.email,
          state: options.state,
          cardBrand: options.cardBrand,
          fromDate: options.from,
          toDate: options.to,
          displaySize: parseInt(options.limit)
        })
      );
      const payments = result.results || [];
      if (options.json) { printJson(payments); return; }
      console.log(chalk.dim(`Total: ${result.total_count || payments.length}`));
      printTable(payments, [
        { key: 'payment_id', label: 'ID', format: (v) => v?.substring(0, 12) + '...' },
        { key: 'reference', label: 'Reference', format: (v) => v?.substring(0, 20) || '' },
        { key: 'amount', label: 'Amount', format: (v) => fmtAmount(v) },
        { key: 'state', label: 'Status', format: (v) => v?.status || '' },
        { key: 'created_date', label: 'Created', format: (v) => v?.substring(0, 10) || '' }
      ]);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('cancel <payment-id>')
  .description('Cancel a payment')
  .action(async (paymentId) => {
    requireAuth();
    try {
      await withSpinner('Cancelling payment...', () => cancelPayment(paymentId));
      printSuccess(`Payment cancelled: ${paymentId}`);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('capture <payment-id>')
  .description('Capture an authorised payment')
  .action(async (paymentId) => {
    requireAuth();
    try {
      await withSpinner('Capturing payment...', () => capturePayment(paymentId));
      printSuccess(`Payment captured: ${paymentId}`);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('events <payment-id>')
  .description('Get payment event history')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();
    try {
      const result = await withSpinner('Fetching events...', () => getPaymentEvents(paymentId));
      const events = result.events || result || [];
      if (options.json) { printJson(events); return; }
      const arr = Array.isArray(events) ? events : [];
      printTable(arr, [
        { key: 'state', label: 'Status', format: (v) => v?.status || '' },
        { key: 'finished', label: 'Finished', format: (v) => v ? 'Yes' : 'No' },
        { key: 'updated', label: 'Updated', format: (v) => v?.substring(0, 19).replace('T', ' ') || '' }
      ]);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

// ============================================================
// REFUNDS
// ============================================================

const refundsCmd = program.command('refunds').description('Manage payment refunds');

refundsCmd
  .command('create <payment-id>')
  .description('Refund a payment')
  .requiredOption('--amount <pence>', 'Refund amount in pence', parseInt)
  .option('--available <pence>', 'Total refund amount available (for idempotency)', parseInt)
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();
    try {
      const refund = await withSpinner('Creating refund...', () =>
        createRefund(paymentId, {
          amount: options.amount,
          refundAmountAvailable: options.available
        })
      );
      if (options.json) { printJson(refund); return; }
      printSuccess(`Refund created: ${refund.refund_id}`);
      console.log('Amount:  ', chalk.bold(fmtAmount(refund.amount)));
      console.log('Status:  ', refund.status);
      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

refundsCmd
  .command('list <payment-id>')
  .description('List refunds for a payment')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();
    try {
      const result = await withSpinner('Fetching refunds...', () => listRefunds(paymentId));
      const refunds = result._embedded?.refunds || result.refunds || [];
      if (options.json) { printJson(refunds); return; }
      const arr = Array.isArray(refunds) ? refunds : [];
      printTable(arr, [
        { key: 'refund_id', label: 'Refund ID', format: (v) => v?.substring(0, 12) + '...' },
        { key: 'amount', label: 'Amount', format: (v) => fmtAmount(v) },
        { key: 'status', label: 'Status' },
        { key: 'created_date', label: 'Created', format: (v) => v?.substring(0, 10) || '' }
      ]);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

refundsCmd
  .command('get <payment-id> <refund-id>')
  .description('Get a specific refund')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, refundId, options) => {
    requireAuth();
    try {
      const refund = await withSpinner('Fetching refund...', () => getRefund(paymentId, refundId));
      if (!refund) { printError('Refund not found'); process.exit(1); }
      if (options.json) { printJson(refund); return; }
      console.log(chalk.bold('\nRefund Details\n'));
      console.log('Refund ID:   ', chalk.cyan(refund.refund_id));
      console.log('Amount:      ', chalk.bold(fmtAmount(refund.amount)));
      console.log('Status:      ', refund.status);
      console.log('Created:     ', refund.created_date?.substring(0, 19).replace('T', ' '));
      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

// ============================================================
// DISPUTES
// ============================================================

const disputesCmd = program.command('disputes').description('View payment disputes');

disputesCmd
  .command('list')
  .description('List disputes')
  .option('--state <state>', 'Filter by state (needs_response|under_review|won|lost)')
  .option('--from <date>', 'From date (ISO 8601)')
  .option('--to <date>', 'To date (ISO 8601)')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();
    try {
      const result = await withSpinner('Fetching disputes...', () =>
        listDisputes({
          state: options.state,
          fromDate: options.from,
          toDate: options.to
        })
      );
      const disputes = result.results || result || [];
      if (options.json) { printJson(disputes); return; }
      const arr = Array.isArray(disputes) ? disputes : [];
      printTable(arr, [
        { key: 'dispute_id', label: 'ID', format: (v) => v?.substring(0, 12) + '...' },
        { key: 'payment_id', label: 'Payment ID', format: (v) => v?.substring(0, 12) + '...' },
        { key: 'amount', label: 'Amount', format: (v) => fmtAmount(v) },
        { key: 'state', label: 'State' },
        { key: 'reason', label: 'Reason', format: (v) => v?.substring(0, 20) || '' },
        { key: 'created_date', label: 'Created', format: (v) => v?.substring(0, 10) || '' }
      ]);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

program.parse(process.argv);
if (process.argv.length <= 2) program.help();
