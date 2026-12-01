'use client';
import {Amount,Disclosure,FinancialRow,PaymentRow,Progress,SectionHeading,Status,forecastMoney} from './ui/finance';
import {Activity,ArrowDownLeft,ArrowLeftRight,ArrowUpRight,ChevronLeft,ChevronRight,Landmark,ShieldCheck,ShoppingBag,Wallet} from 'lucide-react';
import {largeOtbasyFrom,primaryGoal,addDays,balance,calendar,cash,reserved,dailyBudget,depositTransfers,purchaseDownPayment,primaryOtbasy,dueDate,entryMonth,first,forecast,goalHoldings,governmentAwards,livingReserve,loanScore,money,month,nextBccMaturity,remainingEvent,sum,type Data,type Event,type Goal} from '../lib/finance';
import {safeEnvelopeSpending} from '../lib/envelopes';
import {bccPlacementBreakdown,nextMonthPlan} from '../lib/month-plan';
import {Button} from './ui/button';
import {MoneyRing,type MoneySlice} from './ui/money-ring';

const chartColors=['#35b68e','#63a3e9','#e3ae56','#a58ce1','#dc8bb5'];
const chartRemainder='var(--money-chart-remainder)';
const capitalKinds=[
  ['cash','Деньги на счетах'],['otbasy','Отбасы'],['bcc','Депозиты БЦК'],
  ['market','Золото и инвестиции'],['reserve','Подушка'],
] as const;
export const shortDate=(date:string)=>date?new Date(date+'T12:00:00+05:00').toLocaleDateString('ru-KZ',{day:'numeric',month:'long',timeZone:'Asia/Almaty'}):'Дата не задана';
export const dayLabel=(date:string)=>date?new Date(date+'T12:00:00+05:00').toLocaleDateString('ru-KZ',{month:'short',year:'numeric',timeZone:'Asia/Almaty'}):'—';
export const kinds={cash:Wallet,reserve:ShieldCheck,otbasy:Landmark,bcc:Landmark,market:Activity};

function savingsRows(data:Data,prediction:ReturnType<typeof forecast>|null,period:string,standard:ReturnType<typeof nextMonthPlan>['savings']){
  const saved=data.settings.monthlySavingPlan?.[period];
  const cushionRows=(prediction?.deposits??[]).filter(row=>first(row.date)===period&&!standard.some(account=>account.id===row.account));
  const cushions=[...Map.groupBy(cushionRows,row=>row.account)].map(([account,rows])=>{
    const transferred=account?depositTransfers(data,account,period):0;
    return {id:account,name:data.accounts.find(a=>a.id===account)?.name??'Финансовая подушка',
      transferred,suggested:transferred+sum(rows.map(row=>row.amount))};
  });
  return [...standard,...cushions].map(row=>({...row,amount:Math.max(0,(prediction?.managed?row.suggested:saved?.[row.id]??row.suggested)-row.transferred)}));
}

