'use client';

import {planningMonths,first,goalPurpose,loanScore,money,sum,type Data,type Goal,type SavingsStrategy} from '../lib/finance';
import {comparePlanPayoff,conditionalFamilySavings,earlyOtbasyNeeds,monthlySavingsRows,savingsPlanCsv,type automaticSavings} from '../lib/savings-plan';
import {useId,useMemo,useState} from 'react';
import {dayLabel,shortDate} from './dashboard';
import {Button} from './ui/button';
import {Disclosure,FinancialRow,Status,forecastMoney} from './ui/finance';

const advantages={
  yield:'Больше свободы для доходных вкладов при минимальном ОП.',
  balanced:'Запас по ОП при сохранении возможности использовать БЦК.',
  conservative:'Больше запаса, если поступления или ставки изменятся.',
};

export function SavingsStrategyCards({data,goal,day,period,planning,busy,apply,clearPins,compact=false}:{compact?:boolean;data:Data;goal:Goal;day:string;period:string;
  planning:ReturnType<typeof automaticSavings>;busy:boolean;apply:(strategy:SavingsStrategy)=>void;clearPins:()=>void}){
  const group=useId();
  const [preview,setPreview]=useState<SavingsStrategy>();
  const [showOptions,setShowOptions]=useState(false);
  const options=useMemo(()=>{
    if(!showOptions)return null;
    const family=conditionalFamilySavings(data,planning.activeGoal,day,planning.active);
    const familyMinimum=family&&planning.activeGoal.buffer>0
      ?conditionalFamilySavings(data,{...planning.activeGoal,buffer:0},day,planning.active):family;
    return {
      payoff:comparePlanPayoff(data,planning.activeGoal,day,planning.active),
      family,familyMinimum,
    };
  },[showOptions,data,day,planning]);
  const recommendedPayoff=options?.payoff.filter(row=>row.plan?.estimate.reached&&row.plan.liquidity===0)
    .sort((a,b)=>a.plan!.estimate.reached.localeCompare(b.plan!.estimate.reached)||(b.at?.capital??0)-(a.at?.capital??0)||a.amount-b.amount)[0];
  const deadline=planning.active.estimate.deadline;
  const early=showOptions?earlyOtbasyNeeds(data,planning.activeGoal,day,planning.active):[];
  const mode=data.settings.savingsStrategy??'automatic';
  const statuses=planning.profiles.map(profile=>{
    const {estimate}=profile.plan;
    const end=estimate.rows.find(row=>row.date===estimate.reached)??estimate.latest??estimate.deadline;
    const planned=estimate.deposits.filter(row=>first(row.date)===period);
    const contributions=data.accounts.filter(account=>account.kind==='otbasy'||account.kind==='bcc'||goalPurpose(account)==='cushion')
      .map(account=>({id:account.id,name:account.name,amount:sum(planned.filter(row=>row.account===account.id).map(row=>row.amount))}));
    const unassignedCushion=sum(planned.filter(row=>row.account==='').map(row=>row.amount));
    if(unassignedCushion>0)contributions.push({id:'',name:'Финансовая подушка',amount:unassignedCushion});
    const signature=JSON.stringify([estimate.reached,end?.op,end?.capital,estimate.deposits.map(({date,account,amount})=>[date,account,amount])]);
    return {...profile,end,contributions,signature};
  });
  const selected=statuses.find(profile=>profile.id===(preview??mode))??statuses.find(profile=>profile.id===planning.recommended.id);
  const same=statuses.every(item=>item.signature===statuses[0]?.signature);
  const pin=data.settings.monthlySavingPlan?.[period];
  const pinnedTotal=Object.values(pin??{}).reduce((total,value)=>total+value,0);
  const cleared=Object.entries(pin??{}).reduce((total,[account,value])=>Math.min(value,
    sum(data.transactions.filter(item=>item.kind==='transfer'&&item.to===account&&first(item.budgetMonth??item.date)===period).map(item=>item.amount))+
    sum(planning.active.estimate.deposits.filter(item=>item.account===account&&first(item.date)===period).map(item=>item.amount)))+total,0);
  const needsUpdate=!!pin&&period>=first(day)&&cleared<pinnedTotal;
  const label=needsUpdate?'Требует обновления':pin?'Закреплён пользователем':'Автоматический';
  const cards=<div>
    {!compact&&<p>Рекомендация Tenge — <strong>{planning.recommended.name}</strong>. Суммы ниже относятся к {dayLabel(period)}. </p>}
    {planning.hasPins&&<p>Будущие суммы закреплены вручную. Сравнение использует автоматический расчёт. Ручные исключения остаются в действующем плане.</p>}
    {!compact&&deadline&&deadline.deficit>0&&<p>К желаемой дате на взнос и подушку не хватает {money(deadline.deficit)}. Ориентир дополнительного остатка — {money(Math.ceil(deadline.deficit/Math.max(1,planningMonths(day,goal.date))))} в месяц.</p>}
    {early.length>0&&<section><h3>Оценка раннего взноса в Отбасы</h3>
      <p>Дата взноса {shortDate(day)} {day.slice(0,4)} · {early[0].bankDays} расчётных дней до {shortDate(goal.date)} {goal.date.slice(0,4)} · ставка {early[0].rate}% · договор {forecastMoney(early[0].contract)}. ОП с уже запланированными пополнениями {early[0].baseOp.toFixed(3)}.</p>
      {early.map(row=><FinancialRow key={row.target} name={'ОП '+row.target.toFixed(2)} value={forecastMoney(row.amount)}
        detail={row.amount>row.available?'Доступных денег для взноса сегодня недостаточно':'Расчётный эквивалент дополнительного взноса'}/>)}
      <p>Перенос денег из БЦК зависит от даты доступности вклада и требует пересчёта процентов. Эти суммы показывают эффект дополнительного вознаграждения, а не гарантированный результат перераспределения.</p>
    </section>}
    {same&&<p>Для всех трёх порогов лучшим оказался один вариант по дате покупки и капиталу среди проверенных вариантов.</p>}
    <div className={same?"strategy-matching":"strategy-cards"}>
      {statuses.map(profile=>{
        const {estimate}=profile.plan;
        const active=mode===profile.id;
        return <label className="strategy-card" key={profile.id}>
          <span className="strategy-title">
            <input type="radio" name={group} checked={selected?.id===profile.id} onChange={()=>setPreview(profile.id)}/>
            <strong>{profile.name}</strong>
          </span>
          {profile.id===planning.recommended.id&&<Status tone="success">Рекомендуем</Status>}
          {active&&<Status>Действует</Status>}
          {!same&&<dl>
            <dt>Прогноз покупки</dt><dd>{estimate.reached?dayLabel(estimate.reached):'За горизонтом'}</dd>
            <dt>Целевой ОП</dt><dd>{profile.target.toLocaleString('ru-KZ')}</dd>
            <dt>ОП · {shortDate(goal.date)} / {shortDate(goal.latest)}</dt><dd>{estimate.deadline?.op.toFixed(2)??'—'} / {estimate.latest?.op.toFixed(2)??'—'}</dd>
            <dt>Капитал · {shortDate(goal.date)}</dt><dd>{estimate.deadline?forecastMoney(estimate.deadline.capital):'—'}</dd>
            <dt>Капитал · {shortDate(goal.latest)}</dt><dd>{estimate.latest?forecastMoney(estimate.latest.capital):'—'}</dd>
            <dt>Взнос · {shortDate(goal.date)}</dt><dd>{estimate.deadline?forecastMoney(estimate.deadline.availableDown):'—'}</dd>
            <dt>Взнос · {shortDate(goal.latest)}</dt><dd>{estimate.latest?forecastMoney(estimate.latest.availableDown):'—'}</dd>
          </dl>}
          {!same&&<p>{advantages[profile.id]}</p>}
          {profile.plan.termDecision?.renewalRate!==undefined&&<p>Условное переоткрытие БЦК под {profile.plan.termDecision.renewalRate}%. Подтвердите ставку и срок в банке.</p>}
          {estimate.reached>goal.latest&&<p>Покупка позже допустимого срока.</p>}
          {profile.plan.liquidity>0&&<p>Кассовый разрыв к желаемой дате {forecastMoney(profile.plan.liquidity)}.</p>}
          {profile.end&&profile.end.op<loanScore(goal)&&<p>По прогнозу минимальный ОП ещё не достигнут.</p>}
        </label>;
      })}
    </div>
    {selected&&<div className="strategy-preview">
      {!compact&&(selected.id!==planning.selected.id||planning.hasPins)&&<>
        <h3>Распределение по выбранной стратегии · {dayLabel(period)}</h3>
        <dl>{selected.contributions.map(row=><div key={row.id}><dt>{row.name}</dt><dd>{forecastMoney(row.amount)}</dd></div>)}
        </dl>
      </>}
      <Button disabled={busy||mode===selected.id} onClick={()=>apply(selected.id)}>
        {mode===selected.id?'Стратегия действует':'Применить выбранную стратегию'}
      </Button>
    </div>}
    {!compact&&<Button variant="outline" onClick={()=>setShowOptions(!showOptions)} aria-expanded={showOptions}>Подробнее</Button>}
    {showOptions&&options&&<div>
      {options.family&&<section><h3>Госпремия · условный расчёт</h3>
        {options.family.rows.map(row=><p key={row.name}>{row.name}: {row.opened?'пополнение':'открытие и пополнение'} {forecastMoney(row.deposit)}, потенциальная премия {forecastMoney(row.premium)}{row.assumed?' · дату выплаты нужно подтвердить':''}.</p>)}
        {([['Взносы в основной Отбасы',options.family.solo],['Семейный сценарий',options.family.estimate]] as const).map(([name,estimate])=>{
          const row=estimate.latest;
          return <FinancialRow key={String(name)} name={name} value={forecastMoney(row?.capital??0)}
            detail={`ОП ${row?.op.toFixed(3)??'—'} · проценты ${forecastMoney(row?.interest??0)} · премии ${forecastMoney(row?.bonus??0)} · покупка ${dayLabel(estimate.reached)}`}/>;
        })}
        {options.familyMinimum?.estimate.reached&&options.familyMinimum.estimate.reached<=(options.family.estimate.reached||goal.latest)&&
          <p>С минимальным порогом ОП семейный сценарий даёт покупку {shortDate(options.familyMinimum.estimate.reached)} {options.familyMinimum.estimate.reached.slice(0,4)}. Для применения проверьте оба вклада и условия объединения.</p>}
        <p>ОП к желаемой дате {options.family.estimate.deadline?.op.toFixed(2)??'—'} · капитал {forecastMoney(options.family.estimate.deadline?.capital??0)}. Расчёт ОП предполагает семейное объединение. Подтвердите право на премию, дату и условия объединения в банке.</p>
      </section>}
      {options.payoff.length>0&&<section><h3>Сравнение досрочного погашения Kaspi</h3>
        {recommendedPayoff&&<p>По дате покупки и капиталу предпочтителен вариант «{recommendedPayoff.name}»{recommendedPayoff.preliminary?' по предварительной оценке':''}.</p>}
        {options.payoff.map(row=><FinancialRow key={row.name} name={row.name} value={forecastMoney(row.amount)}
          detail={row.plan?`Покупка: ${dayLabel(row.plan.estimate.reached)} · ОП ${row.at?.op.toFixed(2)??'—'} · капитал ${forecastMoney(row.at?.capital??0)} · ближайший платёж снизится на ${forecastMoney(row.reduction)} · упущенные проценты ${forecastMoney(row.interestLost??0)}${row.preliminary?' · предварительно':''}`:
          'Недостаточно свободных средств либо нужна сверенная детализация графика.'}/>)}
      </section>}
    </div>}
    {selected&&<a className="button ghost" download={`tenge-${selected.id}.csv`} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(savingsPlanCsv(monthlySavingsRows(data,selected.plan,[selected.plan.estimate.reached,goal.latest].sort().at(-1)!)))}>Помесячный расчёт выбранной стратегии</a>}
    {data.settings.archivedMonthlySavingPlan?.[period]&&<Disclosure summary="Прежние закреплённые суммы">
      {Object.entries(data.settings.archivedMonthlySavingPlan[period]).map(([id,value])=><p key={id}>
        {data.accounts.find(row=>row.id===id)?.name??id} · {money(value)}</p>)}
    </Disclosure>}
    {planning.hasPins&&<Button variant="outline" disabled={busy}
      onClick={clearPins}>Снять ручные закрепления</Button>}
  </div>;
  return compact?cards:<><p><strong>{planning.selected.name}</strong> · <Status tone={needsUpdate?'attention':'neutral'}>{label}</Status>
    {planning.active.termDecision?.renewalRate!==undefined&&<> · Условный план с переоткрытием БЦК под {planning.active.termDecision.renewalRate}%</>}</p><Disclosure summary="Сравнить стратегии">{cards}</Disclosure></>;
}
