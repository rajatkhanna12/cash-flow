import { Transaction } from './types';

export interface AccountBreakdownItem {
  id: string;
  name: string;
  bank: string;
  type: 'bank' | 'card' | 'paylater' | 'wallet' | 'manual' | 'other';
  identifier: string;
  inflow: number;
  outflow: number;
  net: number;
  count: number;
}

export function getNormalizedAccount(tx: {
  account?: string;
  raw_sms?: string;
  sender?: string;
}): {
  id: string;
  name: string;
  bank: string;
  type: 'bank' | 'card' | 'paylater' | 'wallet' | 'manual' | 'other';
  identifier: string;
} {
  const acc = (tx.account || '').trim();
  const lowerAcc = acc.toLowerCase();
  const sms = (tx.raw_sms || '').toLowerCase();
  const sender = (tx.sender || '').toLowerCase();

  // 1. Pay Later
  if (lowerAcc.includes('axio') || sms.includes('axio') || sender.includes('axio')) {
    return {
      id: 'axio-paylater',
      name: 'Axio Pay Later',
      bank: 'Axio',
      type: 'paylater',
      identifier: 'Pay Later'
    };
  }
  if (lowerAcc.includes('simpl') || sms.includes('simpl') || sender.includes('simpl')) {
    return {
      id: 'simpl-paylater',
      name: 'Simpl Pay Later',
      bank: 'Simpl',
      type: 'paylater',
      identifier: 'Pay Later'
    };
  }
  if (lowerAcc.includes('lazypay') || sms.includes('lazypay') || sender.includes('lazypay')) {
    return {
      id: 'lazypay',
      name: 'LazyPay',
      bank: 'LazyPay',
      type: 'paylater',
      identifier: 'Pay Later'
    };
  }

  // 2. HDFC Credit Card (e.g. Card 3587)
  if (
    lowerAcc.includes('3587') ||
    sms.includes('card 3587') ||
    sms.includes('cc 3587') ||
    (lowerAcc.includes('card') && sms.includes('hdfc'))
  ) {
    return {
      id: 'hdfc-card-3587',
      name: 'HDFC Credit Card (3587)',
      bank: 'HDFC Bank',
      type: 'card',
      identifier: '3587'
    };
  }

  // 3. HDFC Bank Account (e.g. *9754 or XX9754)
  if (
    lowerAcc.includes('9754') ||
    sms.includes('9754') ||
    (lowerAcc.includes('hdfc') && !lowerAcc.includes('card'))
  ) {
    return {
      id: 'hdfc-ac-9754',
      name: 'HDFC Bank (A/C 9754)',
      bank: 'HDFC Bank',
      type: 'bank',
      identifier: '9754'
    };
  }

  // 4. ICICI Bank Account (e.g. XX053 or Acct XX053)
  if (
    lowerAcc.includes('053') ||
    sms.includes('053') ||
    lowerAcc.includes('icici')
  ) {
    return {
      id: 'icici-ac-053',
      name: 'ICICI Bank (A/C 053)',
      bank: 'ICICI Bank',
      type: 'bank',
      identifier: '053'
    };
  }

  // 5. Manual Entry
  if (lowerAcc.includes('manual') || acc === 'Manual Entry') {
    return {
      id: 'manual-entry',
      name: 'Manual Entry (Cash / Other)',
      bank: 'Manual',
      type: 'manual',
      identifier: 'Manual'
    };
  }

  // 6. Generic Card or A/C detection
  const cardMatch = (acc + ' ' + sms).match(/card\s*([xX*]*\d{3,5})/i);
  if (cardMatch) {
    const lastDigits = cardMatch[1].replace(/[^0-9]/g, '');
    const bankName = sms.includes('sbi') ? 'SBI' : sms.includes('axis') ? 'Axis' : sms.includes('kotak') ? 'Kotak' : 'Bank';
    return {
      id: `card-${lastDigits}`,
      name: `${bankName} Card (${lastDigits})`,
      bank: bankName,
      type: 'card',
      identifier: lastDigits
    };
  }

  const acMatch = (acc + ' ' + sms).match(/(?:a\/c|acct|account)\s*(?:no\.?)?\s*([xX*]*\d{3,5})/i);
  if (acMatch) {
    const lastDigits = acMatch[1].replace(/[^0-9]/g, '');
    const bankName = sms.includes('sbi') ? 'SBI' : sms.includes('axis') ? 'Axis' : sms.includes('kotak') ? 'Kotak' : 'Bank';
    return {
      id: `ac-${lastDigits}`,
      name: `${bankName} (A/C ${lastDigits})`,
      bank: bankName,
      type: 'bank',
      identifier: lastDigits
    };
  }

  return {
    id: 'other-account',
    name: acc || 'Other Bank / Account',
    bank: 'Bank',
    type: 'other',
    identifier: 'Other'
  };
}

export function getAccountBreakdown(transactions: Transaction[]): AccountBreakdownItem[] {
  const map: Record<string, AccountBreakdownItem> = {};

  transactions.forEach(tx => {
    // Exclude self-transfers from outflow/inflow double counting if needed, or include them as transfers
    const isTransfer = tx.type === 'transfer' || tx.category === 'Self Transfer';
    const acc = getNormalizedAccount(tx);

    if (!map[acc.id]) {
      map[acc.id] = {
        id: acc.id,
        name: acc.name,
        bank: acc.bank,
        type: acc.type,
        identifier: acc.identifier,
        inflow: 0,
        outflow: 0,
        net: 0,
        count: 0
      };
    }

    map[acc.id].count++;
    if (!isTransfer) {
      if (tx.type === 'inflow') {
        map[acc.id].inflow += tx.amount;
      } else {
        map[acc.id].outflow += tx.amount;
      }
      map[acc.id].net = map[acc.id].inflow - map[acc.id].outflow;
    }
  });

  return Object.values(map).sort((a, b) => b.outflow - a.outflow);
}
