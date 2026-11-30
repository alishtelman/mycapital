'use client';

import {useState} from 'react';
import {money,sum} from '../../lib/finance';
import {Amount} from './finance';

export type MoneySlice={id:string;label:string;value:number;color:string};

export function MoneyRing({label,slices,center}:{label:string;slices:MoneySlice[];center?:string}){
  const [hovered,setHovered]=useState<string|null>(null);
  const [focused,setFocused]=useState<string|null>(null);
  const [selected,setSelected]=useState<string|null>(null);
  const active=slices.find(slice=>slice.id===(hovered??focused??selected));
  const total=sum(slices.map(slice=>slice.value));
  const canChart=total>0&&slices.every(slice=>slice.value>=0);
  let offset=0;
  return <div className="money-chart">
    <div className="money-chart-visual">
      <svg viewBox="0 0 100 100" role="img" aria-label={label} onPointerLeave={()=>setHovered(null)}>
        <circle className="money-chart-track" cx="50" cy="50" r="42"/>
        {canChart&&slices.filter(slice=>slice.value>0).map(slice=>{
          const length=slice.value/total*100;
          const start=offset;
          offset+=length;
          return <circle key={slice.id} cx="50" cy="50" r="42" pathLength="100"
            stroke={slice.color} strokeDasharray={`${length} 100`} strokeDashoffset={-start}
            transform="rotate(-90 50 50)" opacity={active&&active.id!==slice.id?0.38:1}
            className="money-chart-segment" onPointerEnter={()=>setHovered(slice.id)}
            onClick={()=>setSelected(selected===slice.id?null:slice.id)}>
            <title>{slice.label} · {money(slice.value)}</title>
          </circle>;
        })}
      </svg>
      {canChart&&center&&<span className="money-chart-center" aria-hidden="true">{center}</span>}
      {active&&<div className="money-chart-tooltip" aria-hidden="true">
        <span>{active.label}</span><Amount value={active.value}/>
      </div>}
    </div>
    <ul className="money-chart-legend" aria-label={`Легенда: ${label}`}>
      {slices.map(slice=><li key={slice.id}>
        <button type="button" aria-pressed={selected===slice.id} className={active?.id===slice.id?'is-active':undefined}
          onPointerEnter={()=>setHovered(slice.id)} onPointerLeave={()=>setHovered(null)}
          onFocus={()=>setFocused(slice.id)} onBlur={()=>setFocused(null)}
          onClick={()=>setSelected(selected===slice.id?null:slice.id)}>
          <i aria-hidden="true" style={{background:slice.color}}/>
          <span>{slice.label}</span><Amount value={slice.value}/>
        </button>
      </li>)}
    </ul>
  </div>;
}
