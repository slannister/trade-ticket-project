'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, categories, formatPrice, types, type Listing, type User } from './api';
import { Account } from './Account';
import { Editor } from './Editor';
import Detail from './Detail';
import Poster from './Poster';
import { inDemo, standalone, visitor } from './demo';

type Panel = 'editor' | 'account' | 'detail' | 'messages';
type Feed = 'all' | 'mine' | 'favorites';
type Results = { listings: Listing[]; pagination: { total: number; pages: number } };
const fields = { type:'', delivery:'', quantity_min:'', created_start:'', created_end:'', expires_start:'', expires_end:'' };

export default function Marketplace() {
  const [demo, setDemo] = useState(standalone);
  const [en, setEn] = useState(false);
  const [night, setNight] = useState(false);
  const [user, setUser] = useState<User|null>(null);
  const [feed, setFeed] = useState<Feed>('all');
  const [panel,setPanel] = useState<Panel|null>(null);
  const [selected,setSelected] = useState<Listing>();
  const [resetToken,setResetToken] = useState<string>();
  const [results,setResults] = useState<Listing[]>([]);
  const [saved,setSaved] = useState<Listing[]>([]);
  const [page,setPage] = useState(1);
  const [total,setTotal] = useState(0);
  const [pages,setPages] = useState(1);
  const [filters,setFilters] = useState(fields);
  const [category,setCategory] = useState('');
  const [showFilters,setShowFilters] = useState(false);
  const [draft,setDraft] = useState('');
  const [terms,setTerms] = useState<string[]>([]);
  const [busy,setBusy] = useState(true);
  const [refresh,setRefresh] = useState(0);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [saving,setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (zh:string,english:string) => en ? english : zh;
  const browse = feed==='all';
  const params = new URLSearchParams({page:String(page),per_page:'12'});
  if (category) params.set('category',category);
  if (terms.length) params.set('search',terms.join(' '));
  for (const [key,value] of Object.entries(filters)) if (value) params.set(key,value);
  const query = params.toString();

  function close() {
    setPanel(null); setResetToken(undefined); setSelected(undefined);
    if (window.location.search && !standalone) window.history.replaceState(null,'',demo ? '?demo=1' : location.pathname);
  }
  function session(next:User|null, token?:string) {
    if (token) localStorage.setItem('auth_token',token);
    if (!next) localStorage.removeItem('auth_token');
    setUser(next); setSaved([]); setFeed('all'); setPage(1);
    close();
  }
  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    const demoActive = inDemo();
    if (demoActive) {
      setDemo(true);
      setUser(visitor);
    }
    const expire = () => {session(null);setPanel('account');};
    window.addEventListener('tikswap:expired',expire);
    setEn(localStorage.getItem('locale')==='en');
    setNight(localStorage.getItem('theme')==='dark');
    if (!demoActive && localStorage.getItem('auth_token')) {
      api<{user:User}>('/auth/me',{signal}).then(d=>setUser(d.user)).catch(e=>{
        if (!signal.aborted) setNotice(e.message);
      });
    }
    const url = new URLSearchParams(location.search);
    if (url.has('id')) {
      api<{listing:Listing}>('/listings/'+encodeURIComponent(url.get('id')!),{signal})
        .then(d=>{setSelected(d.listing);setPanel('detail');})
        .catch(e=>{if (!signal.aborted) setNotice(e.message);});
    } else if (!demoActive && (url.get('view')==='profile' || url.has('token'))) {
      setResetToken(url.get('token') || undefined);setPanel('account');
    }
    return ()=>{controller.abort(); window.removeEventListener('tikswap:expired',expire);};
  },[]);
  useEffect(()=>{
    document.documentElement.lang=en?'en':'zh-Hant';
  },[en]);
  useEffect(()=>{
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  },[panel]);
  useEffect(()=>{
    if (!user) return;
    const ctrl=new AbortController();
    api<{favorites:Listing[]}>('/favorites',{signal:ctrl.signal}).then(data=>setSaved(data.favorites))
      .catch(e=>{if(!ctrl.signal.aborted)setNotice(e.message)});
    return ()=>ctrl.abort();
  },[user,refresh]);

  useEffect(()=>{
    const ctrl=new AbortController();
    const {signal}=ctrl;
    setError('');
    if (feed==='favorites') {setBusy(false);return;}
    setBusy(true);
    api<Results>(feed==='mine'?'/listings/mine':'/listings?'+query,{signal})
      .then(data=>{
        if (signal.aborted) return;
        const count=data.pagination?.pages || 1;
        if (page>count) {setPage(count);return;}
        setPages(count); setResults(data.listings); setTotal(data.pagination?.total ?? data.listings.length);
      })
      .catch(e=>{if(!signal.aborted)setError(e.message)})
      .finally(()=>{if(!signal.aborted)setBusy(false)});
    return ()=>ctrl.abort();
  },[query,feed,page,refresh]);

  function clear() {setCategory('');setDraft('');setTerms([]);setFilters(fields);setPage(1);setNotice('');}
  function changeFeed(key:Feed) {
    if (!user && key!=='all') {setPanel('account');return;}
    setFeed(key);clear();
  }
  function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const words=[...new Set([...terms,...draft.split(/\s+/).filter(Boolean)])];
    if (words.length>8 || words.join(' ').length>200) {
      setNotice(t('最多 8 個關鍵字，共 200 字。','Use up to 8 terms and 200 characters.')); return;
    }
    setNotice('');setTerms(words);setDraft('');setPage(1);
  }
  async function favorite(item: Listing, remove: boolean) {
    if (!user) {setPanel('account');return;}
    setSaving(true);
    try {
      await api('/favorites/'+encodeURIComponent(item.id),{method:remove?'DELETE':'POST'});
      setSaved(s=>remove?s.filter(r=>r.id!==item.id):[item,...s]);
    } catch(e) {setNotice((e as Error).message);} finally {setSaving(false);}
  }
  function done() {close();setRefresh(v=>v+1);}
  function savedListing() {
    changeFeed('mine');
    done();
  }
  const rows=feed==='favorites'?saved:results;
  const nav:Record<Feed,string>={all:t('找票','Explore'),mine:t('我的刊登','My listings'),favorites:t('收藏','Saved')};
  const panelName={account:t('會員中心','Account'),detail:t('票券詳情','Ticket details'),messages:t('訊息','Inbox'),editor:selected?t('編輯刊登','Edit listing'):t('刊登票券','List tickets')};
  return <div className={'site'+(night?' night':'')}>
    <header className="top"><div className="wrap bar">
      <button className="brand" onClick={()=>changeFeed('all')}><span aria-hidden>✳</span>TikSwap</button>
      <nav>{(Object.keys(nav) as Feed[]).map(f=><button key={f} aria-pressed={f===feed} onClick={()=>changeFeed(f)}>{nav[f]}</button>)}
        <button onClick={()=>setPanel(user?'messages':'account')}>{panelName.messages}</button>
      </nav>
      <div className="tools">
        <button onClick={()=>{setEn(!en);localStorage.setItem('locale',en?'zh-TW':'en')}}>{en?'中':'EN'}</button>
        <button className="mode" aria-label={t('切換明暗','Switch theme')} onClick={()=>{setNight(!night);localStorage.setItem('theme',night?'light':'dark')}}>{night?'☀':'☾'}</button>
        {demo ? <span className="demoName">{t('體驗會員','Guest')}</span> :
          <button className="login" onClick={()=>setPanel('account')}>{user?.display_name || t('登入','Sign in')}</button>}
        <button className="primary" onClick={()=>setPanel(user?'editor':'account')}>＋ {t('刊登','List')}</button>
      </div>
    </div></header>
    <main className="wrap">
      {demo ? <section className="demoBanner">
        <span>{t('示範資料 · 收藏、刊登與訊息只留在本頁，重新整理即清空。','Demo · Saved tickets, listings and messages reset on reload.')}</span>
        <button onClick={() => standalone ? location.reload() : location.assign(location.pathname)}>
          {standalone ? t('重設體驗','Reset demo') : t('離開體驗','Exit demo')}
        </button>
      </section> : !user && <section className="demoBanner">
        <span>{t('直接試用 24 筆示範票券，體驗收藏、刊登和詢問。','Explore 24 demo listings without creating an account.')}</span>
        <button onClick={() => location.assign('?demo=1')}>{t('免註冊試用 →','Try demo →')}</button>
      </section>}
      <section className="headline">
        <h1>{browse?t('探索票券','Find tickets'):nav[feed]}<em>.</em></h1>
        {browse && <form onSubmit={search} className="search">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input aria-label={t('關鍵字','Keywords')} type="search" placeholder={t('搜尋活動、地點，例如「台中 爵士」','Event or city, e.g. 台中 爵士')} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={200}/>
          <button className="primary">{t('搜尋','Search')}</button>
        </form>}
      </section>
      {browse && <>
        <div className="categories">
          {['',...Object.keys(categories)].map(c=><button key={c} aria-pressed={category===c} onClick={()=>{setPage(1);setCategory(c)}}>{!c?t('全部','All'):en?categories[c]:c}</button>)}
        </div>
        <div className="controls">
          <div className="tags" aria-live="polite">
            {terms.map(term=><button key={term} onClick={()=>{setTerms(terms.filter(k=>k!==term));setPage(1)}}>{term} ×</button>)}
            {!busy && !error && <span>{total}{t(' 筆刊登',' listings')}</span>}
          </div>
          <button aria-expanded={showFilters} onClick={()=>setShowFilters(!showFilters)}>{t('進階篩選','Filters')} {showFilters?'−':'＋'}</button>
          <button className="reset" onClick={clear}>{t('清除','Reset')}</button>
        </div>
        {showFilters && <form className="refine" key={JSON.stringify(filters)} onSubmit={e=>{
          e.preventDefault();
          setFilters(Object.fromEntries(new FormData(e.currentTarget)) as typeof fields);setPage(1);
        }}>
          <label>{t('類型','Type')}<select name="type" defaultValue={filters.type}><option value="">{t('全部','All')}</option>{Object.entries(types).map(([key,names])=><option key={key} value={key}>{names[Number(en)]}</option>)}</select></label>
          <label>{t('交付方式','Delivery')}<select name="delivery" defaultValue={filters.delivery}><option value="">{t('全部','All')}</option><option value="meetup">{t('面交','Meetup')}</option><option value="shipping">{t('寄件','Shipping')}</option></select></label>
          <label>{t('至少幾張','Min. quantity')}<input type="number" min="1" name="quantity_min" defaultValue={filters.quantity_min}/></label>
          {(['created_start','created_end','expires_start','expires_end'] as const).map((key,i)=><label key={key}>{(en?['Posted from','Posted through','Expiry from','Expiry through']:['刊登起日','刊登迄日','截止起日','截止迄日'])[i]}<input type="date" name={key} defaultValue={filters[key]}/></label>)}
          <button className="primary">{t('套用','Apply')}</button>
        </form>}
      </>}
      {notice && <p className="notice" role="alert">{notice} <button onClick={()=>setNotice('')}>×</button></p>}
      {busy ? <p className="feedback" role="status">{t('讀取票券中…','Loading tickets…')}</p> : error ?
        <div className="feedback" role="alert"><p>{t('無法讀取票券，請確認後端已啟動或調整篩選條件。','Check the backend and filters, then try again.')}</p><small>{error}</small><button onClick={done}>{t('重試','Retry')}</button></div>
        : !rows.length ? <div className="feedback">{t('目前沒有符合的票券。','No matching tickets.')} <button onClick={()=>changeFeed('all')}>{t('瀏覽全部','See all')}</button></div> :
        <section className="grid">{rows.map(item=>{
          const liked=saved.some(s=>s.id===item.id);
          return <article className="ticket" key={item.id}>
            <Poster item={item}/>
            <div className="copy">
              <div className="meta">{[types[item.type]?.[Number(en)],item.location,item.delivery_method==='shipping'?t('寄件','Shipping'):item.delivery_method==='meetup'?t('面交','Meetup'):null].filter(Boolean).join(' / ')}</div>
              <h2><button onClick={()=>{setSelected(item);setPanel('detail');if (!standalone) window.history.replaceState(null,'',(demo?'?demo=1&id=':'?id=')+encodeURIComponent(item.id))}}>{item.title}</button></h2>
              <footer><strong>{formatPrice(item,en)}</strong><span>{item.status!=='active'?t('已結束','Closed'):item.quantity+t(' 張',' tickets')}</span></footer>
            </div>
            <button className="heart" aria-label={t('收藏','Save')+' '+item.title} aria-pressed={liked} onClick={()=>favorite(item,liked)} disabled={saving}>{liked?'♥':'♡'}</button>
          </article>;
        })}</section>}
      {browse && !busy && !error && pages>1 && <div className="pager">
        <button disabled={page===1} onClick={()=>setPage(page-1)}>← {t('上一頁','Previous')}</button><span>{page} / {pages}</span>
        <button disabled={page>=pages} onClick={()=>setPage(page+1)}>{t('下一頁','Next')} →</button>
      </div>}
    </main>
    <dialog ref={dialog} onCancel={close} aria-labelledby="panel-title">
      <div className="dialog-title"><b id="panel-title">{panel && panelName[panel]}</b><button aria-label={t('關閉','Close')} onClick={close}>×</button></div>
      {panel==='detail' && selected && <Detail item={selected} user={user} en={en} onEdit={()=>setPanel('editor')} onSaved={done}/>}
      {panel==='editor' && user && <Editor listing={selected} en={en} onSaved={savedListing} demo={demo}/>}
      {(panel==='account'||panel==='messages') && <Account user={user} onUser={session} en={en} view={panel} resetToken={resetToken}/>}
    </dialog>
  </div>;
}
