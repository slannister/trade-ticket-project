import { categories, photos, type Listing } from './api';

export default function Poster({item}: {item: Listing}) {
  const src = photos(item)[0];
  if (src) return <div className="art"><img src={src} alt="" loading="lazy" /></div>;
  const kind = item.category || '其他';
  const sport = kind === '體育賽事', stage = kind === '戲劇舞台', garden = kind === '展覽 / 市集';
  const colors = sport ? ['#dcfa84','#173d34','#fc794a'] : stage ? ['#ff947e','#3b183b','#fff1dc']
    : garden ? ['#ede2c7','#075845','#ec582e'] : ['#4121a6','#f7e9ff','#bcb1ff'];
  return <div className="art" style={{background:colors[0],color:colors[1]}} aria-hidden>
    <svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" fill="none">
      {sport ? <>
        <path fill={colors[2]} d="M85 160 270 0h90L183 160Z"/>
        <g stroke="currentColor" strokeWidth="3" transform="rotate(-34 260 80)">
          <circle cx="260" cy="80" r="98" fill={colors[0]}/><path d="M162 80h196M260 -18v196"/>
          <path d="M184 18C250 55 250 105 184 142M336 18C270 55 270 105 336 142"/>
        </g></> : stage ? <>
        <circle cx="269" cy="65" r="112" fill={colors[2]}/>
        {Array.from({length:7},(_,i)=><path key={i} d="M155 180V92a98 98 0 0 1 196 0v88" transform={'translate('+i*11+' '+i*5+')'} stroke="currentColor" strokeWidth="6"/>)}
        <path d="M264 27 275 66 308 77 275 88 264 127 253 88 220 77 253 66Z" fill={colors[2]} stroke="currentColor" strokeWidth="2"/>
        </> : garden ? <g transform="translate(264 81)">
          {Array.from({length:13},(_,i)=><ellipse key={i} rx="20" ry="72" cy="-54" transform={'rotate('+i*360/13+')'} fill="currentColor" stroke={colors[0]} strokeWidth="2"/>)}
          <circle r="39" fill={colors[2]}/></g> : <>
          <circle cx="270" cy="85" r="118" fill="#211643"/>
          {Array.from({length:14},(_,i)=><circle key={i} cx="270" cy="85" r={110-i*4} stroke={colors[2]} opacity=".7"/>)}
          <circle cx="270" cy="85" r="49" fill="#ff785d"/><circle cx="270" cy="85" r="8" fill={colors[0]}/>
          <path d="M145 8Q145 62 98 62Q145 62 145 114Q145 62 145 8" fill="currentColor"/>
        </>}
    </svg>
    <b>{(categories[kind] || 'Events').toUpperCase()}</b><i>TS / {String(item.quantity).padStart(2,'0')}</i>
  </div>
}
