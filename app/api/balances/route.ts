import { NextRequest, NextResponse } from 'next/server';
import { getOpeningBalances, setOpeningBalance, getCurrentISTMonth } from '@/lib/db';
import { isAuthenticated } from '@/lib/auth';

export async function GET(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const month = searchParams.get('month') || undefined;
    const balances = await getOpeningBalances(month);
    return NextResponse.json({ success: true, balances });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { accountId, month, amount } = body;

    if (!accountId || amount === undefined || isNaN(Number(amount))) {
      return NextResponse.json(
        { success: false, error: 'accountId and valid numeric amount are required' },
        { status: 400 }
      );
    }

    const currentMonth = month || getCurrentISTMonth();
    const saved = await setOpeningBalance(accountId, currentMonth, Number(amount));

    return NextResponse.json({
      success: true,
      message: 'Opening balance saved successfully',
      data: { accountId, month: currentMonth, amount: Number(amount) }
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
