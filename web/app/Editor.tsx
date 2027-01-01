'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { api, categories, types, type Listing } from './api';
import css from './Member.module.css';

type Props = {listing?: Listing; en: boolean; onSaved: () => void};

export function Editor({listing, en, onSaved}: Props) {
  const t = (zh: string, english: string) => en ? english : zh;
  const [images, setImages] = useState(listing?.images ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState(listing?.type || 'transfer');

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    if (files.length + images.length > 6 || files.some(file => file.size > 15 * 1024 * 1024)) {
      setError(t('最多 6 張，每張限 15 MB。','Up to 6 images, 15 MB each.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      for (const file of files) {
        const data = new FormData();
        data.append('file',file);
        const image = await api<{url: string}>('/upload/image',{method:'POST',body:data});
        setImages(previous => [...previous,image]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('上傳失敗','Upload failed'));
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') || '').trim();
    if (!title) return setError(t('請填寫標題。','Enter a title.'));
    const payload = {
      ...Object.fromEntries(data), title, images,
      quantity: Number(data.get('quantity')),
      face_value: data.get('face_value') ? Number(data.get('face_value')) : null,
      buy_now: data.get('buy_now') ? Number(data.get('buy_now')) : null,
      expires_at: data.get('expires_at') || null,
    };
    setBusy(true);
    setError('');
    try {
      await api(listing ? '/listings/' + encodeURIComponent(listing.id) : '/listings', {
        method: listing ? 'PUT' : 'POST', body: JSON.stringify(payload),
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('儲存失敗','Could not save'));
    } finally {
      setBusy(false);
    }
  }

  return <form className={css.form} onSubmit={save}>
    <label>{t('刊登標題','Listing title')}
      <input name="title" defaultValue={listing?.title} required maxLength={200}/></label>
    <div className={css.pair}>
      <label>{t('刊登類型','Listing type')}
        <select name="type" value={kind} onChange={event => setKind(event.target.value)}>
          {Object.entries(types).map(([key,labels]) => <option key={key} value={key}>{labels[Number(en)]}</option>)}
        </select></label>
      <label>{t('票券分類','Category')}
        <select name="category" defaultValue={listing?.category || ''} required>
          <option value="">{t('選擇分類','Select category')}</option>
          {Object.entries(categories).map(([zh,english]) => <option key={zh} value={zh}>{t(zh,english)}</option>)}
        </select></label>
      <label>{t('數量','Quantity')}
        <input name="quantity" type="number" min={1} max={2147483647} defaultValue={listing?.quantity ?? 1} required/></label>
      <label>{t('急迫程度','Urgency')}
        <select name="urgency" defaultValue={listing?.urgency || 'normal'}>
          <option value="normal">{t('一般','Normal')}</option><option value="urgent">{t('急件','Urgent')}</option>
        </select></label>
      <label>{t('票面金額','Face value')} (NT$)
        <input name="face_value" type="number" min={0} defaultValue={listing?.face_value ?? ''}/></label>
      <label>{t('刊登價格','Asking price')} (NT$)
        <input name="buy_now" type="number" min={0} defaultValue={listing?.buy_now ?? ''}/></label>
      <label>{t('交付方式','Delivery')}
        <select name="delivery_method" defaultValue={listing?.delivery_method || 'meetup'}>
          <option value="meetup">{t('面交','Meetup')}</option><option value="shipping">{t('寄件','Shipping')}</option>
        </select></label>
      <label>{t('交易地點','Location')}
        <input name="location" defaultValue={listing?.location ?? ''} maxLength={100}/></label>
    </div>
    {kind === 'swap' ? <label>{t('希望交換','Swap preferences')}
      <input name="swap_preferences" defaultValue={listing?.swap_preferences ?? ''} maxLength={500}/></label>
      : <input type="hidden" name="swap_preferences" value=""/>}
    <label>{t('截止時間','Closing time')}
      <input name="expires_at" type="datetime-local" defaultValue={listing?.expires_at?.slice(0,16)}/></label>
    <label>{t('詳細說明','Description')}
      <textarea name="description" rows={3} defaultValue={listing?.description ?? ''} maxLength={5000}/></label>
    <label>{t('照片','Photos')} ({images.length}/6)
      <input type="file" multiple disabled={busy || images.length >= 6} onChange={upload} accept=".jpg,.jpeg,.gif,.webp,.png"/></label>
    {!!images.length && <div className={css.photos}>
      {images.map((image,index) => {
        const url = typeof image === 'string' ? image : image.url;
        return <button key={url+index} type="button" disabled={busy}
          aria-label={t('移除照片 ','Remove image ')+(index+1)}
          onClick={() => setImages(previous => previous.filter((_,i) => i !== index))}>
          <img src={url} alt=""/><span>×</span>
        </button>;
      })}
    </div>}
    {error && <p role="alert">{error}</p>}
    <button className={css.primary} disabled={busy}>
      {busy ? t('處理中…','Working…') : listing ? t('儲存變更','Save changes') : t('發布刊登','Publish listing')}
    </button>
  </form>;
}
