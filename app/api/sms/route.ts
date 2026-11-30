import { NextRequest, NextResponse } from 'next/server';
import { parseBankSMS } from '@/lib/sms-parser';
import { addTransaction, isDuplicateTransaction, getMyAccounts, getTransactions, updateTransaction } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate Request
    const expectedSecret = process.env.SMS_WEBHOOK_SECRET || 'cf_secret_2026';
    const authHeader = req.headers.get('authorization') || '';
    const apiKeyHeader = req.headers.get('x-api-key') || '';
    const urlKey = req.nextUrl.searchParams.get('key') || '';

    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const providedKey = apiKeyHeader || token || urlKey;

    if (expectedSecret && providedKey !== expectedSecret) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid API key / secret' },
        { status: 401 }
      );
    }

    // 2. Parse Body (Supports JSON or Plain Text)
    let rawText = '';
    let sender = 'Bank/UPI';
    let receivedAt = new Date();

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = await req.json();
      rawText = body.text || body.message || body.body || '';
      if (body.sender) sender = body.sender;
      if (body.received_at) {
        const parsedDate = new Date(body.received_at);
        if (!isNaN(parsedDate.getTime())) receivedAt = parsedDate;
      }
    } else {
      rawText = await req.text();
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        { success: false, error: 'No SMS text provided in request' },
        { status: 400 }
      );
    }

    // 3. Load user's own accounts & UPI IDs for Auto Self-Transfer Detection
    const myAccounts = await getMyAccounts();
    const myAccountIdentifiers = myAccounts.map(a => a.identifier);

    // 4. Extract financial details using parser with user's own accounts
    const parsed = parseBankSMS(rawText, receivedAt, myAccountIdentifiers);

    // 4b. Ignore Business Current Account (XX902), Promotional Spam, or Non-transactional Alerts
    if (parsed.ignored) {
      return NextResponse.json(
        {
          success: true,
          status: parsed.reason || 'ignored',
          message: parsed.error || 'SMS ignored from personal cash flow',
          account: parsed.account
        },
        { status: 200 }
      );
    }

    if (!parsed.success || !parsed.amount) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error || 'Failed to parse bank transaction from SMS',
          raw_text: rawText
        },
        { status: 422 }
      );
    }

    // 5. Cross-Leg Self-Transfer Reconciliation & Deduplication Check
    if (parsed.reference) {
      const existingTxs = await getTransactions('month');
      const matchingRefTx = existingTxs.find(
        t => t.reference && t.reference.toLowerCase() === parsed.reference?.toLowerCase()
      );
      if (matchingRefTx) {
        // If it's the exact same account and type, it's a true duplicate retry
        if (matchingRefTx.account === parsed.account && matchingRefTx.type === parsed.type) {
          return NextResponse.json(
            {
              success: true,
              status: 'duplicate_skipped',
              message: 'Transaction already recorded previously',
              transaction: matchingRefTx
            },
            { status: 200 }
          );
        }

        // If one is debit and one is credit (or opposite accounts): IT IS A SELF-TRANSFER!
        parsed.type = 'transfer';
        parsed.category = 'Self Transfer';
        parsed.merchant = 'Self Account Transfer';

        // Also ensure the first leg is updated to Self Transfer in database!
        if (matchingRefTx.type !== 'transfer') {
          await updateTransaction(matchingRefTx.id, {
            type: 'transfer',
            category: 'Self Transfer',
            merchant: 'Self Account Transfer'
          });
        }
      }
    } else {
      const isDup = await isDuplicateTransaction(parsed.reference, parsed.amount, parsed.merchant, parsed.account, parsed.type);
      if (isDup) {
        return NextResponse.json(
          {
            success: true,
            status: 'duplicate_skipped',
            message: 'Transaction already recorded previously'
          },
          { status: 200 }
        );
      }
    }

    // 6. Store in Database
    const savedTx = await addTransaction({
      amount: parsed.amount,
      type: parsed.type || 'outflow',
      category: parsed.category || 'Other Expenses',
      merchant: parsed.merchant || 'Direct Payment',
      account: parsed.account,
      reference: parsed.reference,
      raw_sms: rawText,
      sender,
      date: parsed.date || receivedAt.toISOString()
    });

    return NextResponse.json(
      {
        success: true,
        message: parsed.type === 'transfer' ? 'Self Transfer recorded (excluded from expense)' : 'Transaction recorded successfully',
        transaction: savedTx
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'online',
    endpoint: '/api/sms',
    usage: 'Send HTTP POST with JSON body: { "text": "...", "sender": "HDFCBK" } and header: x-api-key'
  });
}
