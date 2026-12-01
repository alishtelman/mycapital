'use client';

import {housingTerm} from '../lib/housing-loan';
import type {HousingComparisonInput,HousingComparisonOutput} from '../lib/housing-comparison.worker';
import {Fragment,useEffect,useMemo,useState} from 'react';
import {largeOtbasyFrom,balance,cash,downPayment,first,goalHoldings,goalPurpose,goalValue,governmentAwards,loanScore,money,month,nextBccMaturity,primaryOtbasy,sum,usedReserve,type Data,type Goal} from '../lib/finance';
import {annualHousingRows,phasedRepair,compareSavingsRisks,compareSavingsContracts,compareSavingsStrategies,monthlySavingsRows,renewalEstimates,savingsPlanCsv,savingsActions,savingsCorrections,savingsSensitivity,type SavingsOptimization} from '../lib/savings-plan';
import {dayLabel,shortDate} from './dashboard';
import {Button} from './ui/button';
import ForecastChart from './forecast-chart';
import {capitalHistory} from '../lib/analytics-view';
import {Amount,Blank,Disclosure,FinancialRow,Progress,SectionHeading} from './ui/finance';

export function SavingsRoadmap({data,goal,day,optimized,updateTask,edit,strategies:strategyCards}:{data:Data;goal:Goal;day:string;optimized:SavingsOptimization;edit:()=>void;strategies?:React.ReactNode;
  updateTask:(id:string,name:string,date:string,done:boolean)=>void}){
  const horizon=goal.mortgageYears?(optimized.estimate.reached||optimized.estimate.rows.at(-1)?.date):optimized.estimate.reached;
  const displayEnd=[goal.latest,horizon??''].sort().at(-1)!;
  const rows=useMemo(()=>monthlySavingsRows(data,optimized,displayEnd),[data,optimized,displayEnd]);
  const annualRows=useMemo(()=>goal.mortgageYears?annualHousingRows(data,goal,optimized):[],[data,goal,optimized]);
  const [selectedMonth,setSelectedMonth]=useState<string|null>(null);
  const [showStrategies,setShowStrategies]=useState(false);
  const [showHousing,setShowHousing]=useState(false);
  const [housing,setHousing]=useState<HousingComparisonOutput|null>(null);
  const [housingError,setHousingError]=useState(false);
  useEffect(()=>{
    if(!showHousing||!goal.mortgageYears)return;
    const worker=new Worker(new URL('../lib/housing-comparison.worker.ts',import.meta.url),{type:'module'});
    worker.onmessage=({data:message}:MessageEvent<{result:HousingComparisonOutput}|{error:true}>)=>{
      if('result' in message)setHousing(message.result);
      else setHousingError(true);
    };
    worker.onerror=()=>setHousingError(true);
    worker.postMessage({data,goal,day,model:optimized.model} satisfies HousingComparisonInput);
    return ()=>worker.terminate();
  },[data,goal,day,optimized.model,showHousing]);
  const strategies=useMemo(()=>showStrategies?compareSavingsStrategies(data,goal,day,optimized):[],
    [data,day,goal,optimized,showStrategies]);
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
  const estimate=optimized.estimate;
  const holdings=goalHoldings(data,{...goal,date:day});
  const main=primaryOtbasy(data.accounts);
  const target=estimate.deadline?.target??downPayment(goal)+goal.reserve+(goal.renovation??0);
  const needDown=estimate.deadline?.requiredDown??downPayment(goal);
  const liquidForGoal=sum(data.accounts.filter(account=>goalPurpose(account)==='down'&&account.kind!=='otbasy'&&account.kind!=='market'&&
    (account.kind!=='bcc'||account.liquidity==='liquid'||!!account.maturity&&account.maturity<=day)).map(account=>goalValue(account,data.transactions)));
  const wife=data.accounts.find(account=>account.id===goal.familyAccount);
  const unmerged=goal.mortgageYears&&goal.familyPackage&&wife?goalValue(wife,data.transactions):0;
  const actualRenovation=Math.min(goal.renovation??0,Math.max(0,liquidForGoal-Math.max(0,needDown-holdings.otbasy+unmerged)));
  const opTarget=loanScore(goal)+goal.buffer;
  const forecastAt=estimate.deadline??estimate.latest;
  const loanAt=estimate.rows.find(row=>row.date===estimate.reached)??forecastAt;
  const staging=useMemo(()=>phasedRepair(goal,estimate),[goal,estimate]);
  const progress=target>0?Math.max(0,holdings.total/target*100):0;
  const shortage=Math.max(0,target-holdings.total);
  const actualSeries=capitalHistory(data,day).map(({date})=>{
    const historic=goalHoldings({...data,transactions:data.transactions.filter(entry=>entry.date<=date)},{...goal,date});
    return {date,actual:historic.downPaymentFunds+historic.cushion};
  });
  const chartRows=[...actualSeries.slice(0,-1),{...actualSeries.at(-1)!,projected:actualSeries.at(-1)!.actual},
    ...estimate.rows.filter(row=>row.date>day&&first(row.date)<=first(displayEnd))
      .map(row=>({date:row.date,projected:row.savings}))];
  const forecastCaption=[
    forecastAt?(forecastAt.deficit>0?`К желаемой дате не хватает ${money(forecastAt.deficit)} для полного бюджета цели.`:'К желаемой дате бюджет цели обеспечен по расчёту.'):null,
    forecastAt&&forecastAt.op<opTarget?`ОП ${forecastAt.op.toFixed(2)} к желаемой дате. ${forecastAt.op>=loanScore(goal)?'Минимальный ОП набран, пользовательский запас ещё нет.':`Минимум ${loanScore(goal).toFixed(2)}, цель с запасом ${opTarget.toFixed(2)}.`}`:null,
    estimate.reached?`Покупка по прогнозу — ${dayLabel(estimate.reached)}.`:'Дата покупки за горизонтом прогноза.',
  ].filter(Boolean).join(' ');
  const recommendations=[
    gaps&&gaps.cashDeficit>0?{title:`Добавить ${money(gaps.monthlyLowerBound)} в месяц`,detail:`Разрыв по накоплениям к ${dateLabel(goal.date)} — ${money(gaps.cashDeficit)}.`}:null,
    gaps&&gaps.opGap>0&&gaps.earlyOpContribution?{title:`Рассмотреть ранний взнос ${money(gaps.earlyOpContribution)}`,detail:`Расчёт для ОП к ${dateLabel(goal.date)} при текущей ставке. Используйте только свободные деньги.`}:null,
    ...tasks.filter(task=>!data.settings.roadmap?.[task.id]?.done&&/^(maturity|score|approval|debt):/.test(task.id)).map(task=>({
      title:task.name,detail:dateLabel(data.settings.roadmap?.[task.id]?.date??task.date),
    })),
  ].filter(item=>item!==null).slice(0,3);
  const columns=['Отбасы','Отбасы супруги','БЦК','Подушка','ЧДП','Накопления','ОП'];
  const detailedThrough=month(first(day),12);
  const laterYears=[...new Set(rows.filter(row=>row.period>=detailedThrough).map(row=>row.period.slice(0,4)))];
  const [expandedYear,setExpandedYear]=useState<string|null>(null);
  const periodValues=rows.map(row=>{
    const deposits=(predicate:(id:string)=>boolean)=>sum(row.deposits.filter(item=>predicate(item.id)).map(item=>item.amount));
    const kind=(id:string)=>data.accounts.find(account=>account.id===id)?.kind;
    const cushion=(id:string)=>!id||data.accounts.some(account=>account.id===id&&goalPurpose(account)==='cushion');
    const earlyDebt=sum(data.plans.filter(plan=>plan.status==='accepted'&&first(plan.date)===row.period)
      .flatMap(plan=>plan.items.filter(item=>item.group==='debt').map(item=>Math.max(0,item.amount-usedReserve(data.transactions,item.id)))));
    const values=[deposits(id=>id===main?.id&&!cushion(id)),deposits(id=>kind(id)==='otbasy'&&id!==main?.id&&!cushion(id)),
      deposits(id=>kind(id)==='bcc'&&!cushion(id)),deposits(cushion),earlyDebt,row.savings].map(money);
    return {row,values:[...values,row.op.toFixed(2)]};
  });
  const detailRow=rows.find(row=>row.period===selectedMonth);
  const monthDetail=detailRow&&<div className="goal-month-detail" aria-live="polite"><div className="section-head">
        <h3>Расчёт · {dayLabel(detailRow.period)}</h3>
        <Button variant="ghost" onClick={()=>setSelectedMonth(null)}>Закрыть расчёт</Button></div>
        <dl><dt>Начальный капитал</dt><dd>{money(detailRow.opening)}</dd><dt>Поступления · план / факт</dt><dd>{money(detailRow.income)} / {money(detailRow.actualIncome)}</dd>
          <dt>Расходы · план / факт</dt><dd>{money(detailRow.expenses)} / {money(detailRow.actualExpenses)}</dd>
          <dt>Обязательные платежи и покупки</dt><dd>{money(detailRow.obligations)}</dd><dt>На жизнь</dt><dd>{money(detailRow.living)}</dd>
          <dt>ЧДП Kaspi · базовый план</dt><dd>{money(0)}</dd>
          <dt>Продажи / госпремия</dt><dd>{money(detailRow.sale)} / {money(detailRow.bonus)}</dd>
          <dt>Ожидаемые проценты</dt><dd>{money(detailRow.interest)}</dd><dt>Доступный первоначальный взнос</dt><dd>{money(detailRow.availableDown)}</dd><dt>Доступный остаток</dt><dd>{money(detailRow.liquid)}</dd>
          <dt>Разрыв по взносу и подушке</dt><dd>{money(detailRow.deficit)}</dd><dt>Итоговый капитал с активами</dt><dd>{money(detailRow.capital)}</dd></dl>
        {detailRow.deposits.map(deposit=><FinancialRow key={deposit.id} name={deposit.name} detail={`${deposit.reason||'Пополнения'} · факт ${money(deposit.funded)}`} value={money(deposit.amount)}/>)}
        {estimate.deposits.filter(item=>first(item.date)===detailRow.period&&item.amount>0).map((item,index)=>
          <FinancialRow key={index} name={data.accounts.find(account=>account.id===item.account)?.name??'Подушка'}
            detail={dateLabel(item.date)+' · '+(item.reason??'Запланированный перевод')} value={money(item.amount)}/>)}
        {estimate.termActions.filter(item=>first(item.date)===detailRow.period).map((item,index)=>
          <FinancialRow key={index} name={item.action} detail={dateLabel(item.date)+(item.maturity?' · до '+dateLabel(item.maturity):'')} value={money(item.amount)}/>)}

      </div>;
  return <>
    <section className="card capital-summary goal-hero">
      <SectionHeading page title={goal.name} description={`Стоимость квартиры ${money(goal.price)}${goal.areaMin&&goal.areaMax?` · ${goal.areaMin}–${goal.areaMax} м²`: ''}`}
        action={<Button variant="outline" onClick={edit}>Изменить цель</Button>}/>
      <div className="goal-hero-value"><div><p>Капитал для цели</p><Amount className="large" value={holdings.total}/></div>
        <strong>{progress.toLocaleString('ru-KZ',{maximumFractionDigits:1})}%</strong></div>
      <Progress className="goal-progress" label="Доля накопленного капитала" value={progress}/>
      <p>Цель {money(target)} · осталось {money(shortage)}</p>
      <div className="goal-dates"><div><small>Желаемая покупка</small><strong>{dateLabel(goal.date)}</strong></div>
        <div><small>Покупка по прогнозу</small><strong>{estimate.reached?dateLabel(estimate.reached):'За горизонтом прогноза'}</strong></div></div>
    </section>
    <section className="card goal-section">
      <SectionHeading title="Условия готовности" description={`Прогноз на ${dateLabel(forecastAt?.date??goal.date)}`}/>
      <div className="goal-readiness">
        {[
          {name:'Первоначальный взнос',actual:money(goal.renovation?Math.min(needDown,Math.max(0,holdings.downPaymentFunds-unmerged)):holdings.downPaymentFunds),forecast:forecastAt?money(forecastAt.availableDown):'—',target:money(needDown)},
          ...(goal.renovation?[{name:'Ремонт, мебель и техника',actual:money(actualRenovation),forecast:forecastAt?money(forecastAt.availableRenovation):'—',target:money(goal.renovation)}]:[]),
          {name:'Финансовая подушка',actual:money(holdings.cushion),forecast:forecastAt?money(forecastAt.reserves):'—',target:money(goal.reserve)},
          {name:'ОП Отбасы',actual:main?main.score.toLocaleString('ru-KZ',{maximumFractionDigits:4}):'—',forecast:forecastAt?.op.toFixed(2)??'—',target:opTarget.toFixed(2)},
        ].map(metric=><div key={metric.name}><h3>{metric.name}</h3><strong>{metric.actual}</strong>
          <dl><dt>Прогноз</dt><dd>{metric.forecast}</dd><dt>Нужно</dt><dd>{metric.target}</dd></dl></div>)}
      </div>
      <p className="goal-note">Рынок в цели {money(holdings.market)} · депозиты в цели {money(holdings.otbasy+holdings.bcc)} · денежные счета {money(cash(data))}, из них выделено для цели {money(holdings.cashForGoal)}.</p>
      {main&&<p className="goal-note">Фактический ОП {main.scoreDate?'по сверке на '+dateLabel(main.scoreDate):'из записи без даты сверки'} · действующая договорная сумма {money(main.contract)}.</p>}
    </section>
    {estimate.familyConditional&&<p className="goal-note">Семейный прогноз условный до подтверждения права на госпремию и условий объединения. Плановые взносы и премии не входят в фактический капитал.</p>}
    {recommendations.length>0&&<section className="card goal-section">
      <SectionHeading title="Что поможет приблизить покупку"/>
      <ul className="goal-actions">{recommendations.map(item=><li key={item.title}><strong>{item.title}</strong><p>{item.detail}</p></li>)}</ul>
    </section>}
    <section className="card goal-section goal-chart"><SectionHeading title="Накопления к покупке"/>
      <ForecastChart rows={chartRows} actual="Доступные накопления · факт" projected="Доступные накопления · прогноз"
        target={target} desired={goal.date} reached={estimate.reached} caption={forecastCaption}/>
    </section>
    {strategyCards}
    <section className="card goal-section">
      <SectionHeading title="Помесячная дорожная карта"/>
      {periodValues.length>0?<div className="goal-table-wrap"><table className="goal-table">
        <thead><tr><th scope="col">Месяц</th>{columns.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{periodValues.filter(({row})=>row.period<detailedThrough||row.period.startsWith(expandedYear??"~")).map(({row,values})=>{
          const reached=!!estimate.reached&&row.period===first(estimate.reached);
          return <Fragment key={row.period}><tr className={reached?'goal-reached':undefined}>
            <th scope="row"><Button variant="ghost" aria-expanded={selectedMonth===row.period} onClick={()=>setSelectedMonth(selectedMonth===row.period?null:row.period)}>{dayLabel(row.period)}</Button>
              {reached&&<small>Цель по прогнозу</small>}</th>
            {values.map((value,index)=><td key={columns[index]}><span>{columns[index]}</span><strong>{value}</strong></td>)}
          </tr>{selectedMonth===row.period&&<tr className="goal-detail-row"><td colSpan={columns.length+1}>{monthDetail}</td></tr>}</Fragment>;
        })}</tbody>
      </table></div>:<Blank>В выбранном периоде нет будущих расчётных месяцев.</Blank>}
      {laterYears.map(year=>{
        const annual=rows.filter(row=>row.period>=detailedThrough&&row.period.startsWith(year)).at(-1)!;
        return <FinancialRow key={year} name={year} detail={`ОП ${annual.op.toFixed(2)} · проценты ${money(sum(rows.filter(row=>row.period.startsWith(year)).map(row=>row.interest)))} · госпремии ${money(sum(rows.filter(row=>row.period.startsWith(year)).map(row=>row.bonus)))} · ${expandedYear===year?'Свернуть месяцы':'Показать месяцы'}`} value={money(annual.capital)}
          onClick={()=>setExpandedYear(expandedYear===year?null:year)}/>;
      })}
    </section>
    <Disclosure className="card goal-details" summary="Подробности расчёта">
    {annualRows.length>0&&<Disclosure summary="Годовые суммы и остатки вкладов">
      {annualRows.map(row=><FinancialRow key={row.year} name={row.year} value={money(row.capital)}
        detail={`Новые накопления ${money(row.newSavings)} · Отбасы ${money(row.mainContributions)} · супруге ${money(row.familyContributions)} · размещения БЦК ${money(row.bccPlacements)} · из БЦК в Отбасы ${money(row.bccToOtbasy)} · остатки: Отбасы ${money(row.mainBalance)}, супруги ${money(row.familyBalance)}, БЦК ${money(row.bccBalance)} · проценты ${money(row.interest)} · премии ${money(row.bonuses)} · ОП ${row.op.toFixed(2)}`}/>)}
    </Disclosure>}
    {largeOtbasyFrom(goal)&&<p>До {dateLabel(largeOtbasyFrom(goal))} пополнения Отбасы ограничены остатком лимита госпремии.
      Для коммерческих вкладов в расчёте зарезервировано место под проценты в общем лимите 10 млн ₸, свободный остаток выше лимита остаётся ликвидным.</p>}
    <p>Порог ОП {loanScore(goal).toFixed(2)} · с вашим запасом {(loanScore(goal)+goal.buffer).toFixed(2)}. Семейный ОП требует сверки с банком. <a className="savings-source" href="https://hcsbk.kz/ru/faq/2562/2598/?SEC=2562">Условия Отбасы</a></p>
    {!goal.intermediate&&<p>Сейчас используется ОП из настроек цели. Для подтверждённого стандартного промежуточного займа действуют ориентиры 50% взноса и ОП от 5.</p>}
    <p>{optimized.termDecision?.renewalRate!==undefined&&<>Расчёт предполагает переоткрытие БЦК под {optimized.termDecision.renewalRate}% номинальных. Ставку и срок нужно подтвердить. </>}Продажи учитываются по введённой оценке выручки. Расчёт основывается на банком подтверждённых суммах госпремий, если они ещё ожидают зачисления.</p>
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
      {strategies.map(({id,name,estimate})=>{
        const at=estimate.deadline;
        return <Disclosure key={id} summary={<>{name} · {dateLabel(estimate.reached)}</>}>
          <dl>
            <dt>ОП к желаемой / альтернативной дате</dt><dd>{at?.op.toFixed(2)??'—'} / {estimate.latest?.op.toFixed(2)??'—'}</dd>
            <dt>Достижение минимального ОП</dt><dd>{dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal))?.date)}</dd>
            <dt>Достижение ОП с запасом</dt><dd>{dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal)+goal.buffer)?.date)}</dd>
            <dt>Готовность взноса</dt><dd>{dateLabel(estimate.rows.find(row=>row.availableDown>=row.requiredDown&&row.cashFloor>=0)?.date)}</dd>
            <dt>Готовность подушки</dt><dd>{dateLabel(estimate.rows.find(row=>row.reserves>=goal.reserve)?.date)}</dd>
            <dt>Накопления к желаемой дате</dt><dd>{at?money(at.savings):'—'}</dd>
            <dt>Проценты к желаемой дате</dt><dd>{at?money(at.interest):'—'}</dd>
            <dt>Разница с максимальными процентами среди стратегий</dt><dd>{at?money(benchmarkInterest-at.interest):'—'}</dd>
            <dt>Госпремии к желаемой дате</dt><dd>{at?money(at.bonus):'—'}</dd>
          </dl>
        </Disclosure>;
      })}
      {risks.length>0&&<Disclosure summary="Устойчивость плана">
        <p>Проверка альтернативного договора на дату покупки. При отказе в изменении действует текущая договорная сумма.</p>
        {risks.map(({name,estimate})=><FinancialRow key={name} name={name} value={dateLabel(estimate.reached)}
          detail={`ОП и взнос на ${dateLabel(goal.date)}: ${estimate.deadline?.op.toFixed(2)??'—'} / ${money(estimate.deadline?.availableDown??0)} · доступно для цели ${money(estimate.deadline?.savings??0)} · дефицит ${money(estimate.deadline?.deficit??0)}`}/>)}
      </Disclosure>}
      {contracts.length>0&&<Disclosure summary="Сравнить договорные суммы">
        <p>{goal.contractChangeDate?'Сценарная дата изменения договора — '+dateLabel(goal.contractChangeDate)+'.':'Прогноз покупки предполагает согласование новой договорной суммы к сделке.'} Условия и ставку займа после изменения подтвердит банк.</p>
        {contracts.map(({id,price,contract,estimate})=><FinancialRow key={id} name={`Объект ${money(price)} · договор ${money(contract)}`}
          detail={`Взнос готов ${dateLabel(estimate.rows.find(row=>row.availableDown>=row.requiredDown&&row.cashFloor>=0)?.date)} · ОП с запасом ${dateLabel(estimate.rows.find(row=>row.op>=loanScore(goal)+goal.buffer)?.date)} · на ${dateLabel(goal.date)} ОП ${estimate.deadline?.op.toFixed(2)??'—'}, взнос ${money(estimate.deadline?.availableDown??0)} · на ${dateLabel(goal.latest)} ОП ${estimate.latest?.op.toFixed(2)??'—'}, взнос ${money(estimate.latest?.availableDown??0)}`}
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
    <p>ОП = банковское вознаграждение × 1 000 ÷ договорная сумма. Для Отбасы применяем расчётную базу 30/360, для БЦК — оценку Actual/365 по номинальной ставке. Условия будущих вкладов сценарные. Сравнение использует набор вариантов размещения, а не полный перебор всех сумм.</p>
    <Disclosure summary="Полный денежный поток по месяцам">
      {rows.map(row=><FinancialRow key={row.period} name={dayLabel(row.period)} value={money(row.capital)}
        detail={`Начальный капитал ${money(row.opening)} · доходы ${money(row.income)} · расходы ${money(row.expenses)} · продажи ${money(row.sale)} · проценты ${money(row.interest)} · госпремия ${money(row.bonus)}`}/>)}
    </Disclosure>
    {goal.mortgageYears&&forecastAt&&<p>Прогноз ОП на {dateLabel(forecastAt.date)} · по текущему договору {forecastAt.opCurrentContract.toFixed(2)} · по будущей сумме {forecastAt.opFutureContract.toFixed(2)} · с условным объединением {forecastAt.opFamilyFuture.toFixed(2)}.</p>}
    {goal.mortgageYears&&<section>
      <SectionHeading title="Готовность к покупке и ипотеке"/>
      <dl>
        <dt>Взнос, ОП и подушка</dt><dd>{dateLabel(estimate.purchaseReady)}</dd>
        <dt>Вместе с полным ремонтом</dt><dd>{dateLabel(estimate.renovationReady)}</dd>
        <dt>С комфортным платежом до {money(goal.comfortablePayment??70_000_000)}</dt><dd>{dateLabel(estimate.reached)}</dd>
      </dl>
      {loanAt&&loanAt.mortgagePayment!==null&&<p>На {dateLabel(loanAt.date)} кредит {money(loanAt.mortgagePrincipal)} ·
        платеж {money(loanAt.mortgagePayment)} в месяц · {loanAt.mortgageRate}% · {loanAt.mortgageYears} лет.</p>}
      {loanAt&&goal.mortgageYears>(housingTerm(loanAt.op)?.years??0)&&
        <p role="status">Выбранный срок {goal.mortgageYears} лет превышает лимит при ОП {loanAt.op.toFixed(2)}. В расчёте применяется допустимый срок {loanAt.mortgageYears||'—'}.</p>}
      {staging&&<p>Поэтапный ремонт возможен после покупки {dateLabel(staging.date)}. При остатке после расходов {money(staging.spare)} в месяц недостающие {money(staging.gap)} можно накопить примерно за {staging.months} мес.</p>}
      <Button variant="outline" onClick={()=>{setHousing(null);setHousingError(false);setShowHousing(!showHousing);}} aria-expanded={showHousing}>Сравнить ОП, платежи и ремонт</Button>
      {showHousing&&housingError&&<p role="status">Сравнение не удалось рассчитать. Закройте и откройте его повторно.</p>}
      {showHousing&&!housing&&!housingError&&<p role="status">Рассчитываем ипотечные сценарии…</p>}
      {showHousing&&housing&&<>
        {housing.byOp.map(({term,scoreDate,ready,purchase})=>{
          const at=ready??purchase;
          return <FinancialRow key={term.op} name={`ОП ${term.op} · ${term.rate}% · до ${term.years} лет`}
            value={dateLabel(scoreDate)} detail={at&&at.mortgagePayment!==null?`Покупка ${dateLabel(at.date)} · капитал ${money(at.capital)} · кредит ${money(at.mortgagePrincipal)} · платёж ${money(at.mortgagePayment)} · на жизнь после обязательств ${money((at.mortgageBudget?.stable??0)-(at.mortgageBudget?.obligations??0)-at.mortgagePayment)}`:'Подходящей даты в расчётном горизонте нет'}/>;
        })}
        {housing.byPayment.map(({payment,date})=><FinancialRow key={payment} name={`Лимит ${money(payment)} в месяц`} value={dateLabel(date)}/>)}
        <FinancialRow name="Ремонт за 20 млн ₸" value={dateLabel(housing.repair20.date)}
          detail={`С полным ремонтом ${dateLabel(housing.repair20.renovationReady)} · дефицит к желаемой дате ${money(housing.repair20.deficit)}`}/>
      </>}
    </section>}
    {rows.length>0&&<Button variant="outline" onClick={exportPlan}>Скачать прогноз CSV</Button>}
    <Disclosure summary="Дорожная карта"><div>
      {tasks.map(task=>{
        const saved=data.settings.roadmap?.[task.id];
        const date=saved?.date??task.date,done=Boolean(saved?.done);
        return <FinancialRow key={task.id} name={task.name}
          detail={<>{shortDate(date)} · {dayLabel(date)} · {task.detail}{done?' · выполнено':''}</>}
          value={task.amount?money(task.amount):undefined} onClick={()=>updateTask(task.id,task.name,date,done)}/>;
      })}
    </div></Disclosure>
    </Disclosure>
  </>;
}