export function Dashboard({data:d,date,go,updateBalance,income,expense,transfer,purchase,prediction,openPayment,openMonth}:{data:Data;date:string;go:(page:string)=>void;updateBalance:()=>void;income:(event?:Event)=>void;expense:()=>void;transfer:()=>void;purchase:()=>void;prediction:ReturnType<typeof forecast>|null;openPayment:(event:Event)=>void;openMonth:(period:string)=>void}){
  const goal=primaryGoal(d.goals);
  const spending=dailyBudget(d,date);
  const safe=safeEnvelopeSpending(d,date,spending);
  const holdings=goal?goalHoldings(d,{...goal,date}):null;
  const target=goal?purchaseDownPayment(goal,primaryOtbasy(d.accounts)?.contract??0)+goal.reserve+(goal.renovation??0):0;
  const goalPercent=target>0?Math.max(0,Math.min(100,(holdings?.total??0)/target*100)):0;
  const capitalSlices=capitalKinds.map(([kind,label],index)=>({
    id:kind,label,color:chartColors[index],
    value:sum(d.accounts.filter(account=>account.kind===kind).map(account=>balance(account,d.transactions))),
  }));
  const cashBalance=capitalSlices[0].value;
  const safeSlices:MoneySlice[]=[{id:'safe',label:'Можно потратить',value:safe,color:chartColors[1]}];
  if(cashBalance>safe)safeSlices.push({id:'other',label:'Остальные деньги на счетах',value:cashBalance-safe,color:chartRemainder});
  const goalSlices=[
    {id:'saved',label:'Собрано',value:holdings?.total??0,color:chartColors[0]},
    {id:'left',label:'Осталось накопить',value:Math.max(0,target-(holdings?.total??0)),color:chartRemainder},
  ];
  const upcoming=calendar(d,month(date,-1),addDays(date,30)).filter(e=>e.kind==='expense'&&remainingEvent(e,d.transactions)>0)
    .sort((a,b)=>dueDate(a).localeCompare(dueDate(b)));
  const nextPlan=nextMonthPlan(d,date,prediction);
  const deposits=savingsRows(d,prediction,nextPlan.period,nextPlan.savings).filter(row=>row.amount>0);
  const depositTotal=sum(deposits.map(row=>row.amount));
  const advice=[
    spending.shortage>0?{name:'Проверьте покрытие обязательных платежей',action:()=>go('calendar')}:null,
    !d.settings.monthlySavingPlan?.[nextPlan.period]&&deposits.length?{name:'Проверьте план следующего месяца',action:()=>openMonth(nextPlan.period)}:null,
    goal&&prediction?.deadline?.deficit?{name:'Посмотрите, что сдвигает дату покупки',action:()=>go('analytics')}:null,
  ].filter(item=>item!==null).slice(0,3);
  return <>
    <SectionHeading page title="Главная" description={dayLabel(date)}/>
    <div className="split home-insights">
      <section className="card capital-summary home-money-card">
        <SectionHeading title="Общий капитал"/>
        <Amount className="large" value={sum(capitalSlices.map(slice=>slice.value))}/>
        {capitalSlices.some(slice=>slice.value!==0)&&<MoneyRing label="Состав капитала" slices={capitalSlices.filter(slice=>slice.value!==0)}/>}
      </section>
      <section className="card home-money-card">
        <SectionHeading title="Безопасно на жизнь"/>
        <Amount className="large" value={safe}/>
        <p>{spending.income?'До '+shortDate(spending.end):'До конца расчётного периода'}</p>
        {cashBalance>=safe&&cashBalance>0&&<MoneyRing label="Безопасная сумма в деньгах на счетах" slices={safeSlices}/>}
        <Button className="home-afford" onClick={purchase}><ShoppingBag size={16}/>Могу ли я себе позволить?</Button>
      </section>
    </div>
    <div className="home-quick" aria-label="Быстрые действия">
      <Button onClick={expense}><ArrowUpRight size={18}/>Расход</Button>
      <Button variant="outline" onClick={()=>income()}><ArrowDownLeft size={18}/>Получил деньги</Button>
      <Button variant="outline" onClick={transfer}><ArrowLeftRight size={18}/>Перевод</Button>
      <Button variant="ghost" onClick={updateBalance}>Сверить остаток</Button>
    </div>
    {(target>0||deposits.length>0)&&<div className="split home-insights">
      {target>0&&<section className="card">
        <SectionHeading title="Моя квартира" action={<Button variant="ghost" onClick={()=>go('goals')}>Открыть цель</Button>}/>
        <p>Цель <Amount value={target}/>{prediction?.reached?' · прогноз '+dayLabel(prediction.reached):''}</p>
        <MoneyRing label="Прогресс к покупке квартиры" slices={goalSlices}
          center={goalPercent.toLocaleString('ru-KZ',{maximumFractionDigits:1})+'%'}/>
      </section>}
      {deposits.length>0&&<section className="card">
        <SectionHeading title="План накоплений" description={dayLabel(nextPlan.period)}/>
        <p>Осталось пополнить <Amount value={depositTotal}/></p>
        <MoneyRing label="Оставшийся план пополнений" slices={deposits.map((deposit,index)=>({
          id:deposit.id,label:deposit.name,value:deposit.amount,color:chartColors[index%chartColors.length],
        }))}/>
      </section>}
    </div>}
    {upcoming.length>0&&<section className="card">
      <SectionHeading title="Ближайшие платежи" action={<Button variant="ghost" onClick={()=>go('calendar')}>Все платежи</Button>}/>
      {upcoming.slice(0,3).map(e=><PaymentRow key={e.id} name={e.name}
        detail={shortDate(dueDate(e))} status={dueDate(e)<date?'Просрочен':undefined}
        value={<Amount value={remainingEvent(e,d.transactions)}/>} onClick={()=>openPayment(e)}/>)}
    </section>}
    {!!advice.length&&<section className="card"><SectionHeading title="Что сделать дальше"/>
      {advice.map(item=><FinancialRow key={item.name} name={item.name} onClick={item.action}/>)}
    </section>}
  </>;
}

