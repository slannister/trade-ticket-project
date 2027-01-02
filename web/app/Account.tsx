'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, type User } from './api';
import css from './Member.module.css';

type Props = {
  user: User | null;
  onUser: (user: User | null, token?: string) => void;
  en: boolean;
  view: 'account' | 'messages';
  resetToken?: string;
};

type Inquiry = {
  id: string;
  sender_id: string | null;
  sender_contact: string;
  listing: {title: string} | null;
  message: string;
  read: boolean;
  created_at: string;
};

function Inbox({user, en}: {user: User; en: boolean}) {
  const [threads, setThreads] = useState<Inquiry[]>();
  const [thread, setThread] = useState<Inquiry>();
  const [replies, setReplies] = useState<Inquiry[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const t = (zh: string, english: string) => en ? english : zh;

  useEffect(() => {
    const request = new AbortController();
    const {signal} = request;
    setError('');
    async function read() {
      if (thread) {
        const path = '/inquiries/' + encodeURIComponent(thread.id);
        const data = await api<{inquiries: Inquiry[]}>(path + '/replies', {signal});
        if (signal.aborted) return;
        setReplies(data.inquiries);
        await api(path + '/read', {method: 'PUT', signal});
      } else {
        const data = await api<{inquiries: Inquiry[]}>('/inquiries', {signal});
        if (!signal.aborted) setThreads(data.inquiries);
      }
    }
    read().catch(e => { if (!signal.aborted) setError(e.message); });
    return () => request.abort();
  }, [thread, refresh]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = String(new FormData(form).get('message') || '').trim();
    if (!thread || !message || busy) return;
    setBusy(true);
    setError('');
    try {
      const {reply} = await api<{reply: Inquiry}>('/inquiries/' + encodeURIComponent(thread.id) + '/reply', {
        method: 'POST', body: JSON.stringify({message}),
      });
      setReplies(previous => [...(previous || []), reply]);
      form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('回覆失敗', 'Could not reply'));
    } finally {
      setBusy(false);
    }
  }

  const messages = thread ? replies : threads;
  return <section className={css.panel}>
    <div className={css.bar}>
      {thread ? <button type="button" disabled={busy} onClick={() => setThread(undefined)}>← {t('所有對話','Inbox')}</button>
        : <strong>{t('所有對話','Inbox')}</strong>}
      <button type="button" disabled={busy} onClick={() => setRefresh(n => n+1)}>{t('重新整理','Refresh')}</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!messages && !error && <p role="status">{t('讀取中…','Loading…')}</p>}
    {!thread && threads?.length === 0 && <p>{t('還沒有與票券相關的對話。','No conversations yet.')}</p>}
    {!thread && threads?.map(item => <button className={css.thread} key={item.id} type="button"
      onClick={() => { setReplies(undefined); setThread(item); }}>
      <strong>{item.listing?.title} {!item.read && item.sender_id !== user.id && t('・未讀',' · New')}</strong>
      <span>{item.message}</span>
      <small>{item.sender_contact} · {item.created_at?.slice(0, 10)}</small>
    </button>)}
    {thread && <>
      <strong>{thread.listing?.title}</strong>
      {[thread, ...(replies || [])].map(item => <article key={item.id} className={css.bubble} data-own={item.sender_id === user.id}>
        <small>{item.sender_id === user.id ? t('我','Me') : item.sender_contact} · {item.created_at?.slice(0,16).replace('T',' ')}</small>
        <p>{item.message}</p>
      </article>)}
      <form className={css.form} onSubmit={send}>
        <label>{t('回覆','Reply')}<textarea rows={3} name="message" required maxLength={2000} /></label>
        <button disabled={busy || !replies} className={css.primary}>{t('送出回覆','Send reply')}</button>
      </form>
    </>}
  </section>;
}

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'profile' | 'password';

