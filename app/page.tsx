'use client';

import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Smartphone,
  Send,
  RefreshCw,
  Search,
  Copy,
  Check,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  PieChart,
  Calendar,
  Sparkles,
  BarChart3,
  Clock,
  CalendarRange,
  ArrowLeftRight,
  CreditCard,
  Building2,
  Inbox,
  Pencil,
  FileText,
  Lock,
  Unlock,
  KeyRound,
  LogOut,
  Eye,
  EyeOff,
  User,
  Bell,
  BellRing,
  BellOff,
  Landmark,
  Download,
  CheckCheck,
  FileSpreadsheet,
  Printer
} from 'lucide-react';
import { Transaction, CashFlowStats, CategoryBudget, ReportingPeriod, MyAccount } from '@/lib/types';
import {
  getAccountBreakdown,
  getNormalizedAccount,
  normalizeMyAccount,
  getTransferDirection,
  AccountBreakdownItem
} from '@/lib/accounts';

const SAMPLE_SMS_TEMPLATES = [
  {
    label: 'Swiggy (Debit)',
    text: 'Sent Rs.480.00 from HDFC Bank A/C **1234 to SWIGGY on 26-NOV-26. Ref 433129841892. Avbl bal Rs. 38,500.00.'
  },
  {
    label: 'Self-Transfer (Own A/C)',
    text: 'INR 10,000.00 debited from A/C **1234 on 26-Nov-26 transfer to own a/c linked to VPA rajat@oksbi. UPI Ref 433156789123.'
  },
  {
    label: 'Salary Credit (Client)',
    text: 'HDFC Bank: Rs 85,000.00 credited to a/c **1234 on 01-Nov-26 by a/c linked to VPA client@upi. Ref 433198711002.'
  },
  {
    label: 'Blinkit (Debit)',
    text: 'Your A/C XXXXX12345 debited by Rs 740.00 on 26Nov26 transfer to VPA blinkit@icici (UPI Ref no 433199887766).'
  },
  {
    label: 'Amazon (Debit)',
    text: 'Dear Customer, Acct XX123 debited with INR 2,499.00 on 26-Nov-26. Info: VPS*AMAZON. Avbl Bal INR 42,100.00.'
  },
  {
    label: 'Uber (Debit)',
    text: 'Kotak Bank: Rs. 385.00 debited from A/C ...123 on 26-Nov-26. UPI Ref: 433156789012. Beneficiary: UBER.'
  }
];

