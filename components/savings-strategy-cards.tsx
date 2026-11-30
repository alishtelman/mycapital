'use client';

import {days,effectiveDebt,first,forecast,goalPurpose,loanScore,money,otbasyYield,sum,type Data,type Goal,type SavingsStrategy} from '../lib/finance';
import {recommendRenewalTopup,type automaticSavings} from '../lib/savings-plan';
import {useId,useMemo,useState} from 'react';
import {selectInstallmentPositions,simulateInstallmentPayoff} from '../lib/installment-positions';
import {dayLabel} from './dashboard';
import {Button} from './ui/button';
import {Disclosure,Status,forecastMoney} from './ui/finance';

const advantages={
  yield:'Больше свободы для доходных вкладов при минимальном ОП.',
  balanced:'Запас по ОП при сохранении возможности использовать БЦК.',
  conservative:'Больше запаса, если поступления или ставки изменятся.',
};

export function SavingsStrategyCards({data,goal,day,period,planning,busy,apply,compact=false}:{compact?:boolean;data:Data;goal:Goal;day:string;period:string;
  planning:ReturnType<typeof automaticSavings>;busy:boolean;apply:(strategy:SavingsStrategy)=>void}){
  const group=useId();
  const [preview,setPreview]=useState<SavingsStrategy>();
  const [showOptions,setShowOptions]=useState(false);
  const options=useMemo(()=>{
    if(!showOptions)return null;
    const debt=data.debts.find(row=>row.kaspiMode==='aggregate'&&effectiveDebt(row,data).balance>0);
    const selection=debt?selectInstallmentPositions(data,debt,5_000_000,'count'):null;
    const {active,activeGoal}=planning;
    let payoff:null|ReturnType<typeof forecast>=null;
    if(debt&&selection?.spent){
      try{
        const preview=simulateInstallmentPayoff(data,debt,day,selection);
        if(preview)payoff=forecast(preview,activeGoal,day,active.model,active.share===100?{allOtbasy:true}:{});
      }catch{/* Updated bank schedules can make a prior selection invalid. */}
    }
    const bcc=data.accounts.find(row=>row.kind==='bcc'&&row.liquidity==='term'&&row.maturity>=day&&row.nominal);
    const renewal=bcc?recommendRenewalTopup(data,activeGoal,day,active.model,active.estimate,bcc.id,bcc.maturity,bcc.termMonths||3,bcc.nominal!):null;
    return {debt,selection,payoff,bcc,renewal};
  },[showOptions,data,day,planning]);
  const deadline=planning.active.estimate.deadline;
  const target=loanScore(planning.activeGoal)+planning.activeGoal.buffer;
  const mainOtbasy=[...data.accounts].filter(row=>row.kind==='otbasy'&&row.goalIncluded!==false).sort((a,b)=>b.contract-a.contract)[0];
  const otReturn=mainOtbasy&&otbasyYield(100_000_000,mainOtbasy.rate,day,goal.date);
  const early=deadline&&deadline.op<target&&mainOtbasy&&otReturn
    ?Math.ceil((target-deadline.op)*(mainOtbasy.futureContract||mainOtbasy.contract)*100_000_000/(1000*otReturn)):0;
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
    <p><Status tone={needsUpdate?'attention':'success'}>{label}</Status> · {planning.selected.name}</p>
    {!compact&&<p>Рекомендация Tenge — <strong>{planning.recommended.name}</strong>. Суммы ниже относятся к {dayLabel(period)}. ОП, накопления и доход показаны на расчётную дату покупки или на допустимую дату, если условий ещё не хватает.</p>}
    {planning.hasPins&&<p>Будущие суммы закреплены вручную. Применение стратегии перенесёт эти суммы в архив и обновит весь план. Проведённые операции и принятые резервы сохранятся.</p>}
    {!compact&&deadline&&deadline.deficit>0&&<p>К желаемой дате на взнос и подушку не хватает {money(deadline.deficit)}. Ориентир дополнительного остатка — {money(Math.ceil(deadline.deficit/Math.max(1,Math.ceil(days(day,goal.date)/30.44))))} в месяц.</p>}
    {!compact&&early>0&&<p>Чтобы закрыть разрыв по ОП проверьте ранний перевод в Отбасы порядка {money(early)}. Оценка предполагает перевод сейчас и сохранение обязательных резервов.</p>}
    {same&&<p>Три стратегии дают одинаковое распределение при текущих ставках, сроках вкладов и платежах.</p>}
    <div className="strategy-cards">
      {statuses.map(profile=>{
        const {estimate}=profile.plan;
        const active=mode===profile.id&&!planning.hasPins;
        return <label className="strategy-card" key={profile.id}>
          <span className="strategy-title">
            <input type="radio" name={group} checked={selected?.id===profile.id} onChange={()=>setPreview(profile.id)}/>
            <strong>{profile.name}</strong>
          </span>
          {profile.id===planning.recommended.id&&<Status tone="success">Рекомендуем</Status>}
          {active&&<Status>Действует</Status>}
          <dl>
            <dt>Прогноз покупки</dt><dd>{estimate.reached?dayLabel(estimate.reached):'За горизонтом'}</dd>
            <dt>ОП · цель / прогноз</dt><dd>{profile.target.toLocaleString('ru-KZ')} / {profile.end?.op.toLocaleString('ru-KZ',{maximumFractionDigits:2})??'—'}</dd>
            <dt>Накопления</dt><dd>{profile.end?forecastMoney(profile.end.savings):'—'}</dd>
            <dt>Доход по вкладам</dt><dd>{profile.end?forecastMoney(profile.end.interest):'—'}</dd>
          </dl>
          <p>{advantages[profile.id]}</p>
          {estimate.reached>goal.latest&&<p>Покупка позже допустимого срока.</p>}
          {profile.plan.liquidity>0&&<p>Кассовый разрыв к желаемой дате {forecastMoney(profile.plan.liquidity)}.</p>}
          {profile.end&&profile.end.op<loanScore(goal)&&<p>По прогнозу минимальный ОП ещё не достигнут.</p>}
        </label>;
      })}
    </div>
    {selected&&<div className="strategy-preview">
      {!compact&&<>
        <h3>Распределение по выбранной стратегии · {dayLabel(period)}</h3>
        <dl>{selected.contributions.map(row=><div key={row.id}><dt>{row.name}</dt><dd>{forecastMoney(row.amount)}</dd></div>)}
          <div><dt>Досрочное погашение в базовом плане</dt><dd>{money(0)}</dd></div>
        </dl>
      </>}
      <Button disabled={busy||mode===selected.id&&!planning.hasPins} onClick={()=>apply(selected.id)}>
        {mode===selected.id&&!planning.hasPins?'Стратегия действует':'Применить выбранную стратегию'}
      </Button>
    </div>}
    {!compact&&<Button variant="outline" onClick={()=>setShowOptions(!showOptions )}>Почему именно так?</Button>}
    {showOptions&&options&&<div>
      {options.bcc&&<p>БЦК после окончания текущего вклада: {options.renewal
        ?`если удастся переоткрыть под ${options.bcc.nominal}% номинальных, расчёт допускает доплату до ${money(options.renewal.topup)} при ОП ${options.renewal.op.toFixed(2)}. Подтвердите новую ставку и срок.`
        :'в план включены условия действующего вклада. Для нового размещения подтвердите ставку и срок.'}</p>}
      {options.debt&&<p>Kaspi: рекомендовано 0 ₸ дополнительного погашения при 0% годовых. {options.selection?.spent
        ?`Если хотите уменьшить число договоров, из бюджета 50 000 ₸ можно направить ${money(options.selection.spent)} и закрыть ${options.selection.chosen.length}. ${options.payoff?.reached?'Покупка по оценке — '+dayLabel(options.payoff.reached)+'.':'Для пересчёта даты нужен сверенный индивидуальный график.'}`
        :'Для выборочного закрытия нужна актуальная детализация договоров.'}</p>}
    </div>}
    {data.settings.archivedMonthlySavingPlan?.[period]&&<Disclosure summary="Прежние закреплённые суммы">
      {Object.entries(data.settings.archivedMonthlySavingPlan[period]).map(([id,value])=><p key={id}>
        {data.accounts.find(row=>row.id===id)?.name??id} · {money(value)}</p>)}
    </Disclosure>}
    {(mode!=='automatic'||planning.hasPins)&&<Button variant="outline" disabled={busy}
      onClick={()=>apply('automatic')}>Вернуться к автоматическому плану</Button>}
  </div>;
  return compact?cards:<Disclosure summary="Стратегия накоплений">{cards}</Disclosure>;
}
