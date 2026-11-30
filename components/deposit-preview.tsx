'use client';

import {useMemo,useState} from 'react';
import {depositTransfers,first,forecast,money,month,depositYield,days,sum,type Account,type Data,type Goal,type Scenario} from '../lib/finance';
import {recommendRenewalTopup} from '../lib/savings-plan';
import {termDepositPreview} from '../lib/deposit-preview';
import {dayLabel,shortDate} from './dashboard';
import {Button} from './ui/button';
import {Disclosure,FinancialRow,Progress} from './ui/finance';

export function DepositPreview({account,data,day,goal,prediction,scenario}:{account:Account;data:Data;day:string;goal?:Goal;
  prediction:ReturnType<typeof forecast>|null;scenario?:Scenario}){
  const entries=data.transactions;
  const [extra,setExtra]=useState('0');
  const [extraDate,setExtraDate]=useState(day);
  const [rate,setRate]=useState(String(account.nominal??0));
  const [showRenewal,setShowRenewal]=useState(false);
  const [renewalRate,setRenewalRate]=useState(String(account.nominal??16));
  const [renewalTopup,setRenewalTopup]=useState('0');
  const renewalMonths=account.termMonths||3;
  const quotedRate=Math.max(0,Math.min(100,Number(renewalRate)||0));
  const extraOnRenewal=Math.max(0,Math.round(Number(renewalTopup)*100)||0);
  const renewalCases=useMemo(()=>{
    if(!showRenewal||!goal||!prediction||account.maturity<day)return [];
    const cases=[
      {label:'Оставить доступным',share:0},
      {label:'Перевести всё в Отбасы',share:100},
      {label:'Переоткрыть весь вклад',share:0,rate:quotedRate},
      {label:'Переоткрыть и пополнить',share:0,rate:quotedRate,topup:extraOnRenewal},
      {label:'Половину перевести в Отбасы, половину переоткрыть',share:50,rate:quotedRate},
    ];
    return cases.map(item=>({...item,result:forecast(data,goal,day,scenario,{allOtbasy:scenario?.otbasyShare===100,
      termDecision:{account:account.id,transferShare:item.share,renewalRate:item.rate,months:renewalMonths,topup:item.topup}})}));
  },[showRenewal,goal,prediction,account.id,account.maturity,day,quotedRate,extraOnRenewal,data,scenario,renewalMonths]);
  const recommendation=useMemo(()=>showRenewal&&goal&&prediction
    ?recommendRenewalTopup(data,goal,day,scenario,prediction,account.id,account.maturity,renewalMonths,quotedRate)
    :null,[showRenewal,data,goal,day,scenario,prediction,account.id,account.maturity,renewalMonths,quotedRate]);
  const [showImpact,setShowImpact]=useState(false);
  const proposedAmount=Math.max(0,Math.round(Number(extra)*100)||0);
  const supported=extraDate>=day&&extraDate<account.maturity;
  const impact=useMemo(()=>{
    if(!showImpact||!goal||!prediction||!supported||!proposedAmount)return null;
    const period=first(extraDate);
    const main=data.accounts.filter(row=>row.kind==='otbasy'&&row.goalIncluded!==false).sort((a,b)=>b.contract-a.contract)[0];
    if(!main)return null;
    const targets=Object.fromEntries(data.accounts.filter(row=>row.kind==='otbasy'||row.kind==='bcc').map(row=>[
      row.id,depositTransfers(data,row.id,period)+sum(prediction.deposits.filter(item=>item.account===row.id&&first(item.date)===period).map(item=>item.amount)),
    ]));
    if(targets[main.id]-depositTransfers(data,main.id,period)<proposedAmount)return null;
    targets[main.id]-=proposedAmount;
    targets[account.id]+=proposedAmount;
    return forecast({...data,settings:{...data.settings,monthlySavingPlan:{...data.settings.monthlySavingPlan,[period]:targets}}},
      goal,day,scenario,scenario?.otbasyShare===100?{allOtbasy:true}:{});
  },[showImpact,goal,prediction,supported,proposedAmount,extraDate,data,account.id,day,scenario]);
  const initial=termDepositPreview(account,entries,day);
  if(!initial)return <p>Для оценки дохода укажите дату открытия, дату окончания и номинальную ставку.</p>;
  const term=termDepositPreview(account,entries,day,Math.max(0,Math.round(Number(extra)*100)||0),extraDate,Math.max(0,Number(rate)||0))!;
  const renewalEnd=month(account.maturity,renewalMonths);
  return <>
    <p>{shortDate(account.opened)} {account.opened.slice(0,4)} — {shortDate(account.maturity)} {account.maturity.slice(0,4)} · осталось {initial.daysLeft} дн.</p>
    <Progress label="Прошло от срока вклада" value={100*(1-initial.daysLeft/initial.totalDays)}/>
    <dl>
      <dt>Начальная сумма</dt><dd>{money(initial.opening)}</dd>
      <dt>Расчётно начислено к сегодня</dt><dd>{money(initial.accrued)}</dd>
      <dt>Вознаграждение, уже учтённое в остатке</dt><dd>{money(initial.credited)}</dd>
      <dt>Ожидаемый доход за срок</dt><dd>{money(initial.full)}</dd>
      <dt>Ожидаемая сумма к окончанию</dt><dd><strong>{money(initial.payout)}</strong></dd>
    </dl>
    <p>Оценка по номинальной ставке и фактическим дням, база 365. Капитализация отдельно не моделируется. Условия пополнения, снятия и досрочного закрытия определяет договор.</p>
    {initial.daysLeft>0&&<Disclosure summary="Рассчитать доход от пополнения">
      <div className="form-grid">
        <label>Сумма пополнения, ₸<input type="number" min={0} value={extra} onChange={event=>setExtra(event.target.value)}/></label>
        <label>Дата пополнения<input type="date" min={day} max={account.maturity} value={extraDate} onChange={event=>setExtraDate(event.target.value)}/></label>
        <label>Номинальная ставка взноса, %<input type="number" min={0} step="0.01" value={rate} onChange={event=>setRate(event.target.value)}/></label>
      </div>
      {supported?<dl><dt>Доход от пополнения</dt><dd>{money(term.additional)}</dd><dt>Общий доход</dt><dd>{money(term.full+term.additional)}</dd>
        <dt>Сумма к окончанию с пополнением</dt><dd>{money(term.payout+proposedAmount+term.additional)}</dd></dl>
        : <p>Укажите дату до окончания вклада.</p>}
      {goal&&prediction&&<Button type="button" variant="outline" disabled={!supported||!proposedAmount} onClick={()=>setShowImpact(!showImpact)}>Сравнить с Отбасы</Button>}
      {showImpact&&(impact?<p>Перенос суммы из Отбасы в БЦК: ОП к желаемой дате {prediction?.deadline?.op.toFixed(2)??'—'} → {impact.deadline?.op.toFixed(2)??'—'}.
        {' '}Покупка по новому сценарию: {impact.reached?dayLabel(impact.reached):'за горизонтом расчёта'}. В прогнозе используются ставки счетов и месячный график.</p>:
        <p>На выбранный месяц нет достаточного запланированного взноса в основной Отбасы для сравнения.</p>)}
    </Disclosure>}
    <Disclosure summary="Сравнить ставки нового вклада">
      <p>Переоткрытие на {account.termMonths||3} мес. · деньги доступны к {shortDate(renewalEnd)} {renewalEnd.slice(0,4)}. Ставки условные.</p>
      {[14,16.7,18].map(rate=><FinancialRow key={rate} name={rate.toLocaleString('ru-KZ')+'% номинальных'}
        value={money(depositYield(initial.payout,rate,days(account.maturity,renewalEnd)))}/>)}
      {goal&&prediction&&account.maturity>=day&&<>
        <div className="form-grid"><label>Ставка переоткрытия, %<input type="number" min={0} max={100} step="0.01" value={renewalRate} onChange={event=>setRenewalRate(event.target.value)}/></label>
          <label>Доплата при переоткрытии, ₸<input type="number" min={0} value={renewalTopup} onChange={event=>setRenewalTopup(event.target.value)}/></label></div>
        <Button variant="outline" onClick={()=>setShowRenewal(!showRenewal)}>Сравнить решения к окончанию</Button>
        {renewalCases.map(({label,rate,result})=><FinancialRow key={label} name={label}
          detail={`ОП ${result.deadline?.op.toFixed(2)??'—'} · проценты к цели ${money(result.deadline?.interest??0)} · ${rate!==undefined?'вклад доступен с '+shortDate(renewalEnd):'срок вклада заканчивается '+shortDate(account.maturity)}`}
          value={result.reached?dayLabel(result.reached):'За горизонтом'}/>)}
        {recommendation&&<p><strong>Рекомендация при указанной ставке.</strong> Переоткрыть и добавить до {money(recommendation.topup)}.
          {' '}Расчётный выигрыш {money(recommendation.gain)} · ОП {recommendation.op.toFixed(2)} · покупка {dayLabel(recommendation.date)}.</p>}
        {showRenewal&&<p>Доплата ограничена остатком, доступным до окончания текущего вклада. Новый срок и ставка используются только в оценке.</p>}
      </>}
    </Disclosure>
  </>;
}
