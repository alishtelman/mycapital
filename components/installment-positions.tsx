'use client';

import {useMemo,useState} from 'react';
import {debtComparison,forecast,money,type Data,type Debt,type Goal,type InstallmentPosition,type Scenario} from '../lib/finance';
import {parseInstallmentPositions,selectInstallmentPositions,simulateInstallmentPayoff,type PayoffPriority} from '../lib/installment-positions';
import {dayLabel,shortDate} from './dashboard';
import {Button} from './ui/button';
import {Disclosure,FinancialRow} from './ui/finance';

export function InstallmentPositions({data,debt,day,goal,scenario,busy,save}:{data:Data;debt:Debt;day:string;goal?:Goal;scenario?:Scenario;busy:boolean;
  save:(rows:InstallmentPosition[])=>Promise<boolean>}){
  const [text,setText]=useState('');
  const [error,setError]=useState('');
  const [budget,setBudget]=useState('50000');
  const [priority,setPriority]=useState<PayoffPriority>('count');
  const amount=Math.max(0,Math.round(Number(budget)*100)||0);
  const result=useMemo(()=>selectInstallmentPositions(data,debt,amount,priority,goal?.date),[data,debt,amount,priority,goal?.date]);
  const preview=useMemo(()=>{
    if(!goal||!result.spent)return null;
    try{
      const updated=simulateInstallmentPayoff(data,debt,day,result);
      return updated?forecast(updated,goal,day,scenario,{}):null;
    }catch{return null;}
  },[data,debt,day,result,goal,scenario]);
  const estimatedLost=useMemo(()=>{
    const closest=data.accounts.filter(account=>account.kind==='bcc'&&(account.liquidity==='liquid'||account.maturity>day))
      .reduce((rate,account)=>Math.max(rate,account.rate),0);
    const scheduleRows=result.estimate.filter(row=>row.reduction>0).map(row=>({date:row.date,amount:row.reduction}));
    if(!scheduleRows.length)return null;
    return debtComparison({...debt,installments:scheduleRows,balance:result.spent,payment:scheduleRows[0].amount,date:scheduleRows[0].date},closest,day).lost;
  },[data.accounts,debt,day,result]);
  return <Disclosure summary={`Отдельные рассрочки${result.positions.length?` · ${result.positions.length}`:''}`}>
    <p>Позиции помогают выбрать договоры для погашения. Платежи и общий долг берутся из банковского графика.</p>
    <Disclosure summary="Внести детализацию">
      <form className="form-grid" onSubmit={async event=>{
        event.preventDefault();
        try{
          const rows=parseInstallmentPositions(text);
          if(await save(rows)){setText('');setError('');}
        }catch(cause){setError(cause instanceof Error?cause.message:'Проверьте список.');}
      }}>
        <label>Название, остаток ₸, всего платежей, оплачено
          <textarea rows={5} value={text} onChange={event=>setText(event.target.value)} placeholder="Магазин,12000,6,2"/>
        </label>
        <Button disabled={busy||!text.trim()}>Сохранить список</Button>
        {error&&<p role="alert">{error}</p>}
      </form>
    </Disclosure>
    {result.positions.length>0&&<>
      {!result.reconciled&&<p>Остатки по позициям расходятся с общим графиком. Сверьте список перед выбором договоров.</p>}
      <div className="form-grid">
        <label>Бюджет на ЧДП, ₸<input type="number" min={0} value={budget} onChange={event=>setBudget(event.target.value)}/></label>
        <label>Цель погашения<select value={priority} onChange={event=>setPriority(event.target.value as PayoffPriority)}>
          <option value="cost">Сохранить деньги на накопления</option>
          <option value="count">Закрыть максимум договоров</option>
          <option value="payment">Снизить ближайший платёж</option>
          <option value="mortgage">Снизить нагрузку к ипотеке</option>
          <option value="full">Полностью закрыть</option>
        </select></label>
      </div>
      <p>Сумма погашения <strong>{money(result.spent)}</strong> · останется договоров {result.contractsLeft??'—'} · экономия процентов {money(0)}.</p>
      {result.chosen.map(row=><FinancialRow key={row.index} name={row.name} value={money(row.balance)}/>)}
      {result.spent>0&&(result.estimate.length>0
        ? <Disclosure summary={`Следующий платёж снизится ${priority==='full'?'на':'примерно на'} ${money(result.estimate[0].reduction)}`}>
          {result.estimate.filter(row=>row.reduction>0).map(row=><FinancialRow key={row.date} name={shortDate(row.date)+' '+row.date.slice(0,4)} value={money(row.reduction)}/>)}
        </Disclosure>
        : <p>Чтобы оценить снижение платежа, укажите оставшееся число платежей по выбранным договорам.</p>)}
      {result.spent>0&&estimatedLost!==null&&<p>Оценка упущенного дохода {money(estimatedLost)} при сохранении текущей ставки размещения.</p>}
      {result.spent>0&&goal&&(preview
        ? <p>По сценарию после ЧДП: ОП к желаемой дате {preview.deadline?.op.toFixed(2)??'—'} · покупка {preview.reached?dayLabel(preview.reached):'за горизонтом расчёта'}.</p>
        : <p>Для пересчёта покупки нужны сверенный график по выбранным договорам и доступный остаток на счёте.</p>)}
      {result.spent>0&&<p>Перед погашением сверьте сумму и новый график в Kaspi.</p>}
      <Disclosure summary="Остатки по договорам">
        {result.positions.map(row=><FinancialRow key={row.index} name={row.name} value={money(row.balance)}
          detail={row.remaining===undefined?'Количество платежей не указано':`Оплачено ${row.paid} из ${row.total} · осталось ${row.remaining} · примерно ${money(row.monthly??0)} в месяц · до ${shortDate(row.end??'')} ${row.end?.slice(0,4)??''}`}/>)}
      </Disclosure>
    </>}
  </Disclosure>;
}
