import {calendar, categoryBudget, depositTransfers, effectiveDebt, first, month, remainingEvent, reserved, ruleAmount, sum, type Data, type forecast} from './finance.ts';

export function nextMonthPlan(data:Data,date:string,prediction:ReturnType<typeof forecast>|null,period=month(first(date),1)){
  const end=month(period,1);
  const events=calendar(data,period,end).filter(event=>event.date<end&&event.status!=='canceled');
  const dates=new Set(events.filter(event=>event.kind==='expense').map(event=>event.rule));
  const payments=events.filter(event=>event.kind==='expense').map(event=>{
    const amount=remainingEvent(event,data.transactions);
    const paid=sum(data.transactions.filter(t=>t.kind==='expense'&&t.event===event.id).map(t=>t.amount));
    return {id:event.id,source:'event' as const,debt:data.debts.some(debt=>debt.id===event.rule),name:event.name,
      amount,paid:paid||(amount===0?event.amount:0),held:Math.min(amount,reserved(data,event.id)),date:event.deadline??event.date};
  });
  const undatedDebts=data.debts.filter(debt=>(!debt.date||!debt.confirmed)&&!dates.has(debt.id)).map(debt=>{
    const effective=effectiveDebt(debt,data);
    return {id:debt.id,source:'debt' as const,debt:true,name:debt.name,amount:Math.min(effective.balance,effective.payment),date:'',paid:0,held:0};
  });
  const undatedRules=data.rules.filter(rule=>rule.active&&rule.kind==='expense'&&!rule.date&&(!rule.dates?.length||rule.repeat!=='custom')).map(rule=>
    ({id:rule.id,source:'rule' as const,debt:false,name:rule.name,amount:ruleAmount(rule),date:'',paid:0,held:0}));
  const obligations=[...payments,...undatedDebts,...undatedRules].filter(row=>row.amount>0);
  const incomeEvents=events.filter(event=>event.kind==='income'&&remainingEvent(event,data.transactions)>0);
  const income=sum(incomeEvents.map(event=>remainingEvent(event,data.transactions)));
  const life=sum(data.categories.map(category=>categoryBudget(data,category,period)));
  const paymentTotal=sum(obligations.map(row=>row.amount));
  let remaining=Math.max(0,income-paymentTotal-life);
  const savings=data.accounts.filter(account=>account.kind==='otbasy'||account.kind==='bcc').map(account=>{
    const projected=sum((prediction?.deposits??[]).filter(row=>row.account===account.id&&first(row.date)===period).map(row=>row.amount));
    const suggested=prediction?.managed?projected:Math.min(remaining,projected);
    remaining-=suggested;
    const transferred=depositTransfers(data,account.id,period);
    return {id:account.id,name:account.name,suggested:suggested+transferred,transferred};
  });
  return {period,income,incomeEvents,life,paymentTotal,obligations,paid:payments.filter(row=>row.amount===0&&row.paid>0),savings};
}

export function bccPlacementBreakdown(prediction:ReturnType<typeof forecast>|null,account:string,period:string){
  const steps=prediction?.termActions.filter(step=>step.account===account&&first(step.date)===period)??[];
  const placements=steps.filter(step=>step.maturity).sort((a,b)=>a.date.localeCompare(b.date));
  const maturityFunds=new Map<string,number>();
  for(const step of steps){
    if(step.action.startsWith('Окончание'))
      maturityFunds.set(step.date,(maturityFunds.get(step.date)??0)+step.amount);
    if(step.action==='Перевод в Отбасы')
      maturityFunds.set(step.date,(maturityFunds.get(step.date)??0)-step.amount);
  }
  return placements.map(step=>{
    const available=Math.max(0,maturityFunds.get(step.date)??0);
    const rolled=Math.min(available,step.amount);
    maturityFunds.set(step.date,available-rolled);
    return {...step,rolled,additional:step.amount-rolled};
  });
}
