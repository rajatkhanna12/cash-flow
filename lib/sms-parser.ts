import { SMSParseResult, TransactionType } from './types';

const CATEGORY_RULES: Record<string, string[]> = {
  'Food & Dining': [
    'swiggy', 'zomato', 'mcdonald', 'kfc', 'dominos', 'burger king', 'pizza hut',
    'starbucks', 'chaayos', 'chai point', 'barbeque', 'cafe', 'restaurant',
    'dhaba', 'bakery', 'eats', 'biryani', 'haldiram', 'sweet', 'food'
  ],
  'Groceries': [
    'blinkit', 'zepto', 'instamart', 'bigbasket', 'bb daily', 'dmart', 'spencers',
    'nature basket', 'supermarket', 'kirana', 'milk', 'dairy', 'fresh'
  ],
  'Travel & Fuel': [
    'uber', 'ola', 'rapido', 'metro', 'irctc', 'redbus', 'makemytrip', 'goibibo',
    'petrol', 'fuel', 'indian oil', 'hpcl', 'bpcl', 'shell', 'cng', 'fastag',
    'toll', 'flight', 'indigo', 'air india', 'railways'
  ],
  'Shopping': [
    'amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'tata cliq', 'zara', 'h&m',
    'uniqlo', 'croma', 'reliance retail', 'meesho', 'decathlon', 'lifestyle',
    'shoppers stop', 'retail', 'clothing', 'fashion', 'pay later', 'axio', 'simpl', 'lazypay'
  ],
  'Bills & Utilities': [
    'electricity', 'bescom', 'tata power', 'adani electricity', 'water', 'gas',
    'airtel', 'jio', 'vi', 'vodafone', 'act fibernet', 'broadband', 'billdesk',
    'recharge', 'rent', 'maintenance', 'utility'
  ],
  'Entertainment & Subs': [
    'netflix', 'spotify', 'prime video', 'hotstar', 'youtube', 'apple.com/bill',
    'google play', 'bookmyshow', 'pvr', 'inox', 'cinema', 'sonyliv', 'zee5',
    'playstation', 'steam', 'game'
  ],
  'Health & Medical': [
    'apollo', 'pharmeasy', '1mg', 'tata 1mg', 'netmeds', 'medplus', 'hospital',
    'clinic', 'doctor', 'pharmacy', 'cult.fit', 'gym', 'fitness', 'diagnostics'
  ],
  'Investments & Savings': [
    'zerodha', 'groww', 'angelone', 'upstox', 'coin', 'indmoney', 'kuvera',
    'mutual fund', 'sip', 'ppf', 'nps', 'gold', 'crypto'
  ],
  'Salary & Income': [
    'salary', 'payroll', 'wages', 'client', 'freelance', 'upwork', 'fiverr',
    'dividend', 'interest', 'cashback', 'refund'
  ]
};

const EXPLICIT_SELF_TRANSFER_PHRASES = [
  'self transfer', 'transfer to own', 'trf to own', 'own a/c', 'to own account',
  'within bank', 'linked a/c', 'internal transfer', 'to my account',
  'from own a/c', 'from own account', 'trf from own', 'transfer from own',
  'towards your card', 'towards your credit card', 'card payment received',
  'payment received towards credit card', 'bill payment received', 'repayment received',
  'paid towards credit card', 'payment of .* received towards'
];

