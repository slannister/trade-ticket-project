'use client';
import { useState } from 'react';
import { api, photos, formatPrice, types, type Listing, type User } from './api';
import Poster from './Poster';

export default function Detail({item,user,en,onEdit,onSaved}:{
  item:Listing; user:User|null; en:boolean; onEdit:()=>void; onSaved:()=>void
}) {
  const [index,setIndex] = useState(0);
  const [error,setError] = useState('');
  const [pending,setPending] = useState(false);
  const [sent,setSent] = useState(false);
  const urls = photos(item);
  const t = (zh:string, english:string) => en ? english : zh;
  const owner = user?.id === item.owner_id;
  const active = item.status === 'active';
  async function act(action:'delete'|'status'|'send', fields?:FormData) {
    if (action === 'delete' && !window.confirm(t('確定要刪除這則刊登？','Delete this listing?'))) return;
    setError('');
    setPending(true);
    try {
      const path = '/listings/' + encodeURIComponent(item.id);
      if (action === 'send') {
        await api('/inquiries',{method:'POST',body:JSON.stringify({
          listing_id:item.id, message:fields?.get('message'), sender_contact:user?.email || fields?.get('contact'),
        })});
        setSent(true);
      } else {
        if (action === 'delete') await api(path,{method:'DELETE'});
        else await api(path+'/status',{method:'PUT',body:JSON.stringify({status:active?'sold':'active'})});
        onSaved();
      }
    } catch (e) { setError((e as Error).message); } finally {setPending(false);}
  }
  return <div className="detail">
    {urls.length ? <><img className="full-photo" alt={item.title} src={urls[index]}/>
      {urls.length>1 && <div className="thumbs">{urls.map((src,i)=><button key={i} aria-pressed={index===i} onClick={()=>setIndex(i)}><img alt={String(i+1)} src={src}/></button>)}</div>}</> : <Poster item={item}/>}
    <div className="detail-row"><h2>{item.title}</h2><strong>{formatPrice(item,en)}</strong></div>
    <p>{[types[item.type]?.[Number(en)],item.location,item.quantity+t(' 張',' tickets'),item.delivery_method==='shipping'?t('寄件','Shipping'):item.delivery_method==='meetup'?t('面交','Meetup'):null].filter(Boolean).join(' · ')}</p>
    {item.description && <p className="description">{item.description}</p>}
    {item.swap_preferences && <p>{t('希望交換','Looking for')} · {item.swap_preferences}</p>}
    {item.expires_at && <p>{t('截止日期','Closes')} · {item.expires_at.slice(0,16).replace('T',' ')}</p>}
    <p>{t('刊登人','Listed by')} · {item.owner?.display_name}</p>
    {owner ? <div className="actions">
      <button onClick={onEdit} disabled={pending}>{t('編輯','Edit')}</button>
      <button onClick={()=>act('status')} disabled={pending}>{active?t('標記售出','Mark sold'):t('重新上架','Relist')}</button>
      <button className="danger" disabled={pending} onClick={()=>act('delete')}>{t('刪除','Delete')}</button>
    </div> : !active ? <p>{t('已結束刊登','Listing closed')}</p> : sent ? <p role="status">{t('已送出詢問。','Message sent.')}</p> :
    <form className="inquiry" onSubmit={e=>{e.preventDefault();act('send',new FormData(e.currentTarget));}}>
      {!user && <label>{t('聯絡方式','Contact')}<input name="contact" required maxLength={200}/></label>}
      <label>{t('詢問刊登人','Ask the seller')}<textarea name="message" rows={3} required maxLength={1000}/></label>
      <button className="primary" disabled={pending}>{t('送出詢問','Send inquiry')}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
