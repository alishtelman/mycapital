'use client';

import {useMemo,useState} from 'react';
import {balance,governmentAwards,loanScore,money,month,nextBccMaturity,type Data,type Goal} from '../lib/finance';
import {compareRiskProfiles,compareSavingsRisks,compareSavingsContracts,compareSavingsStrategies,monthlySavingsRows,renewalEstimates,savingsPlanCsv,savingsActions,savingsCorrections,savingsSensitivity,type SavingsOptimization} from '../lib/savings-plan';
import {dayLabel,shortDate} from './dashboard';
import {Button} from './ui/button';
import {Amount,Blank,Disclosure,FinancialRow,SectionHeading,Status} from './ui/finance';

export function SavingsRoadmap({data,goal,day,optimized,updateTask}:{data:Data;goal:Goal;day:string;optimized:SavingsOptimization;
  updateTask:(id:string,name:string,date:string,done:boolean)=>void}){
  const rows=useMemo(()=>monthlySavingsRows(data,optimized,[goal.latest,optimized.estimate.reached].sort().at(-1)!),[data,optimized,goal.latest]);
  const [showStrategies,setShowStrategies]=useState(false);
  const strategies=useMemo(()=>showStrategies?compareSavingsStrategies(data,goal,day,optimized):[],
    [data,day,goal,optimized,showStrategies]);
  const riskProfiles=useMemo(()=>showStrategies?compareRiskProfiles(data,goal,day,optimized):[],[data,goal,day,optimized,showStrategies]);
  const risks=useMemo(()=>showStrategies?compareSavingsRisks(data,goal,day,optimized.model):[],[data,goal,day,optimized.model,showStrategies]);
  const contracts=useMemo(()=>showStrategies?compareSavingsContracts(data,goal,day,optimized.model):[],
    [data,day,goal,optimized.model,showStrategies]);
  const year=day.slice(0,4);
  const premiumBase=(data.settings.mrp[year]??0)*200;
  const awards=governmentAwards(data).filter(award=>String(award.year)===year);
  const otbasy=data.accounts.filter(account=>account.kind==='otbasy');
  const renewals=data.accounts.filter(account=>account.kind==='bcc'&&account.liquidity==='term'&&account.maturity>=day&&account.termMonths)
    .map(account=>{
      const from=nextBccMaturity(account,day);
      const principal=balance(account,data.transactions);
      const nominal=account.nominal||0;
      return {account,from,principal,options:nominal>2?renewalEstimates(principal,from,month(from,account.termMonths!),[nominal-2,nominal,nominal+2]):[]};
    });
  const dateLabel=(date:string|undefined)=>date?shortDate(date)+' '+date.slice(0,4):'—';
  const benchmarkInterest=Math.max(0,...strategies.map(({estimate})=>estimate.deadline?.interest??0));
  function exportPlan(){
    const url=URL.createObjectURL(new Blob([savingsPlanCsv(rows)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='tenge-forecast.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const tasks=useMemo(()=>savingsActions(data,goal,day,optimized),[data,goal,day,optimized]);
  const gaps=useMemo(()=>savingsCorrections(data,goal,day,optimized),[data,goal,day,optimized]);
  const sensitivity=useMemo(()=>savingsSensitivity(data,goal,day,optimized.model),[data,goal,day,optimized.model]);
  return <section className="card">
    <SectionHeading title="План накоплений по месяцам" description="Прогноз на основе ваших остатков, календаря и условий вкладов."/>
    <p><Status tone={optimized.coverage?'success':'attention'}>{optimized.coverage?'Все условия модели к желаемой дате выполнены':'К желаемой дате остаются ограничения'}</Status></p>
    <p>По прогнозу {optimized.estimate.reached?dayLabel(optimized.estimate.reached):'нет даты в ближайшие 36 месяцев'} · желаемый срок {dayLabel(goal.date)}–{dayLabel(goal.latest)}.</p>
    <p>Порог ОП {loanScore(goal).toFixed(2)} · с вашим запасом {(loanScore(goal)+goal.buffer).toFixed(2)}. Семейный ОП требует сверки с банком. <a className="savings-source" href="https://hcsbk.kz/ru/faq/2562/2598/?SEC=2562">Условия Отбасы</a></p>
    {!goal.intermediate&&<p>Сейчас используется ОП из настроек цели. Для подтверждённого стандартного промежуточного займа действуют ориентиры 50% взноса и ОП от 5.</p>}
    <p>Продажи учитываются по введённой оценке выручки. Расчёт основывается на банком подтверждённых суммах госпремий, если они ещё ожидают зачисления.</p>
    {(otbasy.length>0||renewals.length>0)&&<div className="flow-day">
      <h3>Что проверить по вкладам</h3>
      {otbasy.map(account=>{
        const award=awards.find(row=>row.account===account.id);
        if(award?.actual)return null;
        const room=Math.max(0,premiumBase-Math.max(0,(award?.eligible??0)-(award?.credited??0)));
        const limit=premiumBase?money(award?.eligibilityConfirmed?room:premiumBase):'лимита по МРП';
        return <p key={account.id}><strong>{account.name}.</strong>{!account.opened?' Подтвердите открытие вклада.':''}
          {' '}{award?.eligibilityConfirmed&&premiumBase
            ? `До конца ${year} года осталось внести ${limit} для заполнения поощряемого лимита.`
            : `До конца ${year} года ориентир — до ${limit}. Сверьте право на премию и остаток лимита в банке.`}</p>;
      })}
      {renewals.map(({account,from})=><p key={account.id}><strong>{account.name}.</strong> Действующий вклад можно пополнять по условиям договора до окончания срока {dateLabel(from)}.
        После окончания можно открыть новый вклад. Сравните новую ставку, срок возврата и влияние более позднего перевода в Отбасы на ОП.</p>)}
    </div>}
    {gaps&&<Disclosure summary="Почему меняется срок и что можно сделать">
      <dl>
        <dt>Нехватка взноса и подушки</dt><dd><Amount value={gaps.cashDeficit}/></dd>
        <dt>Разрыв ОП с запасом</dt><dd>{gaps.opGap.toFixed(2)}</dd>
        <dt>Кассовый разрыв до срока</dt><dd><Amount value={gaps.liquidity}/></dd>
      </dl>
      {gaps.cashDeficit>0&&<p>Чтобы сократить денежный разрыв, нужен дополнительный чистый поток порядка {money(gaps.monthlyLowerBound)} в месяц без учёта процентов и ОП.</p>}
      {gaps.additionalMonthly!==null&&gaps.additionalMonthly>0&&<p>Пересчёт показывает вариант с дополнительными {money(gaps.additionalMonthly)} чистыми в начале каждого месяца. Для него проверен сценарий с пределом до 90% ранних пополнений Отбасы.</p>}
      {gaps.opGap>0&&gaps.earlyOpContribution!==null&&<p>Для закрытия разрыва по ОП по отдельности расчёт требует раннего взноса порядка {money(gaps.earlyOpContribution)} на самый доходный вклад Отбасы при текущей ставке и сроке.</p>}
      {gaps.liquidity>0&&<p>Оставьте в доступных деньгах минимум {money(gaps.liquidity)} дополнительно или перенесите ближайший расход на дату после его финансирования.</p>}
      {gaps.priceLimit!==null&&gaps.cashDeficit>0&&<p>По сумме взноса ориентир цены — до {money(gaps.priceLimit)} при цене и доле взноса выбранного сценария. ОП и платёжеспособность проверяются отдельно.</p>}
      {gaps.lateDeficit!==undefined&&<p>К {dayLabel(goal.latest)} ожидаемый дефицит {money(gaps.lateDeficit)}, ОП {gaps.lateOp?.toFixed(2)}.</p>}
      {sensitivity.withoutSales&&<p>Без плановых продаж дефицит к желаемой дате {money(sensitivity.withoutSales.deficit)}.</p>}
      {!!sensitivity.verifiedBonus?.bonus&&sensitivity.verifiedBonus.bonus!>(optimized.end?.bonus??0)&&<p>Если премии с проверенными условиями будут зачислены, в сценарии они составят до {money(sensitivity.verifiedBonus.bonus)}. Банк подтвердит сумму отдельно.</p>}
    </Disclosure>}
    <Disclosure summary="Сравнить стратегии накоплений">
      <p>Варианты продажи используют текущую оценку за вычетом указанной комиссии. Это сравнение не создаёт операций и не меняет ваш план.</p>
      {!showStrategies&&<Button variant="outline" onClick={()=>setShowStrategies(true)}>Рассчитать стратегии</Button>}
      {riskProfiles.map(({id,name,target,plan})=><Disclosure key={id}
        summary={`${name}${id==='balanced'?' · основной план':''} · ОП от ${target.toFixed(2)} · ${dateLabel(plan.estimate.reached)}`}>
        <p>ОП к желаемой дате {plan.end?.op.toFixed(2)??'—'} · доход по вкладам {money(plan.end?.interest??0)} · разрыв {money(plan.end?.deficit??0)}.</p>
        {monthlySavingsRows(data,plan,month(day,3)).filter(row=>row.period>=day.slice(0,7)+'-01').map(row=><div key={row.period}>
          <h3>{dayLabel(row.period)}</h3>
          {row.deposits.map(deposit=><FinancialRow key={deposit.id} name={deposit.name} value={money(deposit.amount)}/>)}
          <FinancialRow name="Досрочное погашение" detail="Базовый сценарий сохраняет график рассрочек" value={money(0)}/>
        </div>)}
      </Disclosure>)}
      {strategies.map(({id,name,estimate})=>{
        const at=estimate.deadline;
        return <Disclosure key={id} summary={<>{name} · {dateLabel(estimate.reached)}</>}>
          <dl>
            <dt>ОП к желаемой / альтернативной дате</dt><dd>{at?.op.toFixed(2)??'—'} / {estimate.latest?.op.toFixed(2)??'—'}</dd>
            <dt>Достижение минимального ОП</dt><dd>{dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal))?.date)}</dd>
            <dt>Достижение ОП с запасом</dt><dd>{dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal)+goal.buffer)?.date)}</dd>
            <dt>Готовность взноса</dt><dd>{dateLabel(estimate.rows.find(row=>row.availableDown>=row.target-goal.reserve&&row.cashFloor>=0)?.date)}</dd>
            <dt>Готовность подушки</dt><dd>{dateLabel(estimate.rows.find(row=>row.reserves>=goal.reserve)?.date)}</dd>
            <dt>Накопления к желаемой дате</dt><dd>{at?money(at.savings):'—'}</dd>
            <dt>Проценты к желаемой дате</dt><dd>{at?money(at.interest):'—'}</dd>
            <dt>Разница с максимальными процентами среди стратегий</dt><dd>{at?money(benchmarkInterest-at.interest):'—'}</dd>
            <dt>Госпремии к желаемой дате</dt><dd>{at?money(at.bonus):'—'}</dd>
          </dl>
        </Disclosure>;
      })}
      {risks.length>0&&<Disclosure summary="Что изменится при меньших доходах или росте расходов">
        {risks.map(({name,estimate})=><FinancialRow key={name} name={name} value={dateLabel(estimate.reached)}
          detail={`ОП ${estimate.deadline?.op.toFixed(2)??'—'} · разрыв ${money(estimate.deadline?.deficit??0)}`}/>)}
      </Disclosure>}
      {contracts.length>0&&<Disclosure summary="Сравнить договорные суммы">
        <p>Изменение договора моделируется с начала прогноза. Условия и ставку займа после изменения подтвердит банк.</p>
        {contracts.map(({id,price,contract,estimate})=><FinancialRow key={id} name={`Объект ${money(price)} · договор ${money(contract)}`}
          detail={`ОП ${loanScore(goal)}: ${dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal))?.date)} · ОП с запасом: ${dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal)+goal.buffer)?.date)}`}
          value={dateLabel(estimate.reached)}/>)}
      </Disclosure>}
    </Disclosure>
    {renewals.length>0&&<Disclosure summary="Оценить переоткрытие срочного вклада">
      <p>Это оценки процентов на текущий остаток при трёх номинальных ставках. Фактическую ставку и доступность денег к сделке проверьте перед переоткрытием.</p>
      {renewals.map(({account,from,principal,options})=><div key={account.id}>
        <p>{account.name} · {dateLabel(from)} · {money(principal)}</p>
        {options.map(option=><FinancialRow key={option.rate} name={option.rate.toLocaleString('ru-KZ')+'% годовых'} value={money(option.interest)}/>)}
      </div>)}
    </Disclosure>}
    <Disclosure summary="Как рассчитан прогноз?">
      <p>В помесячной таблице показаны исходный капитал, движения, остаток и условия готовности. Процентные ставки будущих вкладов и семейный ОП требуют подтверждения.</p>
      {rows.length>0&&<Button variant="outline" onClick={exportPlan}>Скачать прогноз CSV</Button>}
    </Disclosure>
    {!rows.length&&<Blank>В выбранном периоде нет будущих расчётных месяцев.</Blank>}
    {rows.map((row,index)=><Disclosure key={row.period} open={index===0||undefined} summary={<>{dayLabel(row.period)} · <Amount value={row.savings}/></>}>
      <dl className="savings-month-figures">
        <dt>{index===0?'Капитал на дату расчёта':'Начальный капитал'}</dt><dd><Amount value={row.opening}/></dd>
        <dt>Поступления · план / факт</dt><dd><Amount value={row.income}/> / <Amount value={row.actualIncome}/></dd>
        <dt>Расходы · план / факт</dt><dd><Amount value={row.expenses}/> / <Amount value={row.actualExpenses}/></dd>
        {row.sale>0&&<><dt>Продажа активов · план</dt><dd><Amount value={row.sale}/></dd></>}
        <dt>Ожидаемые проценты</dt><dd><Amount value={row.interest}/></dd>
        {row.bonus>0&&<><dt>Госпремия по данным банка</dt><dd><Amount value={row.bonus}/></dd></>}
        <dt>Доступный остаток</dt><dd><Amount value={row.liquid}/></dd>
        <dt>Нехватка взноса и подушки</dt><dd><Amount value={row.deficit}/></dd>
        <dt>Прогноз ОП</dt><dd>{row.op.toFixed(2)}</dd>
        <dt>Итоговые накопления к цели</dt><dd><Amount value={row.savings}/></dd>
        <dt>Итоговый капитал с активами</dt><dd><Amount value={row.capital}/></dd>
      </dl>
      <p>План показывает будущие операции с даты расчёта. Факт включает записанные операции бюджетного месяца.</p>
      {row.deposits.map(deposit=><FinancialRow key={deposit.id} name={deposit.name}
        detail={(deposit.reason||(deposit.funded?'Записанный перевод':'Пополнение не запланировано'))+' · факт '+money(deposit.funded)}
        value={<Amount value={deposit.amount}/>}/>)}
    </Disclosure>)}
    <Disclosure summary="Дорожная карта"><div>
      {tasks.map(task=>{
        const saved=data.settings.roadmap?.[task.id];
        const date=saved?.date??task.date,done=Boolean(saved?.done);
        return <FinancialRow key={task.id} name={task.name}
          detail={<>{shortDate(date)} · {dayLabel(date)} · {task.detail}{done?' · выполнено':''}</>}
          value={task.amount?money(task.amount):undefined} onClick={()=>updateTask(task.id,task.name,date,done)}/>;
      })}
    </div></Disclosure>
  </section>;
}