// 🚫 1. PROMOTIONAL / SPAM / MARKETING PATTERNS
const PROMOTIONAL_PATTERNS = [
  /\boffers?\s+(?:start|starts|valid|from|available)\b/i,
  /\bblack\s+friday\b/i,
  /\buse\s+code\b/i,
  /\bflat\s+\d+%\s+(?:off|cashback)\b/i,
  /\bget\s+up\s+to\b/i,
  /\bapply\s+now\b/i,
  /\bvisit\s+now\b/i,
  /\bshop\s+now\b/i,
  /\bhurry\b/i,
  /\bsale\s+is\s+live\b/i,
  /\bwin\s+(?:cash|prizes?|rewards?)\b/i,
  /\bpre-?approved\s+(?:loan|credit|limit)\b/i,
  /\bcongratulations!?\s+you\s+are\s+eligible\b/i,
  /\bclaim\s+your\s+offer\b/i,
  /\bfree\s+(?:bluetooth|speaker|gift|coupon|voucher|tickets?|games?)\b/i,
  /\bcredits?\s*\+\s*\d+\s*games\b/i,
  /\buse\s+it\s+before\s+it\s+expires\b/i,
  /\bloaded\s+in\s+your\s+.*wallet\b/i,
  /\bspin\s*(?:&|and)\s*win\b/i,
  /\bavail\s+discount\b/i,
  /\bexclusive\s+deal\b/i,
  /\bcheck\s+your\s+cibil\b/i,
  /\binvest\s+now\b/i,
  /\binstant\s+personal\s+loan\b/i,
  /\bcard\s+upgrade\b/i
];

// 🚫 2. INFORMATIONAL / BANK POLICY / BILL REMINDERS / OTP PATTERNS (No real money moved)
const INFORMATIONAL_PATTERNS = [
  /\bwill\s+stop\s+(?:upi\s+)?sms\s+alerts?\b/i,
  /\bstop\s+upi\s+sms\s+alerts?\b/i,
  /\bemail\s+alerts?\s+continue\b/i,
  /\bupdate\s+email\b/i,
  /\bupdate\s+kyc\b/i,
  /\bmandatory\s+update\b/i,
  /\bsystem\s+maintenance\b/i,
  /\bmonthly\s+statement\s+(?:is\s+ready|generated)\b/i,
  /\be-statement\b/i,
  /\botp\s+is\b/i,
  /\bverification\s+code\b/i,
  /\bdo\s+not\s+share\s+(?:this\s+)?otp\b/i,
  /\bsecret\s+code\b/i,
  /\bcheque\s+book\s+request\b/i,
  /\bpin\s+generated\b/i,
  /\blatest\s+offers?\s+on\s+cards?\b/i,
  // Bill Due / Payment Reminder SMS (Not executed yet!)
  /\bplease\s+pay\b/i,
  /\bavoid\s+late\s+fees?\b/i,
  /\bignore\s+if\s+(?:already\s+)?paid\b/i,
  /\bpayment\s+(?:is\s+)?due\b/i,
  /\bdue\s+(?:of|amount|date)\b/i,
  /\bpay\s+here\b/i,
  /\bminimum\s+amount\s+due\b/i,
  /\btotal\s+amount\s+due\b/i,
  /\bwill\s+be\s+auto-?debited\b/i,
  /\bupcoming\s+(?:bill|emi|payment)\b/i,
  // Payment Requests / Collect Requests / Future Conditional / Failed Alerts (No money moved yet!)
  /\bhas\s+requested\s+(?:money|rs|inr|₹)\b/i,
  /\brequested\s+money\b/i,
  /\bcollect\s+request\b/i,
  /\bon\s+approving\b/i,
  /\bwill\s+be\s+debited\b/i,
  /\bwill\s+be\s+credited\b/i,
  /\bto\s+approve\s+(?:the\s+)?request\b/i,
  /\bapprove\s+or\s+decline\b/i,
  /\bdecline\s+if\s+not\s+initiated\b/i,
  /\bmandate\s+(?:created|approved|registered|reminder)\b/i,
  /\bautopay\s+(?:created|registered|upcoming|reminder)\b/i,
  /\btransaction\s+(?:failed|declined|unsuccessful)\b/i,
  /\bhas\s+failed\b/i
];

// 🛡️ 3. GENUINE TRANSACTION VERB PHRASES
const DEBIT_PHRASES = [
  'debited', 'spent', 'paid', 'sent rs', 'sent inr', 'transferred to',
  'purchase of', 'withdrawn', 'dr from', 'deducted', 'payment of', 'charged',
  'has been debited', 'account debited', 'txn rs', 'availing pay later',
  'pay later credit of', 'used pay later', 'spent using simpl', 'spent on lazypay'
];