export default function CashFlowApp() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<CashFlowStats | null>(null);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [myAccounts, setMyAccounts] = useState<MyAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'flow' | 'reconciliation' | 'accounts' | 'budgets' | 'simulator' | 'iphone-setup'>('flow');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('all');
  const [reconciliationAccount, setReconciliationAccount] = useState<string>('all');
  const [reconciledIds, setReconciledIds] = useState<string[]>([]);

  // 🏦 Account Opening Balances State
  const [openingBalances, setOpeningBalances] = useState<Record<string, number>>({});
  const [editingBalanceModal, setEditingBalanceModal] = useState<{
    accountId: string;
    accountName: string;
    currentAmount: number;
  } | null>(null);
  const [balanceInputVal, setBalanceInputVal] = useState<string>('');
  const [savingBalance, setSavingBalance] = useState<boolean>(false);
  const [statementBalanceInput, setStatementBalanceInput] = useState<string>('');

  // Exact Requested Filters: today | week | month | custom
  const [selectedPeriod, setSelectedPeriod] = useState<ReportingPeriod>('month');

  // Date Range State
  const [customFromDate, setCustomFromDate] = useState('2026-10-26');
  const [customToDate, setCustomToDate] = useState('2026-11-26');
  const [currentISTMonth, setCurrentISTMonth] = useState('2026-12');

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const past = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    setCustomToDate(today);
    setCustomFromDate(past);
    setCurrentISTMonth(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit'
      }).format(new Date())
    );

    try {
      const saved = localStorage.getItem('cfg_reconciled_tx_ids');
      if (saved) setReconciledIds(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleReconciled = (id: string) => {
    setReconciledIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try {
        localStorage.setItem('cfg_reconciled_tx_ids', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const activeBalanceMonth =
    selectedPeriod === 'custom' && customFromDate
      ? customFromDate.substring(0, 7)
      : currentISTMonth;

  const activeBalanceMonthLabel = (() => {
    const [yr, mo] = activeBalanceMonth.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (!yr || !mo || mo < 1 || mo > 12) return activeBalanceMonth;
    return `${months[mo - 1]} ${yr}`;
  })();

  const handleOpenEditBalance = (accountId: string, accountName: string) => {
    const current = openingBalances[accountId] || 0;
    setEditingBalanceModal({ accountId, accountName, currentAmount: current });
    setBalanceInputVal(current ? current.toString() : '');
  };

  const handleSaveOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBalanceModal) return;
    const num = parseFloat(balanceInputVal);
    if (isNaN(num)) return;

    try {
      setSavingBalance(true);
      const month = activeBalanceMonth;
      const res = await fetch('/api/balances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: editingBalanceModal.accountId,
          month,
          amount: num
        })
      });
      const data = await res.json();
      if (data.success) {
        setOpeningBalances(prev => ({ ...prev, [editingBalanceModal.accountId]: num }));
        setEditingBalanceModal(null);
      }
    } catch (err) {
      console.error('Failed to save opening balance:', err);
    } finally {
      setSavingBalance(false);
    }
  };

  // Search & Type Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'inflow' | 'outflow' | 'transfer'>('all');

  // New Account state
  const [newAccName, setNewAccName] = useState('');
  const [newAccIdentifier, setNewAccIdentifier] = useState('');

  // Simulator state
  const [simulatorSMS, setSimulatorSMS] = useState('');
  const [simulatorResult, setSimulatorResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);

  // Manual Add Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTx, setNewTx] = useState({
    amount: '',
    type: 'outflow' as 'inflow' | 'outflow' | 'transfer',
    merchant: '',
    category: 'Food & Dining',
    notes: ''
  });

  // Edit Modal state (rename merchant, add remarks)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editForm, setEditForm] = useState({
    merchant: '',
    category: 'Food & Dining',
    amount: '',
    notes: '',
    type: 'outflow' as 'inflow' | 'outflow' | 'transfer'
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // 🔐 Authentication State (Username & Password)
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  const [authUsername, setAuthUsername] = useState('Admin');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // 🔔 Web Push Notification State
  const [pushStatus, setPushStatus] = useState<'default' | 'granted' | 'denied' | 'unsupported'>('default');
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMessage, setPushMessage] = useState('');

  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fetchData = async (
    period: ReportingPeriod = selectedPeriod,
    fromD: string = customFromDate,
    toD: string = customToDate
  ) => {
    try {
      setLoading(true);
      let query = `period=${period}`;
      if (period === 'custom') {
        query += `&startDate=${fromD}&endDate=${toD}`;
      }

      // Fast single round-trip API call
      const res = await fetch(`/api/dashboard?${query}`);
      const data = await res.json();

      if (data.success) {
        setTransactions(data.transactions || []);
        setStats(data.stats || null);
        setBudgets(data.budgets || []);
        setMyAccounts(data.accounts || []);
        if (data.balances) setOpeningBalances(data.balances);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth');
        const data = await res.json();
        if (data.authenticated) {
          setIsAuthed(true);
        } else {
          setIsAuthed(false);
        }
      } catch {
        setIsAuthed(false);
      }
    };
    checkAuth();
  }, []);

  useEffect(() => {
    if (isAuthed) {
      fetchData(selectedPeriod, customFromDate, customToDate);
    }
  }, [selectedPeriod, isAuthed]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!authUsername.trim() || !authPassword.trim()) {
      setAuthError('Kripya Username aur Password dono enter karein');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsAuthed(true);
        setAuthPassword('');
      } else {
        setAuthError(data.error || 'Galat Username ya Password!');
      }
    } catch {
      setAuthError('Connection error, dobara try karein');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
      setIsAuthed(false);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
      if (Notification.permission === 'granted') {
        setPushStatus('granted');
        // Auto sync subscription with server in background
        navigator.serviceWorker.ready.then(async reg => {
          try {
            let sub = await reg.pushManager.getSubscription();
            if (!sub) {
              const keyRes = await fetch('/api/push');
              const keyData = await keyRes.json();
              if (keyData.publicKey) {
                const convertedKey = urlBase64ToUint8Array(keyData.publicKey);
                sub = await reg.pushManager.subscribe({
                  userVisibleOnly: true,
                  applicationServerKey: convertedKey
                });
              }
            }
            if (sub) {
              await fetch('/api/push', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(sub)
              });
            }
          } catch (e) {
            console.error('Silent push sync error:', e);
          }
        });
      } else if (Notification.permission === 'denied') {
        setPushStatus('denied');
      } else {
        setPushStatus('default');
      }
    } else {
      setPushStatus('unsupported');
    }
  }, []);

  const urlBase64ToUint8Array = (base64String: string) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const handleSubscribePush = async () => {
    try {
      setPushLoading(true);
      setPushMessage('');

      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        alert('Aapke browser par Web Push support nahi hai. iPhone par Safari mein pehle "Add to Home Screen" karein!');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushStatus('denied');
        alert('Notification permission allow nahi ki gayi. Browser settings mein jaakar notification on karein.');
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const keyRes = await fetch('/api/push');
      const keyData = await keyRes.json();
      const convertedKey = urlBase64ToUint8Array(keyData.publicKey);

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedKey
      });

      await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription)
      });

      setPushStatus('granted');
      setPushMessage('10 PM Night Alert Active ✅');
      setTimeout(() => setPushMessage(''), 4000);
    } catch (err: any) {
      console.error('Error subscribing to push:', err);
      alert('Notification enable error: ' + err.message);
    } finally {
      setPushLoading(false);
    }
  };

  const handleSendTestPush = async () => {
    try {
      setPushLoading(true);
      let res = await fetch('/api/push', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      let data = await res.json();

      // Auto self-heal: if server has no record of subscription, re-register and retry
      if (!data.success && (data.error?.toLowerCase().includes('no active push') || data.error?.toLowerCase().includes('subscription'))) {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const reg = await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            const keyRes = await fetch('/api/push');
            const keyData = await keyRes.json();
            const convertedKey = urlBase64ToUint8Array(keyData.publicKey);
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: convertedKey
            });
          }
          if (sub) {
            await fetch('/api/push', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(sub)
            });
            // Retry test send
            res = await fetch('/api/push', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            data = await res.json();
          }
        }
      }

      if (data.success) {
        setPushMessage('Push delivered! 🔔');
        setTimeout(() => setPushMessage(''), 3000);
      } else {
        alert('Push status: ' + (data.error || 'Failed'));
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setPushLoading(false);
    }
  };

  const handlePeriodChange = (period: ReportingPeriod) => {
    setSelectedPeriod(period);
  };

  const handleApplyCustomDates = () => {
    fetchData('custom', customFromDate, customToDate);
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccIdentifier.trim()) return;

    try {
      const res = await fetch('/api/my-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newAccName || 'My Bank/UPI',
          identifier: newAccIdentifier.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewAccName('');
        setNewAccIdentifier('');
        await fetchData(selectedPeriod, customFromDate, customToDate);
        alert('UPI / Account successfully add ho gaya!');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm('Yeh account/UPI ID delete karein?')) return;
    try {
      await fetch(`/api/my-accounts?id=${id}`, { method: 'DELETE' });
      await fetchData(selectedPeriod, customFromDate, customToDate);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTransfer = async (tx: Transaction) => {
    const isNowTransfer = tx.type !== 'transfer';
    try {
      await fetch('/api/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: tx.id,
          updates: {
            type: isNowTransfer ? 'transfer' : 'outflow',
            category: isNowTransfer ? 'Self Transfer' : 'Other Expenses'
          }
        })
      });
      await fetchData(selectedPeriod, customFromDate, customToDate);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setEditForm({
      merchant: tx.merchant,
      category: tx.category,
      amount: tx.amount.toString(),
      notes: tx.notes || '',
      type: tx.type
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    try {
      setSavingEdit(true);
      const res = await fetch('/api/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTx.id,
          updates: {
            merchant: editForm.merchant.trim(),
            category: editForm.category,
            amount: parseFloat(editForm.amount) || editingTx.amount,
            notes: editForm.notes.trim(),
            type: editForm.type
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        setEditingTx(null);
        await fetchData(selectedPeriod, customFromDate, customToDate);
      }
    } catch (err) {
      console.error('Error saving transaction updates:', err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSimulate = async (smsText: string) => {
    try {
      setSimulating(true);
      setSimulatorResult(null);
      const res = await fetch('/api/sms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'cf_secret_2026'
        },
        body: JSON.stringify({ text: smsText, sender: 'BANK-SMS' })
      });

      const data = await res.json();
      setSimulatorResult(data);
      if (data.success) {
        await fetchData(selectedPeriod, customFromDate, customToDate);
      }
    } catch (err: any) {
      setSimulatorResult({ success: false, error: err.message });
    } finally {
      setSimulating(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTx.amount || !newTx.merchant) return;

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTx)
      });
      const data = await res.json();
      if (data.success) {
        setShowAddModal(false);
        setNewTx({
          amount: '',
          type: 'outflow',
          merchant: '',
          category: 'Food & Dining',
          notes: ''
        });
        await fetchData(selectedPeriod, customFromDate, customToDate);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTx = async (id: string) => {
    if (!confirm('Transaction delete karein?')) return;
    try {
      const res = await fetch(`/api/transactions?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        await fetchData(selectedPeriod, customFromDate, customToDate);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const accountBreakdown = React.useMemo(() => getAccountBreakdown(transactions, myAccounts), [transactions, myAccounts]);

  const handleExportCSV = (accId = 'all') => {
    let filtered = transactions;
    if (accId !== 'all') {
      filtered = filtered.filter(t => getNormalizedAccount(t).id === accId);
    }
    const headers = ['Date', 'Bank Account', 'Payee / Description', 'Type', 'Debit (Rs)', 'Credit (Rs)', 'Category', 'UPI / Ref No', 'Remarks'];
    const rows = filtered.map(t => [
      `"${new Date(t.date).toLocaleString('en-IN')}"`,
      `"${getNormalizedAccount(t).name}"`,
      `"${t.merchant.replace(/"/g, '""')}"`,
      t.type.toUpperCase(),
      t.type === 'outflow' ? t.amount : 0,
      t.type === 'inflow' ? t.amount : 0,
      `"${t.category}"`,
      `"${t.reference || ''}"`,
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `Bank_Statement_Reconciliation_${accId}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredTransactions = transactions.filter(tx => {
    const normAcc = getNormalizedAccount(tx);
    const matchesSearch =
      tx.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.account && tx.account.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.reference && tx.reference.toLowerCase().includes(searchQuery.toLowerCase())) ||
      normAcc.name.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = filterType === 'all' || tx.type === filterType;
    const matchesAccount = selectedAccountFilter === 'all' || normAcc.id === selectedAccountFilter;

    return matchesSearch && matchesType && matchesAccount;
  });

  const formatCurrency = (amt: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amt);
  };

  // 🔒 Loading / Checking Auth State
  if (isAuthed === null) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-emerald-600 border-t-transparent mb-3" />
        <p className="text-xs text-slate-500 font-semibold">Security Vault Checking...</p>
      </div>
    );
  }

  // 🔒 LOGIN SCREEN (Username & Password)
  if (isAuthed === false) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center p-4 select-none">
        <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="h-14 w-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-inner">
              <Lock className="h-7 w-7 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">CashFlow Guard</h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Personal Financial Vault • Sign In</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Username</label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 text-slate-400">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Username"
                  value={authUsername}
                  onChange={e => {
                    setAuthUsername(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Password</label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Password"
                  value={authPassword}
                  onChange={e => {
                    setAuthPassword(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {authError && (
                <div className="mt-2 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl py-1.5 px-3 text-center">
                  {authError}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold py-3 rounded-xl text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              {authLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>Sign In to Dashboard</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>End-to-End Encrypted Session</span>
          </div>
        </div>
      </div>
    );
  }

  const inflow = stats?.totalInflow || 0;
  const outflow = stats?.totalOutflow || 0;
  const net = stats?.netCashFlow || 0;
  const transfers = stats?.totalTransfers || 0;
  const expensePercentage = inflow > 0 ? Math.min(100, Math.round((outflow / inflow) * 100)) : (outflow > 0 ? 100 : 0);
  const savingsPercentage = 100 - expensePercentage;

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-800 flex flex-col font-sans pb-24 md:pb-12">
      {/* 🌐 CLEAN AIRY HEADER */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs flex-shrink-0">
              <Wallet className="h-4.5 w-4.5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-slate-900 text-sm sm:text-base tracking-tight whitespace-nowrap">
                  CashFlow Guard
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live
                </span>
              </div>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {pushStatus === 'granted' ? (
              <button
                onClick={handleSendTestPush}
                disabled={pushLoading}
                title="10 PM Alert Active! Click to test push notification now."
                className="text-emerald-700 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/70 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <BellRing className="h-3.5 w-3.5 text-emerald-600" />
                <span className="hidden sm:inline">10 PM Active</span>
              </button>
            ) : (
              <button
                onClick={handleSubscribePush}
                disabled={pushLoading}
                title="Enable 10 PM Nightly Expense Push Notification"
                className="text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">{pushLoading ? 'Connecting...' : '10 PM Alert'}</span>
              </button>
            )}

            <button
              onClick={() => setShowAddModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shadow-xs transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Naya Add</span>
            </button>

            <button
              onClick={() => fetchData(selectedPeriod, customFromDate, customToDate)}
              title="Refresh"
              className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>

            <button
              onClick={handleLogout}
              title="Lock / Logout"
              className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition cursor-pointer"
            >
              <Lock className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* DESKTOP SINGLE-LINE TAB BAR */}
        <div className="hidden md:block border-t border-slate-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center gap-0.5 lg:gap-1">
            {[
              { id: 'flow', label: 'Cash Flow', icon: Wallet, activeColor: 'text-emerald-600 border-emerald-600' },
              { id: 'reconciliation', label: 'Bank Match & Reports', icon: Landmark, activeColor: 'text-indigo-600 border-indigo-600' },
              { id: 'accounts', label: 'My UPI & Accounts', icon: CreditCard, activeColor: 'text-sky-600 border-sky-600' },
              { id: 'budgets', label: 'Budget Limits', icon: ShieldAlert, activeColor: 'text-rose-600 border-rose-600' },
              { id: 'simulator', label: 'SMS Tester', icon: Sparkles, activeColor: 'text-amber-600 border-amber-500' },
              { id: 'iphone-setup', label: 'iPhone Setup', icon: Smartphone, activeColor: 'text-sky-600 border-sky-600' }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-2.5 lg:px-3.5 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 lg:gap-2 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? `${tab.activeColor} text-slate-900`
                      : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? '' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 📱 / 💻 MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-6 flex-1">
        {pushMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 border border-white/10">
            <BellRing className="h-4 w-4 text-emerald-400 animate-pulse" />
            <span>{pushMessage}</span>
          </div>
        )}

        {/* ⏱️ AIRY PERIOD & RANGE CONTROL STRIP */}
        {(activeTab === 'flow' || activeTab === 'reconciliation' || activeTab === 'budgets') && (
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] w-full md:w-auto">
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'This Week' },
                  { id: 'month', label: 'Current Month' }
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => handlePeriodChange(p.id as ReportingPeriod)}
                    className={`py-1.5 px-3.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                      selectedPeriod === p.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  onClick={() => handlePeriodChange('custom')}
                  className={`py-1.5 px-3.5 rounded-lg text-xs font-semibold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    selectedPeriod === 'custom'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  <span>Custom Date</span>
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs text-slate-500">
                <span className="font-medium text-slate-600 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{stats?.periodLabel}</span>
                </span>
                <span className="text-[11px] bg-white px-2.5 py-1 rounded-lg font-semibold text-slate-600 border border-slate-200/80 tabular-nums">
                  {stats?.transactionCount || 0} txns
                </span>
              </div>
            </div>

            {selectedPeriod === 'custom' && (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-2xs flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex items-center gap-2 flex-1">
                  <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">From</span>
                  <input
                    type="date"
                    value={customFromDate}
                    onChange={e => setCustomFromDate(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 flex-1 md:w-44"
                  />
                </div>
                <div className="flex items-center gap-2 flex-1">
                  <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">To</span>
                  <input
                    type="date"
                    value={customToDate}
                    onChange={e => setCustomToDate(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 flex-1 md:w-44"
                  />
                </div>
                <button
                  onClick={handleApplyCustomDates}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  Apply Range
                </button>
              </div>
            )}
          </div>
        )}
        {/* OVERSPENDING ALERT */}
        {selectedPeriod === 'month' && stats && stats.alerts.length > 0 && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start md:items-center space-x-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 flex-shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-900">
                  Dhyan dein! {stats.alerts.length} Categories mein budget limit cross hui hai:
                </h3>
                <p className="text-xs text-rose-700 mt-0.5">
                  {stats.alerts
                    .map(a => `${a.category} (${a.percentage}% used — ₹${a.spent} of ₹${a.limit})`)
                    .join(' • ')}
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('budgets')}
              className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 rounded-xl transition self-start md:self-auto shadow-xs whitespace-nowrap"
            >
              Limits Set Karein →
            </button>
          </div>
        )}

        {/* 📊 TAB 1: FLOW (HOME) */}
        {activeTab === 'flow' && (
          <div className="space-y-6">
            {/* 4 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Net Cash Flow */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/80 transition flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Net Bacha (Savings)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      net >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {inflow > 0 ? `${savingsPercentage}% Saved` : 'Clean Slate'}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={`text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums ${net >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                    {stats ? formatCurrency(stats.netCashFlow) : '₹0'}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Inflow minus outflow</p>
                </div>
                <div className="mt-4">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                    <div
                      className="bg-rose-500 h-full transition-all duration-500"
                      style={{ width: `${expensePercentage}%` }}
                    />
                    <div
                      className="bg-emerald-500 h-full transition-all duration-500"
                      style={{ width: `${Math.max(0, savingsPercentage)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Kul Aaya */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/80 transition flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Kul Aaya (Inflow)
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight tabular-nums">
                    {stats ? formatCurrency(stats.totalInflow) : '₹0'}
                  </div>
                  <p className="text-xs text-emerald-600 font-medium mt-1">Salary & client credits</p>
                </div>
                <div className="mt-4 text-[11px] text-slate-400">
                  {stats?.periodLabel}
                </div>
              </div>

              {/* Card 3: Kul Gaya */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/80 transition flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Kul Gaya (Outflow)
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <ArrowDownRight className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight tabular-nums">
                    {stats ? formatCurrency(stats.totalOutflow) : '₹0'}
                  </div>
                  <p className="text-xs text-rose-600 font-medium mt-1">{expensePercentage}% of income spent</p>
                </div>
                <div className="mt-4 text-[11px] text-slate-400 tabular-nums">
                  Daily Burn: <span className="font-semibold text-slate-600">{stats ? formatCurrency(stats.dailyBurnRate) : '₹0'}/day</span>
                </div>
              </div>

              {/* Card 4: Self Transfers */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/80 transition flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Self Transfers
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <ArrowLeftRight className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight tabular-nums">
                    {formatCurrency(transfers)}
                  </div>
                  <p className="text-xs text-sky-600 font-medium mt-1">Between Own Accounts</p>
                </div>
                <div className="mt-4 text-[11px] text-emerald-600 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Zero expense impact</span>
                </div>
              </div>
            </div>

            {/* 2-COLUMN WORKSPACE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Sidebar (4 cols) */}
              <div className="lg:col-span-4 space-y-5">
                {/* 🏦 Bank & Cards Widget */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-indigo-600" />
                      <span className="text-xs font-bold text-slate-900 tracking-tight">
                        Bank & Cards
                      </span>
                      <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
                        {activeBalanceMonthLabel}
                      </span>
                    </div>
                    <button
                      onClick={() => setActiveTab('reconciliation')}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer transition"
                    >
                      Match →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {accountBreakdown.map(acc => {
                      const isSelected = selectedAccountFilter === acc.id;
                      const hasOpening = openingBalances[acc.id] !== undefined;
                      const opBal = openingBalances[acc.id] || 0;
                      const currentBal = opBal + acc.inflow + acc.transferIn - acc.outflow - acc.transferOut;

                      return (
                        <div
                          key={acc.id}
                          className={`p-3.5 rounded-xl border transition space-y-2.5 ${
                            isSelected
                              ? 'bg-indigo-50/70 border-indigo-300 ring-2 ring-indigo-100'
                              : 'bg-slate-50/60 hover:bg-slate-50 border-slate-200/70'
                          }`}
                        >
                          <div
                            onClick={() => setSelectedAccountFilter(isSelected ? 'all' : acc.id)}
                            className="flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                  acc.type === 'card'
                                    ? 'bg-purple-50 text-purple-600'
                                    : acc.type === 'paylater'
                                    ? 'bg-amber-50 text-amber-600'
                                    : 'bg-indigo-50 text-indigo-600'
                                }`}
                              >
                                {acc.type === 'card' ? (
                                  <CreditCard className="h-4 w-4" />
                                ) : acc.type === 'paylater' ? (
                                  <Sparkles className="h-4 w-4" />
                                ) : (
                                  <Landmark className="h-4 w-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">{acc.name}</div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {acc.count} {acc.count === 1 ? 'txn' : 'txns'}
                                  {(acc.transferIn > 0 || acc.transferOut > 0) && ' • self-trf'}
                                </div>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0 tabular-nums">
                              {acc.inflow > 0 && (
                                <div className="text-[11px] font-semibold text-emerald-600">
                                  +{formatCurrency(acc.inflow)}
                                </div>
                              )}
                              <div className={`text-xs font-semibold ${acc.outflow > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                -{formatCurrency(acc.outflow)}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                            {hasOpening ? (
                              <>
                                <span className="text-slate-500 tabular-nums">
                                  Bal:{' '}
                                  <strong className={currentBal >= 0 ? 'text-slate-900 font-bold' : 'text-rose-600 font-bold'}>
                                    {formatCurrency(currentBal)}
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleOpenEditBalance(acc.id, acc.name);
                                  }}
                                  className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200/80 tabular-nums transition"
                                  title="Edit 1st of month Opening Balance"
                                >
                                  <span>Op {formatCurrency(opBal)}</span>
                                  <Pencil className="h-2.5 w-2.5 text-slate-400" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  handleOpenEditBalance(acc.id, acc.name);
                                }}
                                className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 flex items-center justify-between w-full cursor-pointer"
                              >
                                <span className="text-slate-400">1st {activeBalanceMonthLabel} bal</span>
                                <span className="text-indigo-600 font-semibold bg-white px-2 py-0.5 rounded-lg border border-indigo-200/70 hover:bg-indigo-50 transition">
                                  + Set Opening
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 📊 Category Budgets (Clean Compact Bars) */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <PieChart className="h-4 w-4 text-emerald-600" />
                      Category Budgets
                    </span>
                    <button
                      onClick={() => setActiveTab('budgets')}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    >
                      Edit →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {budgets.map(b => {
                      const spent = stats?.categorySpending[b.category] || 0;
                      const percent = Math.min(100, Math.round((spent / b.monthly_limit) * 100));
                      const isExceeded = spent > b.monthly_limit;
                      const isWarning = percent >= 80 && !isExceeded;

                      return (
                        <div key={b.category} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-medium text-slate-700">{b.category}</span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              <strong className={isExceeded ? 'text-rose-600' : isWarning ? 'text-amber-600' : 'text-slate-700'}>
                                {formatCurrency(spent)}
                              </strong>{' '}
                              / {formatCurrency(b.monthly_limit)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isExceeded ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 🛡️ Compact Whitelist Strip */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center flex-shrink-0">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        My Accounts ({myAccounts.length})
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        Self-transfer whitelist active
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('accounts')}
                    className="text-xs font-semibold text-sky-600 hover:text-sky-700 bg-sky-50/70 hover:bg-sky-50 px-3 py-1.5 rounded-xl transition cursor-pointer flex-shrink-0"
                  >
                    Manage →
                  </button>
                </div>
              </div>

              {/* Right Main Panel: Transactions History (8 cols) */}
              <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col overflow-hidden">
                {/* Clean Two-Part Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">Transactions History</h2>
                      <p className="text-xs text-slate-400 mt-0.5">Auto-detected SMS & UPI records</p>
                    </div>

                    <select
                      value={selectedAccountFilter}
                      onChange={e => setSelectedAccountFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-1.5 text-xs text-slate-700 font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer w-full sm:w-auto"
                    >
                      <option value="all">All Accounts ({transactions.length})</option>
                      {accountBreakdown.map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search merchant, notes, category..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 transition"
                      />
                    </div>

                    <div className="inline-flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
                      {[
                        { id: 'all', label: 'All', activeClass: 'text-slate-900' },
                        { id: 'inflow', label: 'Aaya', activeClass: 'text-emerald-700' },
                        { id: 'outflow', label: 'Gaya', activeClass: 'text-rose-700' },
                        { id: 'transfer', label: 'Transfer', activeClass: 'text-sky-700' }
                      ].map(f => (
                        <button
                          key={f.id}
                          onClick={() => setFilterType(f.id as any)}
                          className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                            filterType === f.id ? `bg-white ${f.activeClass} shadow-2xs` : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Filtered Account Banner */}
                {selectedAccountFilter !== 'all' && (
                  <div className="mx-5 sm:mx-6 mt-4 bg-indigo-50/70 border border-indigo-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Landmark className="h-4 w-4 text-indigo-600 flex-shrink-0" />
                      <span className="font-semibold text-indigo-950 truncate">
                        {accountBreakdown.find(a => a.id === selectedAccountFilter)?.name}
                      </span>
                      <span className="text-[11px] text-indigo-600 font-medium">
                        ({filteredTransactions.length} txns)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => {
                          setReconciliationAccount(selectedAccountFilter);
                          setActiveTab('reconciliation');
                        }}
                        className="text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 px-2.5 py-1 rounded-lg hover:bg-indigo-50 transition cursor-pointer"
                      >
                        Match Statement →
                      </button>
                      <button
                        onClick={() => setSelectedAccountFilter('all')}
                        className="text-xs font-semibold text-slate-400 hover:text-slate-700 px-1.5 cursor-pointer"
                        title="Clear filter"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}

                {/* Transactions List */}
                <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[600px]">
                  {loading && transactions.length === 0 ? (
                    <div className="p-6 space-y-3">
                      {[1, 2, 3, 4].map(i => (
                        <div key={i} className="flex items-center gap-3 p-2 rounded-xl animate-pulse">
                          <div className="h-10 w-10 rounded-xl bg-slate-100 flex-shrink-0" />
                          <div className="flex-1 space-y-2 min-w-0">
                            <div className="h-3.5 bg-slate-100 rounded w-1/3" />
                            <div className="h-2.5 bg-slate-50 rounded w-1/2" />
                          </div>
                          <div className="h-4 bg-slate-100 rounded w-16 flex-shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : filteredTransactions.length === 0 ? (
                    <div className="text-center py-20 px-6 space-y-4">
                      <div className="h-12 w-12 rounded-2xl bg-slate-50 border border-slate-200/80 text-emerald-600 flex items-center justify-center mx-auto">
                        <Inbox className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-900">Abhi koi transaction nahi hai</h4>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                          System clean aur ready hai. iPhone Shortcut setup karein ya test karne ke liye manual entry add karein.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2.5 pt-1">
                        <button
                          onClick={() => setActiveTab('iphone-setup')}
                          className="hidden md:flex bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition items-center gap-1.5 cursor-pointer"
                        >
                          <Smartphone className="h-3.5 w-3.5" />
                          <span>iPhone Setup</span>
                        </button>
                        <button
                          onClick={() => setShowAddModal(true)}
                          className="bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 transition cursor-pointer"
                        >
                          + Manual Entry
                        </button>
                      </div>
                    </div>
                  ) : (
                    filteredTransactions.map(tx => (
                      <div key={tx.id} className="group px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              tx.type === 'transfer'
                                ? 'bg-sky-50 text-sky-600'
                                : tx.type === 'inflow'
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {tx.type === 'transfer' ? (
                              <ArrowLeftRight className="h-4 w-4" />
                            ) : tx.type === 'inflow' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleOpenEdit(tx)}
                                className="text-left flex items-center gap-1.5 hover:text-emerald-700 transition cursor-pointer min-w-0"
                                title="Click to edit Name & Remark"
                              >
                                <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                                  {tx.merchant}
                                </span>
                              </button>
                              {tx.type === 'transfer' && (
                                <span className="text-[10px] bg-sky-50 text-sky-700 font-semibold px-2 py-0.5 rounded-full">
                                  Self Transfer
                                </span>
                              )}
                            </div>

                            {tx.notes && (
                              <div className="flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50/80 rounded-md px-1.5 py-0.5 w-fit">
                                <FileText className="h-3 w-3 text-amber-500 flex-shrink-0" />
                                <span className="truncate max-w-[200px] sm:max-w-xs">{tx.notes}</span>
                              </div>
                            )}

                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                              <span className="text-slate-600 font-medium">{tx.category}</span>
                              <span>•</span>
                              <button
                                onClick={() => setSelectedAccountFilter(getNormalizedAccount(tx).id)}
                                className="hover:underline text-indigo-600 font-medium cursor-pointer"
                                title="Click to filter by this account"
                              >
                                {getNormalizedAccount(tx).name}
                              </button>
                              <span>•</span>
                              <span>
                                {new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })},{' '}
                                {new Date(tx.date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span
                            className={`text-xs sm:text-sm font-bold tracking-tight tabular-nums ${
                              tx.type === 'transfer'
                                ? 'text-sky-600'
                                : tx.type === 'inflow'
                                ? 'text-emerald-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {tx.type === 'transfer' ? '⇄ ' : tx.type === 'inflow' ? '+' : '-'} {formatCurrency(tx.amount)}
                          </span>

                          <div className="flex items-center gap-0.5 sm:opacity-60 group-hover:opacity-100 transition">
                            <button
                              onClick={() => handleOpenEdit(tx)}
                              title="Edit Name, Remark & Category"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => handleToggleTransfer(tx)}
                              title={tx.type === 'transfer' ? 'Convert to Expense' : 'Mark as Self-Transfer'}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                tx.type === 'transfer'
                                  ? 'text-sky-600 bg-sky-50'
                                  : 'text-slate-400 hover:text-sky-600 hover:bg-sky-50'
                              }`}
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => handleDeleteTx(tx.id)}
                              className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 🏦 TAB: BANK STATEMENT RECONCILIATION */}
        {activeTab === 'reconciliation' && (
          <div className="space-y-6">
            {/* Header & Account Selector */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Landmark className="h-5 w-5 text-indigo-600" />
                    Bank Statement Reconciliation & Match
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Apne HDFC, ICICI, Credit Card aur Pay Later ke month-end bank statement se match karein aur line-by-line tick karte jayein.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handleExportCSV(reconciliationAccount)}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 shadow-2xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Export CSV (Excel)</span>
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-600" />
                    <span>Print Report</span>
                  </button>
                </div>
              </div>

              {/* Bank Account Selector Pills */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Select Account to Reconcile:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setReconciliationAccount('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      reconciliationAccount === 'all'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    All Accounts ({transactions.length})
                  </button>
                  {accountBreakdown.map(acc => {
                    const isSelected = reconciliationAccount === acc.id;
                    return (
                      <button
                        key={acc.id}
                        onClick={() => setReconciliationAccount(acc.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap border cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {acc.type === 'card' ? (
                          <CreditCard className={`h-3.5 w-3.5 ${isSelected ? 'text-white' : 'text-purple-600'}`} />
                        ) : acc.type === 'paylater' ? (
                          <Sparkles className={`h-3.5 w-3.5 ${isSelected ? 'text-white' : 'text-amber-500'}`} />
                        ) : (
                          <Landmark className={`h-3.5 w-3.5 ${isSelected ? 'text-white' : 'text-indigo-600'}`} />
                        )}
                        <span>{acc.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isSelected ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                          {acc.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* KPI & Formula Summary for Selected Bank */}
              {(() => {
                const isAll = reconciliationAccount === 'all';
                const selectedAcc = accountBreakdown.find(a => a.id === reconciliationAccount);
                const reconTxs = transactions.filter(t => isAll || getNormalizedAccount(t).id === reconciliationAccount);
                const reconInflow = reconTxs.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
                const reconOutflow = reconTxs.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);

                // For single-bank passbook accuracy, include self-transfers in/out of this account
                const reconTransferIn = !isAll
                  ? reconTxs
                      .filter(t => t.type === 'transfer' && getTransferDirection(t) === 'in')
                      .reduce((s, t) => s + t.amount, 0)
                  : 0;
                const reconTransferOut = !isAll
                  ? reconTxs
                      .filter(t => t.type === 'transfer' && getTransferDirection(t) === 'out')
                      .reduce((s, t) => s + t.amount, 0)
                  : 0;

                const totalAccountIn = reconInflow + reconTransferIn;
                const totalAccountOut = reconOutflow + reconTransferOut;
                const reconNet = totalAccountIn - totalAccountOut;

                // Opening Balance calculation
                const opBal = isAll
                  ? accountBreakdown.reduce((s, a) => s + (openingBalances[a.id] || 0), 0)
                  : (openingBalances[reconciliationAccount] || 0);
                const hasOpeningBal = isAll
                  ? accountBreakdown.some(a => openingBalances[a.id] !== undefined)
                  : (openingBalances[reconciliationAccount] !== undefined);

                const expectedClosingBal = opBal + reconNet;

                const stmtNum = parseFloat(statementBalanceInput);
                const hasEnteredStmt = !isNaN(stmtNum) && statementBalanceInput.trim() !== '';
                const diff = hasEnteredStmt ? (stmtNum - expectedClosingBal) : 0;
                const isExactMatch = hasEnteredStmt && Math.abs(diff) < 0.01;

                return (
                  <div className="space-y-5 pt-2">
                    {/* Quick Opening Balance Cards when viewing All Accounts */}
                    {isAll && accountBreakdown.length > 0 && (
                      <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <Landmark className="h-4 w-4 text-indigo-600" />
                            1st {activeBalanceMonthLabel} Opening Balances
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Har bank / card ka starting balance yahan set karein
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {accountBreakdown.map(acc => {
                            const hasAccOp = openingBalances[acc.id] !== undefined;
                            const accOp = openingBalances[acc.id] || 0;
                            const accClosing = accOp + acc.inflow + acc.transferIn - acc.outflow - acc.transferOut;

                            return (
                              <div
                                key={acc.id}
                                className="bg-white border border-slate-200/80 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-900 truncate">{acc.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditBalance(acc.id, acc.name)}
                                    className="text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200/70 cursor-pointer flex-shrink-0 transition"
                                  >
                                    {hasAccOp ? 'Edit' : '+ Set'}
                                  </button>
                                </div>
                                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100 tabular-nums">
                                  <span className="text-slate-400">
                                    Op <strong className="text-slate-700">{formatCurrency(accOp)}</strong>
                                  </span>
                                  <span className="text-indigo-600 font-semibold">
                                    Cur {formatCurrency(accClosing)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Clean Dark Fintech Formula Strip */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 text-white shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap text-xs font-semibold tabular-nums">
                          <span className="flex items-center gap-1.5 text-slate-200 bg-white/10 px-2.5 py-1.5 rounded-lg">
                            <Landmark className="h-3.5 w-3.5 text-indigo-300" />
                            Opening: {formatCurrency(opBal)}
                          </span>
                          <span className="text-slate-500">+</span>
                          <span className="text-emerald-300 bg-emerald-500/15 px-2.5 py-1.5 rounded-lg">
                            Inflow: {formatCurrency(totalAccountIn)}
                          </span>
                          <span className="text-slate-500">-</span>
                          <span className="text-rose-300 bg-rose-500/15 px-2.5 py-1.5 rounded-lg">
                            Outflow: {formatCurrency(totalAccountOut)}
                          </span>
                          <span className="text-slate-500">=</span>
                          <span className="text-white bg-indigo-600 px-3 py-1.5 rounded-lg font-bold">
                            Expected: {formatCurrency(expectedClosingBal)}
                          </span>
                        </div>

                        {!isAll && selectedAcc && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditBalance(selectedAcc.id, selectedAcc.name)}
                            className="bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto"
                          >
                            <Pencil className="h-3 w-3 text-indigo-300" />
                            <span>{hasOpeningBal ? 'Edit Opening Bal' : '+ Set Opening Bal'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* KPI Cards Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                            1st {activeBalanceMonthLabel} Opening
                          </span>
                          {!isAll && selectedAcc && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditBalance(selectedAcc.id, selectedAcc.name)}
                              className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <Pencil className="h-2.5 w-2.5" /> Edit
                            </button>
                          )}
                        </div>
                        <span className="text-lg font-bold text-slate-900 mt-1.5 block tabular-nums">
                          {formatCurrency(opBal)}
                        </span>
                        <span className="text-[11px] text-slate-400 mt-0.5 block">
                          {hasOpeningBal ? 'Starting balance' : 'Not set yet'}
                        </span>
                      </div>

                      <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                        <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider block">Total Credited</span>
                        <span className="text-lg font-bold text-emerald-700 mt-1.5 block tabular-nums">+{formatCurrency(totalAccountIn)}</span>
                        <span className="text-[11px] text-emerald-600/80 mt-0.5 block">
                          {reconTransferIn > 0 ? `Incl. ${formatCurrency(reconTransferIn)} self-trf` : 'Credited to account'}
                        </span>
                      </div>

                      <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200/60">
                        <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider block">Total Debited</span>
                        <span className="text-lg font-bold text-rose-700 mt-1.5 block tabular-nums">-{formatCurrency(totalAccountOut)}</span>
                        <span className="text-[11px] text-rose-600/80 mt-0.5 block">
                          {reconTransferOut > 0 ? `Incl. ${formatCurrency(reconTransferOut)} self-trf` : 'Debited from account'}
                        </span>
                      </div>

                      <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/70">
                        <span className="text-[11px] font-semibold text-indigo-800 uppercase tracking-wider block">
                          Expected Closing
                        </span>
                        <span className={`text-lg font-bold mt-1.5 block tabular-nums ${expectedClosingBal >= 0 ? 'text-indigo-900' : 'text-rose-700'}`}>
                          {formatCurrency(expectedClosingBal)}
                        </span>
                        <span className="text-[11px] text-indigo-600/80 mt-0.5 block">
                          Opening + Inflow - Outflow
                        </span>
                      </div>
                    </div>

                    {/* Interactive NetBanking Statement Matcher Box */}
                    <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <CheckCheck className="h-4 w-4 text-indigo-600" />
                            NetBanking Statement Match Verifier
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Apne Bank App me dikh raha current balance enter karke zero-difference verify karein:
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs">₹</span>
                            <input
                              type="number"
                              step="any"
                              placeholder="Enter Bank Bal"
                              value={statementBalanceInput}
                              onChange={e => setStatementBalanceInput(e.target.value)}
                              className="bg-white border border-slate-200 rounded-xl py-2 pl-7 pr-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 w-44 tabular-nums shadow-2xs"
                            />
                          </div>
                          {statementBalanceInput && (
                            <button
                              type="button"
                              onClick={() => setStatementBalanceInput('')}
                              className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      {hasEnteredStmt && (
                        <div
                          className={`p-3 rounded-xl border flex items-center justify-between flex-wrap gap-2 text-xs font-medium ${
                            isExactMatch
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {isExactMatch ? (
                              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 flex-shrink-0" />
                            ) : (
                              <AlertTriangle className="h-4.5 w-4.5 text-amber-600 flex-shrink-0" />
                            )}
                            <div>
                              {isExactMatch ? (
                                <span><strong>100% Reconciled! Perfect Match!</strong> CashFlow balance bank statement se exact match karta hai (₹0.00 difference).</span>
                              ) : (
                                <span>
                                  <strong>Difference: {formatCurrency(Math.abs(diff))}</strong>
                                  {diff > 0 ? ' (Bank statement has more funds)' : ' (Bank statement has less funds)'}.
                                  Koi bank charges ya missing SMS check karein.
                                </span>
                              )}
                            </div>
                          </div>

                          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-white border border-current/20 tabular-nums">
                            Stmt: {formatCurrency(stmtNum)} vs Exp: {formatCurrency(expectedClosingBal)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Reconciliation Statement Table */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <CheckCheck className="h-4 w-4 text-emerald-600" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                    Line-By-Line Statement Match Table
                  </h3>
                </div>
                <span className="text-xs text-slate-400">
                  Tip: Checkbox tick karein jab aap bank statement se entry match kar lein
                </span>
              </div>

              {(() => {
                const reconTxs = transactions.filter(t => reconciliationAccount === 'all' || getNormalizedAccount(t).id === reconciliationAccount);

                if (reconTxs.length === 0) {
                  return (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      Is account ke liye koi transaction record nahi mili.
                    </div>
                  );
                }

                return (
                  <div className="divide-y divide-slate-100">
                    {reconTxs.map(tx => {
                      const isVerified = reconciledIds.includes(tx.id);
                      const normAcc = getNormalizedAccount(tx);

                      return (
                        <div
                          key={tx.id}
                          className={`py-3 px-2 rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isVerified ? 'bg-emerald-50/40 hover:bg-emerald-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start space-x-3 min-w-0">
                            {/* Verification Checkbox */}
                            <button
                              onClick={() => toggleReconciled(tx.id)}
                              className={`mt-1 h-5 w-5 rounded-md border flex items-center justify-center transition flex-shrink-0 cursor-pointer ${
                                isVerified
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                                  : 'bg-white border-slate-300 hover:border-slate-400 text-transparent'
                              }`}
                              title={isVerified ? 'Matched! Click to unmark' : 'Click to mark as verified with bank statement'}
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </button>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  onClick={() => handleOpenEdit(tx)}
                                  className="text-left group flex items-center gap-1 hover:text-emerald-700 transition"
                                  title="Edit Name & Remarks"
                                >
                                  <span className={`text-xs sm:text-sm font-bold truncate ${isVerified ? 'text-slate-900 line-through opacity-70' : 'text-slate-900'}`}>
                                    {tx.merchant}
                                  </span>
                                  <Pencil className="h-3 w-3 text-slate-300 group-hover:text-emerald-600 flex-shrink-0" />
                                </button>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {normAcc.name}
                                </span>
                                {tx.type === 'transfer' && (
                                  <span className="text-[10px] bg-sky-100 text-sky-800 font-bold px-2 py-0.5 rounded-full">
                                    Self Transfer
                                  </span>
                                )}
                              </div>

                              {tx.notes && (
                                <div className="text-[11px] text-amber-800 font-medium bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.5 mt-1 w-fit">
                                  Remark: {tx.notes}
                                </div>
                              )}

                              <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap mt-1">
                                <span>{new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, {new Date(tx.date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                                <span>• {tx.category}</span>
                                {tx.reference && (
                                  <span className="font-mono bg-slate-100 px-1 rounded text-slate-600 text-[10px]">
                                    Ref: {tx.reference}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 pt-1 sm:pt-0 pl-8 sm:pl-0">
                            <div className="text-right">
                              <span
                                className={`text-sm sm:text-base font-bold ${
                                  tx.type === 'inflow'
                                    ? 'text-emerald-600'
                                    : 'text-rose-600'
                                }`}
                              >
                                {tx.type === 'inflow' ? '+ ' : '- '}{formatCurrency(tx.amount)}
                              </span>
                              <span className="text-[10px] text-slate-400 block uppercase font-mono">
                                {tx.type === 'inflow' ? 'CR (Credited)' : 'DR (Debited)'}
                              </span>
                            </div>

                            <button
                              onClick={() => toggleReconciled(tx.id)}
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                                isVerified
                                  ? 'bg-emerald-100/70 border-emerald-300 text-emerald-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {isVerified ? 'Matched ✓' : 'Verify'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* 💳 TAB 2: MY ACCOUNTS & UPI */}
        {activeTab === 'accounts' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-indigo-600" />
                My Bank Accounts & UPI IDs (Self-Transfer Whitelist)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Yahan aapke saare personal Bank Accounts, Credit Cards aur UPI IDs whitelisted hain. Jab bhi aap in accounts ke beech paise transfer karenge ya credit card bill pay karenge, system <strong>100% automatically</strong> usko <strong>Self-Transfer</strong> pehchanega — <strong>na to Expense (Kul Gaya) mein add hoga aur na hi Income (Kul Aaya) count hoga!</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form onSubmit={handleAddAccount} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-800 block">Naya Account / UPI ID Add Karein:</span>
                <div>
                  <label className="text-[11px] text-slate-500 font-semibold block mb-1">Account Ka Naam</label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC Primary, ICICI Savings, SBI UPI"
                    value={newAccName}
                    onChange={e => setNewAccName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 font-medium focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 font-semibold block mb-1">UPI ID ya A/C Number (Last digits)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. rajat@okhdfcbank ya 9754"
                    value={newAccIdentifier}
                    onChange={e => setNewAccIdentifier(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg text-xs shadow-xs transition cursor-pointer"
                >
                  + Add To Whitelist
                </button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Active Whitelisted Accounts ({myAccounts.length}):</span>
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    🛡️ Auto Self-Transfer Active
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {myAccounts.length === 0 ? (
                    <p className="p-4 text-xs text-slate-400 text-center">Abhi koi account add nahi hai. Upar se add karein!</p>
                  ) : (
                    myAccounts.map(acc => {
                      const isCard = acc.identifier.includes('3587') || acc.name.toLowerCase().includes('card');
                      const isPayLater = acc.identifier.toLowerCase().includes('axio') || acc.name.toLowerCase().includes('pay later');
                      const normAcc = normalizeMyAccount(acc);
                      const hasOpening = normAcc ? openingBalances[normAcc.id] !== undefined : false;
                      const opBal = normAcc ? openingBalances[normAcc.id] || 0 : 0;

                      return (
                        <div key={acc.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50 text-xs transition gap-2">
                          <div className="flex items-center space-x-3 min-w-0">
                            {isCard ? (
                              <CreditCard className="h-5 w-5 text-purple-600 flex-shrink-0" />
                            ) : isPayLater ? (
                              <Sparkles className="h-5 w-5 text-amber-500 flex-shrink-0" />
                            ) : (
                              <Landmark className="h-5 w-5 text-indigo-600 flex-shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-900 truncate">{acc.name}</span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                  {isCard ? 'Card' : isPayLater ? 'PayLater' : 'Bank/UPI'}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                                Identifier: {acc.identifier}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {normAcc && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditBalance(normAcc.id, normAcc.name)}
                                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                                  hasOpening
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                                }`}
                                title={`Set 1st ${activeBalanceMonthLabel} Opening Balance`}
                              >
                                {hasOpening ? `Op (${activeBalanceMonthLabel}): ${formatCurrency(opBal)} ✏️` : `+ Set ${activeBalanceMonthLabel} Bal`}
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteAccount(acc.id)}
                              className="text-slate-300 hover:text-rose-600 p-1.5 rounded-lg transition cursor-pointer flex-shrink-0"
                              title="Remove from Whitelist"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 🛡️ TAB 3: KHARCH CONTROL & BUDGETS */}
        {activeTab === 'budgets' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-emerald-600" />
                Monthly Expense Limits (Targets)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Har category ka monthly target set karein. 80% reach hone par system warning alert dega.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {budgets.map((b, idx) => {
                const spent = stats?.categorySpending[b.category] || 0;
                const percent = Math.min(100, Math.round((spent / b.monthly_limit) * 100));
                const isExceeded = spent > b.monthly_limit;

                return (
                  <div key={b.category} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs sm:text-sm font-bold text-slate-900">{b.category}</span>
                        <p className="text-[11px] text-slate-500">
                          Kharch: <strong className={isExceeded ? 'text-rose-600' : 'text-slate-800'}>{formatCurrency(spent)}</strong> ({percent}%)
                        </p>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs text-slate-500 font-semibold">₹</span>
                        <input
                          type="number"
                          value={b.monthly_limit}
                          onChange={e => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...budgets];
                            updated[idx].monthly_limit = val;
                            setBudgets(updated);
                          }}
                          className="w-24 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isExceeded ? 'bg-rose-500' : percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={async () => {
                  await fetch('/api/budgets', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ budgets })
                  });
                  await fetchData(selectedPeriod, customFromDate, customToDate);
                  alert('Limits successfully save ho gayi hain!');
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs sm:text-sm shadow-xs transition"
              >
                Save All Limits
              </button>
            </div>
          </div>
        )}

        {/* 🧪 TAB 4: SMS TESTER */}
        {activeTab === 'simulator' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                Bank SMS Parser Tester
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Bank ya UPI SMS paste karke live test karein (Self Transfer bhi test kar sakte hain).
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-500 font-bold uppercase">Quick Samples:</span>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_SMS_TEMPLATES.map((sample, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setSimulatorSMS(sample.text);
                      handleSimulate(sample.text);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-semibold border border-slate-200"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={4}
              placeholder="Bank transaction SMS yahan paste karein..."
              value={simulatorSMS}
              onChange={e => setSimulatorSMS(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 font-mono"
            />

            <button
              disabled={!simulatorSMS.trim() || simulating}
              onClick={() => handleSimulate(simulatorSMS)}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-xs"
            >
              <Send className="h-4 w-4" />
              <span>{simulating ? 'Analyzing...' : 'Parse & Add to Flow'}</span>
            </button>

            {simulatorResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  simulatorResult.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5 text-xs">
                  {simulatorResult.success ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>Parsed & Added Successfully!</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                      <span>Parse Error</span>
                    </>
                  )}
                </div>
                <pre className="p-3 bg-white rounded-lg text-slate-700 font-mono text-[11px] border border-slate-200 overflow-x-auto">
                  {JSON.stringify(simulatorResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 📱 TAB 5: IPHONE SETUP GUIDE */}
        {activeTab === 'iphone-setup' && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-sky-600" />
                iPhone Shortcuts Automation Setup
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                2 minute mein setup karein taaki har bank SMS aate hi background mein live sync ho jaye.
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-bold text-slate-900">1. Shortcuts App kholiye</span>
              <p className="text-xs text-slate-600">
                iPhone par <strong>Shortcuts</strong> App kholiye ➔ <strong>Automation</strong> tab ➔ <strong>New Automation (+)</strong>
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-bold text-slate-900">2. Trigger: Message</span>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
                <p>• <strong>Message Contains:</strong> <code className="bg-white px-1.5 py-0.5 rounded text-emerald-700 font-bold border border-slate-200">debited, credited, spent, received, A/C, INR, Rs</code></p>
                <p>• <strong>Run Immediately:</strong> Select karein (Don&apos;t ask before running)</p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-bold text-slate-900">3. Action: Get Contents of URL</span>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Webhook URL</span>
                  <div className="flex items-center space-x-2 mt-1">
                    <input
                      readOnly
                      value={typeof window !== 'undefined' ? `${window.location.origin}/api/sms` : 'https://your-domain.vercel.app/api/sms'}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs font-mono text-emerald-700 font-bold"
                    />
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/api/sms`;
                        navigator.clipboard.writeText(url);
                        setCopiedUrl(true);
                        setTimeout(() => setCopiedUrl(false), 2000);
                      }}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 flex items-center gap-1 font-semibold"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>Copy</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Method</span>
                    <p className="bg-white p-2 rounded-lg border border-slate-200 text-xs font-bold font-mono text-center">POST</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Header (x-api-key)</span>
                    <div className="flex items-center space-x-1.5 mt-1">
                      <input
                        readOnly
                        value="cf_secret_2026"
                        className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs font-mono text-slate-800 font-bold"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText('cf_secret_2026');
                          setCopiedKey(true);
                          setTimeout(() => setCopiedKey(false), 2000);
                        }}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-700"
                      >
                        {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Request Body (JSON)</span>
                  <pre className="mt-1 p-2.5 bg-white rounded-lg border border-slate-200 text-xs font-mono text-slate-800">
{`{
  "text": "Shortcut Input",
  "sender": "Sender"
}`}
                  </pre>
                </div>
              </div>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center space-x-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <span>Setup complete! Har bank transaction SMS yahan live auto-sync hoga.</span>
            </div>
          </div>
        )}
      </main>

      {/* 📱 NATIVE iOS STYLE FIXED BOTTOM NAVIGATION BAR (MOBILE ONLY) */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-slate-200/90 z-40 shadow-lg md:hidden">
        <div className="max-w-lg mx-auto px-2 h-16 flex items-center justify-around">
          <button
            onClick={() => setActiveTab('flow')}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
              activeTab === 'flow' ? 'text-emerald-600 font-bold' : 'text-slate-400 font-medium'
            }`}
          >
            <Wallet className="h-5 w-5" />
            <span className="text-[10px] mt-1">Cash Flow</span>
          </button>

          <button
            onClick={() => setActiveTab('reconciliation')}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
              activeTab === 'reconciliation' ? 'text-indigo-600 font-bold' : 'text-slate-400 font-medium'
            }`}
          >
            <Landmark className="h-5 w-5" />
            <span className="text-[10px] mt-1">Bank Match</span>
          </button>

          <button
            onClick={() => setActiveTab('accounts')}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
              activeTab === 'accounts' ? 'text-emerald-600 font-bold' : 'text-slate-400 font-medium'
            }`}
          >
            <CreditCard className="h-5 w-5" />
            <span className="text-[10px] mt-1">My UPI/A/C</span>
          </button>

          <button
            onClick={() => setActiveTab('budgets')}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
              activeTab === 'budgets' ? 'text-emerald-600 font-bold' : 'text-slate-400 font-medium'
            }`}
          >
            <ShieldAlert className="h-5 w-5" />
            <span className="text-[10px] mt-1">Limits</span>
          </button>
        </div>
      </nav>

      {/* MANUAL ENTRY MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl animate-in slide-in-from-bottom-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900">Naya Transaction Add Karein</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddManual} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewTx({ ...newTx, type: 'outflow' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      newTx.type === 'outflow'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Kharch
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTx({ ...newTx, type: 'inflow' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      newTx.type === 'inflow'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Income
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTx({ ...newTx, type: 'transfer' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      newTx.type === 'transfer'
                        ? 'bg-sky-50 border-sky-300 text-sky-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Self Transfer
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 500"
                  value={newTx.amount}
                  onChange={e => setNewTx({ ...newTx, amount: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">Merchant / Recipient</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Swiggy, SBI Savings, Client"
                  value={newTx.merchant}
                  onChange={e => setNewTx({ ...newTx, merchant: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">Category</label>
                <select
                  value={newTx.category}
                  onChange={e => setNewTx({ ...newTx, category: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                >
                  <option value="Food & Dining">Food & Dining</option>
                  <option value="Groceries">Groceries</option>
                  <option value="Travel & Fuel">Travel & Fuel</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Bills & Utilities">Bills & Utilities</option>
                  <option value="Entertainment & Subs">Entertainment & Subs</option>
                  <option value="Health & Medical">Health & Medical</option>
                  <option value="Investments & Savings">Investments & Savings</option>
                  <option value="Salary & Income">Salary & Income</option>
                  <option value="Self Transfer">Self Transfer</option>
                  <option value="Other Expenses">Other Expenses</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-2 rounded-xl text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-xs transition"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✏️ EDIT TRANSACTION MODAL (Rename Merchant, Add Remarks, Recategorize) */}
      {editingTx && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl animate-in slide-in-from-bottom-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Pencil className="h-4 w-4 text-emerald-600" />
                  Transaction Details Update
                </h3>
                <p className="text-[11px] text-slate-500">Name aur remark add karein taaki month-end reporting clear rahe.</p>
              </div>
              <button
                onClick={() => setEditingTx(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, type: 'outflow' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      editForm.type === 'outflow'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Kharch (Outflow)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, type: 'inflow' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      editForm.type === 'inflow'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Aaya (Income)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, type: 'transfer', category: 'Self Transfer' })}
                    className={`py-2 rounded-xl text-xs font-bold border transition text-center ${
                      editForm.type === 'transfer'
                        ? 'bg-sky-50 border-sky-300 text-sky-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Self Transfer
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                  Kisko bheje / Kis se aaye (Name)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ankit Gupta, Ramesh Client, Swiggy, Office Wifi"
                  value={editForm.merchant}
                  onChange={e => setEditForm({ ...editForm, merchant: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                  Remark / Notes (Kyun diye / Kis project ke hain)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Website advance 50%, Team lunch, Diwali bonus, Bike fuel"
                  value={editForm.notes}
                  onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editForm.amount}
                    onChange={e => setEditForm({ ...editForm, amount: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500 block mb-1">Category</label>
                  <select
                    value={editForm.category}
                    onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Food & Dining">Food & Dining</option>
                    <option value="Groceries">Groceries</option>
                    <option value="Travel & Fuel">Travel & Fuel</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Bills & Utilities">Bills & Utilities</option>
                    <option value="Entertainment & Subs">Entertainment & Subs</option>
                    <option value="Health & Medical">Health & Medical</option>
                    <option value="Investments & Savings">Investments & Savings</option>
                    <option value="Salary & Income">Salary & Income</option>
                    <option value="Self Transfer">Self Transfer</option>
                    <option value="Other Expenses">Other Expenses</option>
                  </select>
                </div>
              </div>

              {editingTx.raw_sms && (
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Original SMS</span>
                  <p className="text-[10px] text-slate-500 font-mono leading-tight whitespace-pre-wrap line-clamp-2">
                    {editingTx.raw_sms}
                  </p>
                </div>
              )}

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-3.5 py-2 rounded-xl text-xs text-slate-500 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                >
                  {savingEdit ? 'Saving...' : 'Update Karein'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🏦 Opening Balance Edit Modal */}
      {editingBalanceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-indigo-600" />
                  Set 1st {activeBalanceMonthLabel} Opening Balance
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  {editingBalanceModal.accountName}
                </p>
              </div>
              <button
                onClick={() => setEditingBalanceModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveOpeningBalance} className="space-y-4">
              <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-900 space-y-1">
                <p className="font-semibold">💡 Bank Statement Match Formula:</p>
                <p className="text-[11px] text-indigo-700 font-mono font-bold">
                  Opening Bal + Inflows (+Cr) - Outflows (-Dr) = Expected Balance
                </p>
                <p className="text-[11px] text-slate-600 pt-1">
                  Month ke 1st day (1st {activeBalanceMonthLabel}) ko aapke is account me kitne paise the, wo enter karein. Uske baad closing balance aapke NetBanking statement se exact match karega.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  1st {activeBalanceMonthLabel} Opening Balance (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                  <input
                    type="number"
                    step="any"
                    required
                    autoFocus
                    placeholder="e.g. 40000"
                    value={balanceInputVal}
                    onChange={e => setBalanceInputVal(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-8 pr-3 text-sm text-slate-900 font-bold focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBalanceModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBalance}
                  className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingBalance ? 'Saving...' : 'Save Opening Balance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
