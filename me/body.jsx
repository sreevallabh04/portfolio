import React from 'react';
import { SIDES, spoken, worked } from './muscles';
import './body.css';

export { spoken, worked };

/** Six sets or more is full brightness. The first set already shows. */
const bright = (n) => 0.15 + 0.85 * Math.sqrt(Math.min(n, 6) / 6);

/** A man from the front, the back or both, with the worked muscles lit. He fills the height of what he's in. */
export const Body = ({ sets, view, label = spoken(sets) }) => (
  <div className="body" role="img" aria-label={label || 'No muscles lit'}>
    {(view ? [view] : ['front', 'back']).map((v) => (
      <div className="body-side" key={v}>
        <img src={`/me/body/${v}.webp`} width="520" height="1100" alt="" draggable="false" />
        <div className="body-lit">{SIDES[v].map((m) => sets[m] > 0 && <i key={m} style={{ '--mask': `url(/me/body/${v}-${m}.webp)`, opacity: bright(sets[m]) }} />)}</div>
      </div>
    ))}
  </div>
);