const CREDIT_PHRASES = [
  'credited', 'received rs', 'received inr', 'deposited to', 'deposited in',
  'added to your account', 'salary credited', 'cr to', 'transfer from',
  'has been credited', 'account credited', 'credit alert', 'cashback of rs',
  'refund of rs'
];

const DEFAULT_SELF_NAMES = ['rajat', 'rajat khanna', 'rajatkhanna', 'khanna'];

export function parseBankSMS(
  rawText: string,
  defaultDate = new Date(),
  myAccounts: string[] = [],
  excludedAccounts: string[] = ['902', 'xx902']
): SMSParseResult {
  if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { success: false, confidence: 0, error: 'Empty SMS text provided' };
  }

  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 0. Account / Card number & Business Account Exclusion Check
  let account = 'Bank Account';
  const accountRegex = /(?:card|a\/c|acct|account)\s*(?:no\.?)?\s*([xX*]*\d{3,5})/i;
  const accMatch = text.match(accountRegex);
  if (accMatch && accMatch[1]) {
    const digits = accMatch[1];
    const isCard = text.toLowerCase().includes('card');
    const bankName = lower.includes('hdfc')
      ? 'HDFC Bank'
      : lower.includes('icici')
      ? 'ICICI Bank'
      : lower.includes('sbi')
      ? 'SBI'
      : lower.includes('axis')
      ? 'Axis Bank'
      : lower.includes('kotak')
      ? 'Kotak Bank'
      : '';

    if (bankName) {
      account = isCard ? `${bankName} Card (${digits})` : `${bankName} (A/C ${digits})`;
    } else {
      account = isCard ? `Card ${digits}` : `A/C ${digits}`;
    }
  }

  // 🛡️ Company / Business Account Exclusion (e.g. Current A/C XX902, ICICI Bank InstaBIZ)
  const isInstaBiz = /\binsta\s*biz\b/i.test(lower);
  const allExcluded = ['902', 'xx902', ...excludedAccounts.map(a => a.toLowerCase().trim())];
  const isExcluded =
    isInstaBiz ||
    allExcluded.some(ex => {
      const cleanEx = ex.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const cleanAcc = account.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const cleanText = text.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      return cleanAcc.endsWith(cleanEx) || cleanText.includes(`xx${cleanEx}`) || cleanText.includes(`accountxx${cleanEx}`) || cleanText.includes(`acctxx${cleanEx}`);
    });

  if (isExcluded) {
    return {
      success: false,
      ignored: true,
      reason: 'excluded_company_account',
      confidence: 1,
      account: isInstaBiz ? 'ICICI Bank InstaBIZ' : account,
      error: isInstaBiz
        ? 'ICICI Bank InstaBIZ (Business Account) excluded from personal cash flow'
        : 'Company / Business Current Account (XX902) excluded from personal cash flow'
    };
  }

  // 🚫 1. Check for Promotional / Marketing / Spam SMS
  for (const pattern of PROMOTIONAL_PATTERNS) {
    if (pattern.test(text)) {
      return {
        success: false,
        ignored: true,
        reason: 'promotional_spam',
        confidence: 1,
        error: 'Ignored promotional or marketing SMS'
      };
    }
  }

  // 🚫 2. Check for Bank Policy / Informational / Service / OTP Alerts
  for (const pattern of INFORMATIONAL_PATTERNS) {
    if (pattern.test(text)) {
      return {
        success: false,
        ignored: true,
        reason: 'bank_alert_or_notice',
        confidence: 1,
        error: 'Ignored informational bank alert or circular (no real money moved)'
      };
    }
  }

  // 3. Detect Pay Later Transactions (ONLY when the transaction is FROM PayLater, NOT when paying PayLater bill from Bank A/C)
  const hasBankAccount = account !== 'Bank Account';
  const mentionsPayLater =
    /pay\s*later/i.test(lower) ||
    /availing\s+(?:pay\s*later\s+)?credit\s+of/i.test(lower) ||
    /\bsimpl\b/i.test(lower) ||
    /\blazypay\b/i.test(lower) ||
    /-axio\b/i.test(lower) ||
    /u\.axio\.ac/i.test(lower);

  const isPayLaterUsagePhrase =
    /availing\s+(?:pay\s*later\s+)?credit\s+of/i.test(lower) ||
    /used\s+pay\s*later/i.test(lower) ||
    /spent\s+(?:using|on)\s+(?:simpl|lazypay|axio|pay\s*later)/i.test(lower);

  const isPayLater = isPayLaterUsagePhrase || (!hasBankAccount && mentionsPayLater);

  let isCredit = false;
  let isDebit = false;
  let isSelfTransfer = false;

  if (isPayLater) {
    if (lower.includes('axio') || lower.includes('u.axio.ac')) {
      account = 'Axio Pay Later';
    } else if (lower.includes('simpl')) {
      account = 'Simpl Pay Later';
    } else if (lower.includes('lazypay')) {
      account = 'LazyPay';
    } else if (lower.includes('amazon')) {
      account = 'Amazon Pay Later';
    } else if (lower.includes('flipkart')) {
      account = 'Flipkart Pay Later';
    } else {
      account = 'Pay Later';
    }

    const isRepaymentConfirmation =
      /\b(?:payment\s+(?:of\s+.*?)?received|thank\s+you\s+for\s+(?:your\s+)?payment|repayment\s+received|received\s+towards)\b/i.test(lower);

    if (isRepaymentConfirmation) {
      // Repayment confirmation received by PayLater is a Self Transfer (restores limit, not income)
      isCredit = true;
      isDebit = false;
      isSelfTransfer = true;
    } else if (
      isPayLaterUsagePhrase ||
      DEBIT_PHRASES.some(kw => lower.includes(kw))
    ) {
      // 💡 Availing Pay Later credit is an OUTFLOW (expense), NEVER income!
      isDebit = true;
      isCredit = false;
    } else {
      return {
        success: false,
        ignored: true,
        reason: 'non_transactional_paylater_sms',
        confidence: 0.9,
        error: 'Ignored non-transactional PayLater SMS / alert'
      };
    }
  } else {
    for (const kw of CREDIT_PHRASES) {
      if (lower.includes(kw)) {
        isCredit = true;
        break;
      }
    }

    for (const kw of DEBIT_PHRASES) {
      if (lower.includes(kw)) {
        isDebit = true;
        break;
      }
    }

    // 🛡️ CRITICAL GUARD: If the SMS has NO debit verb AND NO credit verb, it is NOT an executed transaction!
    if (!isCredit && !isDebit) {
      return {
        success: false,
        ignored: true,
        reason: 'non_transactional_sms',
        confidence: 0.9,
        error: 'SMS does not contain an executed debit or credit transaction'
      };
    }
  }

  // 4. SMART SELF-TRANSFER DETECTION (Debits & Credits between user's accounts):

  for (const phrase of EXPLICIT_SELF_TRANSFER_PHRASES) {
    if (lower.includes(phrase)) {
      isSelfTransfer = true;
      break;
    }
  }

  // Check if transfer is between user's personal accounts & identifiers (myAccounts + self name)
  const allWhitelisted = Array.from(new Set([
    ...myAccounts,
    ...DEFAULT_SELF_NAMES
  ]));

  if (!isSelfTransfer && allWhitelisted.length > 0) {
    const currentAccClean = account.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const cleanedLowerForTransfer = lower
      .replace(/(?:for more info click|to report misuse|report misuse|call \d+|sms block|not you\?|if not you|dispute|toll free|to block|block upi|block cc).*$/gi, '')
      .trim();

    for (const acc of allWhitelisted) {
      const cleanAcc = acc.trim().toLowerCase();
      const cleanAccAlnum = cleanAcc.replace(/[^a-z0-9]/g, '');
      if (!cleanAcc || cleanAcc.length < 3) continue;

      const accDigits = cleanAcc.replace(/[^0-9]/g, '');
      const isSameAccount =
        (accDigits.length >= 3 && currentAccClean.includes(accDigits)) ||
        (cleanAccAlnum.length >= 3 && currentAccClean.includes(cleanAccAlnum));

      // A. DEBIT: Sent TO another of user's accounts / user's name (Outflow -> Self Transfer)
      if (isDebit && !isSameAccount) {
        const destinationPatterns = [
          new RegExp(`(?:to|towards|vpa|into|paid\\s+to)\\s+[^.\\n]*?${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`transfer(?:red)?\\s+to\\s+[^.\\n]*?${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`card\\s*(?:no\\.?)?\\s*[*xX]*${escapeRegex(cleanAcc)}`, 'i')
        ];

        for (const pattern of destinationPatterns) {
          if (pattern.test(cleanedLowerForTransfer)) {
            isSelfTransfer = true;
            break;
          }
        }
      }

      // B. CREDIT: Received FROM another of user's accounts / user's name (NOT Income -> Self Transfer)
      if (isCredit && !isSameAccount) {
        const sourcePatterns = [
          new RegExp(`(?:from|by|received\\s+from|trf\\s+from|transfer(?:red)?\\s+from)\\s+[^.\\n]*?${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`by\\s+(?:a\\/c|account)\\s+linked\\s+to\\s+[^.\\n]*?${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`from\\s+(?:vpa|upi)\\s+[^.\\n]*?${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`from\\s+a\\/c\\s*[*xX]*${escapeRegex(cleanAcc)}`, 'i'),
          new RegExp(`transfer\\s+from\\s+a\\/c\\s*[*xX]*${escapeRegex(cleanAcc)}`, 'i')
        ];

        for (const pattern of sourcePatterns) {
          if (pattern.test(cleanedLowerForTransfer)) {
            isSelfTransfer = true;
            break;
          }
        }
      }

      if (isSelfTransfer) break;
    }
  }

  // 5. Finalize Transaction Type
  let type: TransactionType = 'outflow';

  if (isSelfTransfer) {
    type = 'transfer';
  } else if (isCredit && !isDebit) {
    type = 'inflow';
  } else if (isDebit && !isCredit) {
    type = 'outflow';
  } else if (isCredit && isDebit) {
    if (lower.includes('credited to') || lower.includes('received from') || lower.includes('credited by')) {
      type = 'inflow';
    } else {
      type = 'outflow';
    }
  } else {
    type = lower.includes('credited') || lower.includes('cr') ? 'inflow' : 'outflow';
  }

  // 6. Extract Amount
  const amountRegex = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
  const reverseAmountRegex = /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i;

  let amountStr: string | null = null;
  const match1 = text.match(amountRegex);
  if (match1 && match1[1]) {
    amountStr = match1[1];
  } else {
    const match2 = text.match(reverseAmountRegex);
    if (match2 && match2[1]) {
      amountStr = match2[1];
    }
  }

  if (!amountStr) {
    return {
      success: false,
      confidence: 0,
      error: 'Could not detect transaction amount from SMS'
    };
  }

  const cleanedAmount = parseFloat(amountStr.replace(/,/g, ''));
  if (isNaN(cleanedAmount) || cleanedAmount <= 0) {
    return {
      success: false,
      confidence: 0,
      error: 'Invalid amount extracted'
    };
  }

  // 7. Extract Merchant / Sender / Beneficiary
  let merchant = isSelfTransfer
    ? (lower.includes('card') ? 'Credit Card Bill Payment' : lower.includes('axio') ? 'Axio Bill Repayment' : 'Self Account Transfer')
    : isPayLater
    ? (account || 'Pay Later Purchase')
    : type === 'inflow'
    ? 'Incoming Payment / Client'
    : 'Direct Payment';

  if (!isSelfTransfer) {
    // Strip security, fraud disclaimer, block, and footer texts before finding merchant
    const textWithoutSecurity = text
      .replace(/(?:for more info click|to report misuse|report misuse|call \d+|sms block|not you\?|if not you|dispute|toll free|to block|block upi|block cc).*$/gi, '')
      .trim();

    const merchantPatterns = [
      /;\s*([*A-Za-z0-9._\- ]+?)\s+credited/i,
      /(?:to|at|towards)\s+(?:vpa\s+)?([*A-Za-z0-9._@\- ]+?)(?:\s+by|\s+on|\s+ref|\s+upi|\s+dated|\s+bal|\s+not you|\.|\n|$)/i,
      /info[:\s]+([*A-Za-z0-9._@\- ]+?)(?:\s+avbl|\s+bal|\.|\n|$)/i,
      /beneficiary[:\s]+([*A-Za-z0-9._@\- ]+?)(?:\s+on|\.|\n|$)/i,
      /transfer\s+to\s+([*A-Za-z0-9._@\- ]+?)(?:\s+on|\s+ref|\.|\n|$)/i,
      /paid\s+to\s+([*A-Za-z0-9._@\- ]+?)(?:\s+on|\s+via|\.|\n|$)/i,
      /(?:from|by)\s+(?:vpa\s+)?([*A-Za-z0-9._@\- ]+?)(?:\s+on|\s+ref|\s+dated|\.|\n|$)/i
    ];

    for (const regex of merchantPatterns) {
      const m = textWithoutSecurity.match(regex);
      if (m && m[1]) {
        let candidate = m[1].trim();
        candidate = candidate.replace(/[.*]+$/, '').trim();
        const candidateLower = candidate.toLowerCase();
        if (
          candidate.length >= 2 &&
          !candidateLower.startsWith('your a/c') &&
          !candidateLower.startsWith('upi') &&
          !candidateLower.startsWith('card') &&
          !candidateLower.startsWith('report misuse') &&
          !candidateLower.startsWith('call ') &&
          !candidateLower.startsWith('sms block') &&
          candidateLower !== 'rs' &&
          candidateLower !== 'inr' &&
          candidateLower !== 'bank account'
        ) {
          merchant = candidate;
          break;
        }
      }
    }

    if (merchant.toUpperCase().startsWith('VPS*')) {
      merchant = merchant.substring(4);
    }
  }

  // 8. Reference number
  let reference: string | undefined = undefined;
  const refRegex = /(?:by\s+upi|upi\s+ref(?:\s+no)?|\bupi\b|ref(?:\s+no)?|rrn|utr|txn\s+id)[:\s]+([0-9a-zA-Z]{6,16})/i;
  const refMatch = text.match(refRegex);
  if (refMatch && refMatch[1]) {
    reference = refMatch[1].trim();
  }

  // 9. Extract Explicit Time if present in SMS (e.g. "at 13:45" or "1:45 PM")
  const txDate = new Date(defaultDate);
  const timeRegex = /(?:at\s+|time\s+)?(\b\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const timeMatch = text.match(timeRegex);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = parseInt(timeMatch[2], 10);
    const ampm = timeMatch[4]?.toLowerCase();
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      txDate.setHours(hours, minutes, 0, 0);
    }
  }

  // 10. Auto-Categorize
  let category = isSelfTransfer
    ? 'Self Transfer'
    : isPayLater
    ? 'Shopping'
    : type === 'inflow'
    ? 'Salary & Income'
    : 'Other Expenses';

  if (!isSelfTransfer) {
    const searchCorpus = `${merchant} ${lower}`;
    for (const [catName, keywords] of Object.entries(CATEGORY_RULES)) {
      for (const kw of keywords) {
        if (searchCorpus.includes(kw)) {
          category = catName;
          break;
        }
      }
      if (category !== (type === 'inflow' ? 'Salary & Income' : 'Other Expenses')) {
        break;
      }
    }
  }

  return {
    success: true,
    amount: cleanedAmount,
    type,
    category,
    merchant: capitalizeWords(merchant),
    account,
    reference,
    date: txDate.toISOString(),
    confidence: isSelfTransfer ? 0.99 : reference ? 0.95 : 0.85
  };
}

function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalizeWords(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