export function MonthScreen({data,date,period,prediction,changePeriod,editPlan,openBudget,openPayments,report,openPayment,activeGoal,strategies}:{data:Data;activeGoal?:Goal;strategies?:React.ReactNode;date:string;period:string;prediction:ReturnType<typeof forecast>|null;changePeriod:(period:string)=>void;editPlan:(period:string)=>void;openBudget:()=>void;openPayments:()=>void;report:()=>void;openPayment:(row:ReturnType<typeof nextMonthPlan>['obligations'][number])=>void}){
  const plan=nextMonthPlan(data,date,prediction,period);
  const saved=data.settings.monthlySavingPlan?.[period];
  const received=sum(data.transactions.filter(row=>entryMonth(row)===period&&row.kind==='income').map(row=>row.amount));
  const living=livingReserve(data,undefined,period);
  const deposits=savingsRows(data,prediction,period,plan.savings);
  const toSave=sum(deposits.map(row=>row.amount));
  const funded=sum(deposits.map(row=>row.transferred));
  const paidObligations=sum([...plan.obligations,...plan.paid].map(row=>row.paid));
  const projection=prediction?.rows.filter(row=>first(row.date)===period)??[];
  const purchaseTotal=sum(plan.obligations.filter(row=>row.id.startsWith('purchase@')).map(row=>row.amount));
  const sources=[
    ['Остаток на денежных счетах сегодня',cash(data)],
    ['Доступно к распределению сегодня',Math.min(Math.max(0,cash(data)-reserved(data)),dailyBudget(data,date).save)],
    ['Ликвидный остаток в начале периода',projection[0]?.openingLiquidity??0],
    ['Уже поступило',received],
    ['Будущие поступления',plan.income],
    ['Планируемая выручка от продаж',sum(projection.map(row=>row.saleIncome))],
    ['Вклады, доступные после окончания срока',sum(projection.map(row=>row.maturingBcc))],
    ['Обязательные платежи',plan.paymentTotal-purchaseTotal],
    ['Запланированные покупки',purchaseTotal],
    ['План на жизнь',plan.life],
  ] as const;
  const breakdown=[
    {label:'Обязательные платежи',planned:plan.paymentTotal+paidObligations,done:paidObligations},
    {label:'На жизнь',planned:plan.life,done:living},
    {label:'Накопления',planned:toSave+funded,done:funded},
  ];
  const labelDate=new Date(period+'T12:00:00+05:00');
  const label=new Intl.DateTimeFormat('ru-KZ',{month:'long',timeZone:'Asia/Almaty'}).format(labelDate);
  const year=period.slice(0,4);
  const goal=activeGoal;
  const deadlineOp=prediction?.deadline?.op;
  const awards=governmentAwards(data);
  const bccDetails=(accountId:string)=>{
    const placements=bccPlacementBreakdown(prediction,accountId,period);
    if(!placements.length)return undefined;
    return <>{placements.map((step,index)=><span className="row-note" key={index}>
      {shortDate(step.date)} · {step.rolled>0
        ?<>Переоткрыть на {money(step.amount)} до {shortDate(step.maturity!)}. Из возврата вклада {money(step.rolled)}{step.additional>0?<> · докинуть {money(step.additional)} из доступного остатка</>:<> · докидывать не нужно</>}.</>
        :<>Докинуть {money(step.additional)} из доступного остатка · вклад до {shortDate(step.maturity!)}.</>}
    </span>)}</>;
  };
  const cutoff=goal?largeOtbasyFrom(goal):'';
  const premiumOnly=!!cutoff&&month(period,1)<=cutoff;
  const reasons=(accountId:string,amount:number)=>{
    if(!premiumOnly&&saved?.[accountId]!==undefined&&!(goal?.familyPackage&&accountId===goal.familyAccount))return 'Ручное закрепление';
    const projected=(prediction?.deposits??[]).filter(row=>row.account===accountId&&first(row.date)===period);
    if(projected.length)return [...new Set(projected.map(row=>row.reason).filter(Boolean))].join(' · ');
    const account=data.accounts.find(row=>row.id===accountId);
    if(account?.kind==='bcc'&&account.liquidity!=='liquid'){
      const maturity=nextBccMaturity(account,date);
      if(!maturity)return 'Укажите дату окончания вклада или доступность снятия в «Накоплениях»';
      const maturityLabel=shortDate(maturity)+' '+maturity.slice(0,4);
      if(maturity<period)return 'Для нового пополнения внесите условия переоткрытия. Прежний срок закончился '+maturityLabel+'.';
      return 'Вклад можно пополнять до окончания срока '+maturityLabel+'. Прогноз считает деньги доступными к снятию с даты окончания. В этом месяце автоматический план не предлагает взнос в БЦК.';
    }
    if(account?.kind==='otbasy'&&!amount&&period>=first(date)&&year===date.slice(0,4)){
      const cap=(data.settings.mrp[year]??0)*200;
      const award=awards.find(row=>row.account===accountId&&String(row.year)===year);
      if(!award?.eligibilityConfirmed&&cap>0){
        const opening=account.opened?'':'Открытие вклада пока не отмечено. ';
        return opening+'До '+money(cap)+' под госпремию, если банк подтвердит право и полный остаток лимита. В текущий план сумма не включена.';
      }
    }
    return undefined;
  };
  return <section className="card month-screen">
    <header className="month-toolbar">
      <div className="month-switcher" role="group" aria-label="Период плана">
        <Button variant="ghost" className="month-step" aria-label="Предыдущий месяц" onClick={()=>changePeriod(month(period,-1))}><ChevronLeft size={18}/></Button>
        <h1>{label} <span>{year}</span></h1>
        <Button variant="ghost" className="month-step" aria-label="Следующий месяц" onClick={()=>changePeriod(month(period,1))}><ChevronRight size={18}/></Button>
      </div>
      <Button variant="ghost" onClick={report}>Отчёт за месяц</Button>
    </header>
    <dl className="month-totals">
      {([
        ['Получено',received],['Ожидается',plan.income,true],['Нужно оплатить',plan.paymentTotal],
        ['План на жизнь',plan.life,true],['План накоплений на месяц',toSave,true],
      ] as const).map(([name,amount,forecast])=><div key={name}><dt>{name}</dt><dd><Amount value={amount} forecast={forecast}/></dd></div>)}
    </dl>
    <Disclosure summary="Из чего складывается план">
      {sources.map(([name,amount])=><FinancialRow key={name} name={name} value={<Amount value={amount}/>}/>)}
      <p className="month-saving-note">Поступления и продажи в прогнозе не входят в доступный остаток сегодня. Полученные доходы могут уже входить в остаток. Окончание вклада меняет доступность денег, доходом считается только процент.</p>
    </Disclosure>
    {plan.incomeEvents.length>0&&<Disclosure summary="Поступления по датам">
      {plan.incomeEvents.map(e=><FinancialRow key={e.id} name={e.name} detail={shortDate(e.date)} value={<Amount value={remainingEvent(e,data.transactions)}/>}/>)}
    </Disclosure>}
    {plan.obligations.length>0&&<Disclosure summary="Что оплатить">
      {plan.obligations.map(row=><PaymentRow key={row.id} name={row.name} detail={row.date?shortDate(row.date):'Указать дату'}
        status={row.held?'Зарезервировано '+money(row.held):undefined} value={<Amount value={row.amount}/>} onClick={()=>openPayment(row)}/>)}
      <Button variant="ghost" onClick={openPayments}>Календарь платежей</Button>
    </Disclosure>}
    <section className="month-distribution">
      <SectionHeading title="Распределение месяца" action={<Button variant="ghost" onClick={openBudget}>Кошельки</Button>}/>
      {breakdown.map(({label,planned,done})=><div className="month-distribution-row" key={label}>
        <div><strong>{label}</strong><Status tone={planned>0&&done>=planned?'success':'neutral'}>{planned===0?'Без плана':done>=planned?'Выполнено':done>0?'В процессе':'Запланировано'}</Status></div>
        <Progress label={label} value={planned>0?done/planned*100:0}/>
        <small><Amount value={done}/> {label==='На жизнь'?'выделено':label==='Накопления'?'переведено':'оплачено'} · план {forecastMoney(planned)}</small>
      </div>)}
    </section>
    {deposits.length>0&&<section className="month-allocation"><SectionHeading title="Куда направить деньги"/>
      {premiumOnly&&<p className="month-saving-note">До {shortDate(cutoff)} {cutoff.slice(0,4)} пополнения Отбасы ограничены остатком лимита госпремии.</p>}
      {prediction?.familyConditional&&<p className="month-saving-note">Семейный план · подтвердите право на госпремию и объединение вкладов в банке.</p>}
      {deadlineOp!==undefined&&goal&&<p className="month-saving-note">Прогноз покупки с запасом · {dayLabel(prediction?.reached??'')}. ОП на {shortDate(goal.date)} {goal.date.slice(0,4)} — {deadlineOp.toLocaleString('ru-KZ',{maximumFractionDigits:2})}.
        {prediction?.latest&&goal.latest!==goal.date&&<> На {shortDate(goal.latest)} {goal.latest.slice(0,4)} — {prediction.latest.op.toLocaleString('ru-KZ',{maximumFractionDigits:2})}.</>}
        {prediction?.bankReady&&prediction.bankReady!==prediction.reached&&<> По минимальному порогу при выполнении остальных условий — {dayLabel(prediction.bankReady)}.</>}
        {' '}Минимум {loanScore(goal).toLocaleString('ru-KZ')}, цель с запасом {(loanScore(goal)+goal.buffer).toLocaleString('ru-KZ')}.
        {deadlineOp>=loanScore(goal)&&deadlineOp<loanScore(goal)+goal.buffer&&' Минимум достигнут, запас пока не набран.'}</p>}
      {deposits.map(row=>{
        const breakdown=bccDetails(row.id);
        const transferred=row.transferred?'Уже переведено '+money(row.transferred):undefined;
        return <FinancialRow key={row.id} name={row.name}
          detail={breakdown?<>{breakdown}{transferred&&<span className="row-note">{transferred}</span>}</>:
            [reasons(row.id,row.amount),transferred].filter(Boolean).join(' · ')||undefined}
          value={<Amount value={row.amount} forecast/>}/>;
      })}
      <FinancialRow name="Досрочное погашение рассрочек" detail="Базовый план сохраняет банковский график. Выборочное закрытие можно рассчитать в разделе «Кредиты»." value={<Amount value={0}/>}/>
      {plan.savings.length>0&&<Button variant="outline" onClick={()=>editPlan(period)}>{saved?'Изменить закреплённые суммы':'Закрепить суммы вручную'}</Button>}
    </section>}
    {strategies}
  </section>;
}