export function Account({user, onUser, en, view, resetToken}: Props) {
  const [mode, setMode] = useState<Mode>(resetToken ? 'reset' : user ? 'profile' : 'login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const t = (zh: string, english: string) => en ? english : zh;
  const actions = {
    login: t('登入','Sign in'), register: t('建立帳號','Create account'),
    forgot: t('申請重設','Request reset'), reset: t('重設密碼','Reset password'),
    profile: t('儲存會員資料','Save profile'), password: t('變更密碼','Change password'),
  };

  function go(next: Mode) {
    setError('');
    setInfo('');
    setMode(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setInfo('');
    if (data.confirm && data.confirm !== (data.new_password || data.password)) {
      setError(t('兩次密碼輸入不一致。','Passwords do not match.'));
      return;
    }
    delete data.confirm;
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await api('/auth/password/reset', {method:'POST', body: JSON.stringify(data)});
        setInfo(t('已收到申請。此版本尚未設定郵件寄送。','Request received. This version does not send email.'));
      } else if (mode === 'reset' || mode === 'password') {
        const reset = mode === 'reset';
        await api(reset ? '/auth/password/reset/confirm' : '/auth/profile/password', {
          method: reset ? 'POST' : 'PUT',
          body: JSON.stringify(reset ? {...data, token: resetToken} : data),
        });
        go(user ? 'profile' : 'login');
        setInfo(t('密碼已更新。','Password updated.'));
      } else if (mode === 'profile') {
        const result = await api<{user: User}>('/auth/profile', {method:'PUT', body: JSON.stringify(data)});
        onUser(result.user);
      } else {
        const result = await api<{user: User; access_token: string}>('/auth/' + mode, {
          method:'POST', body: JSON.stringify(data),
        });
        onUser(result.user, result.access_token);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('操作失敗','Could not save'));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try { await api('/auth/logout', {method:'POST'}); }
    catch (e) { setError(e instanceof Error ? e.message : t('登出失敗','Sign out failed')); return; }
    finally { setBusy(false); }
    onUser(null);
  }

  if (user && view === 'messages') return <Inbox user={user} en={en}/>;
  return <section className={css.panel}>
    {mode === 'profile' && <strong>{user?.email}</strong>}
    {mode === 'forgot' && <p>{t('輸入註冊信箱。展示環境不會寄送電子郵件。','Enter your account email. Email delivery is disabled in this demo.')}</p>}
    <form key={mode} className={css.form} onSubmit={submit}>
      {['login','register','forgot'].includes(mode) && <label>{t('電子郵件','Email')}
        <input name="email" type="email" autoComplete="email" required maxLength={255}/></label>}
      {(mode === 'register' || mode === 'profile') && <label>{t('顯示名稱','Display name')}
        <input name="display_name" autoComplete="nickname" defaultValue={user?.display_name} required maxLength={50}/></label>}
      {mode === 'profile' && <label>{t('電話','Phone')}
        <input name="phone" type="tel" autoComplete="tel" defaultValue={user?.phone ?? ''} maxLength={20}/></label>}
      {(mode === 'login' || mode === 'register') && <label>{t('密碼','Password')}
        <input name="password" type="password" required minLength={mode === 'login' ? 1 : 6}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/></label>}
      {mode === 'password' && <label>{t('目前密碼','Current password')}
        <input name="current_password" type="password" autoComplete="current-password" required/></label>}
      {(mode === 'password' || mode === 'reset') && <label>{t('新密碼','New password')}
        <input name="new_password" type="password" required minLength={6} autoComplete="new-password"/></label>}
      {['register','password','reset'].includes(mode) && <label>{t('確認密碼','Confirm password')}
        <input name="confirm" type="password" autoComplete="new-password" required minLength={6}/></label>}
      {error && <p role="alert">{error}</p>}
      {info && <p role="status">{info}</p>}
      <button disabled={busy} className={css.primary}>{busy ? t('處理中…','Working…') : actions[mode]}</button>
    </form>
    <div className={css.bar}>
      {mode === 'profile' ? <>
        <button disabled={busy} onClick={() => go('password')}>{actions.password}</button>
        <button disabled={busy} onClick={logout}>{t('登出','Sign out')}</button>
      </> : mode === 'login' ? <>
        <button disabled={busy} onClick={() => go('register')}>{actions.register}</button>
        <button disabled={busy} onClick={() => go('forgot')}>{t('忘記密碼？','Forgot password?')}</button>
      </> : <button disabled={busy} onClick={() => go(user ? 'profile':'login')}>← {user ? t('會員資料','Profile') : actions.login}</button>}
    </div>
  </section>;
}
