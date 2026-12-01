import {housingPayment,housingTerm,housingTerms} from './housing-loan.ts';
import {selectInstallmentPositions,simulateInstallmentPayoff} from './installment-positions.ts';
import {addDays,balance,cash,dailyBudget,reserved,planningMonths,primaryOtbasy,otbasyDays,days,depositYield,debtComparison,effectiveDebt,entryMonth,first,forecast,goalPurpose,goalShare,governmentAwards,loanScore,month,nextBccMaturity,optimizeSavings,otbasyYield,sum,type Data,type Goal,type Scenario,type SavingsPolicy,type SavingsStrategy} from './finance.ts';

export type SavingsOptimization=ReturnType<typeof optimizeSavings>;

export function familyHomeGoal(previous:Goal,id:string):Goal{
  return {...previous,id,name:'Семейная трёхкомнатная квартира в Алматы',
    primary:true,areaMin:100,areaMax:120,price:11_000_000_000,down:50,renovation:2_500_000_000,
    reserve:200_000_000,date:'2030-12-31',latest:'2030-12-31',contractChangeDate:'',
    familyMergeDate:'',intermediate:false,score:16,buffer:0.3,laterRate:5,mortgageYears:10,comfortablePayment:70_000_000,largeOtbasyFrom:previous.largeOtbasyFrom??'2028-01-01',
    bccAnnualRateDrop:2,rentMin:0,rentMax:0,completed:false};
}

export function housingComparisons(data:Data,goal:Goal,start:string,model:Scenario){
  const run=(adjustments:Partial<Goal>)=>optimizeSavings(data,{...goal,...adjustments},start,model);
  const byOp=housingTerms.slice(0,5).map(term=>{
    const plan=run({score:term.op,buffer:0,mortgageYears:term.years});
    return {term,plan,scoreDate:plan.estimate.rows.find(row=>row.op>=term.op)?.date,
      purchase:plan.estimate.rows.find(row=>row.date===plan.estimate.purchaseReady),
      ready:plan.estimate.rows.find(row=>row.date===plan.estimate.reached)};
  });
  const byPayment=[50_000_000,60_000_000,70_000_000,90_000_000].map(payment=>({payment,plan:run({comfortablePayment:payment})}));
  return {byOp,byPayment,repair20:run({renovation:2_000_000_000})};
}

export function phasedRepair(goal:Goal,estimate:ReturnType<typeof forecast>){
  if(!goal.mortgageYears||!goal.renovation)return null;
  const target=loanScore(goal)+goal.buffer;
  for(const row of estimate.rows){
    const term=housingTerm(row.op);
    const budget=row.mortgageBudget;
    if(!row.financialReady||row.op<target||!term||!budget||!row.mortgageYears||row.liquidAfterDown<row.neededExtra)continue;
    const payment=housingPayment(row.baseLoan-row.neededExtra,term.rate,row.mortgageYears);
    const spare=budget.spare-payment;
    const gap=Math.max(0,goal.renovation-(row.liquidAfterDown-row.neededExtra));
    if(spare<=0||!gap||payment>(goal.comfortablePayment??70_000_000))continue;
    const months=Math.ceil(gap/spare);
    // Only the first twelve post-purchase months have been checked against obligations.
    if(months<=12)return {date:row.date,months,payment,spare,gap};
  }
  return null;
}

export function annualHousingRows(data:Data,goal:Goal,plan:SavingsOptimization){
  const main=primaryOtbasy(data.accounts.filter(account=>account.id!==goal.familyAccount));
  const termIds=new Set(data.accounts.filter(account=>account.kind==='bcc').map(account=>account.id));
  const prediction=plan.estimate;
  const years=Map.groupBy(prediction.rows.filter(row=>row.date<=goal.latest),row=>row.date.slice(0,4));
  let capital=prediction.startingCapital, interest=0, bonuses=0;
  return [...years].map(([year,months])=>{
    const end=months.at(-1)!;
    const deposits=prediction.deposits.filter(row=>row.date.startsWith(year));
    const termMoves=prediction.termActions.filter(row=>row.date.startsWith(year)&&row.action==='Перевод в Отбасы');
    const bccToOtbasy=sum(termMoves.map(row=>row.amount))+sum(deposits.filter(row=>
      row.account===main?.id||row.account===goal.familyAccount).map(row=>row.fromBcc??0));
    const newSavings=sum(months.map(row=>row.income-row.expenses));
    const result={year,opening:capital,newSavings,mainContributions:sum(deposits.filter(row=>row.account===main?.id).map(row=>row.amount))+sum(termMoves.map(row=>row.amount)),
      familyContributions:sum(deposits.filter(row=>row.account===goal.familyAccount).map(row=>row.amount)),
      bccPlacements:sum(deposits.filter(row=>termIds.has(row.account)).map(row=>row.amount)),
      bccToOtbasy,mainBalance:end.otbasyBalances[main?.id??'']??0,familyBalance:end.otbasyBalances[goal.familyAccount??'']??0,
      bccBalance:end.bcc,interest:end.interest-interest,bonuses:end.bonus-bonuses,capital:end.capital,op:end.opFamilyFuture};
    capital=end.capital;interest=end.interest;bonuses=end.bonus;
    return result;
  });
}

export function monthlySavingsRows(data:Data,optimized:SavingsOptimization,until:string){
  const prediction=optimized.estimate;
  const rows=[];
  let opening=prediction.startingCapital,interest=0,bonus=0;
  const periods=Map.groupBy(prediction.rows.filter(row=>first(row.date)<=first(until)),row=>first(row.date));
  for(const [period,parts] of periods){
    const end=parts.at(-1)!;
    const actual=data.transactions.filter(entry=>entryMonth(entry)===period);
    const planned=prediction.deposits.filter(deposit=>first(deposit.date)===period);
    const deposits=[...data.accounts.filter(a=>['otbasy','bcc','reserve'].includes(a.kind)||a.kind==='cash'&&goalPurpose(a)==='cushion').map(a=>({id:a.id,name:a.name})),...(planned.some(row=>!row.account)?[{id:'',name:'Финансовая подушка'}]:[])]
      .flatMap(account=>{
        const deposits=planned.filter(row=>row.account===account.id);
        const funded=sum(actual.filter(t=>t.kind==='transfer'&&t.to===account.id).map(t=>t.amount));
        const amount=sum(deposits.map(row=>row.amount));
        return [{...account,amount,funded,reason:[...new Set(deposits.map(row=>row.reason).filter(Boolean))].join(' · ')}];
      });
    rows.push({period,opening,income:sum(parts.map(row=>row.income)),expenses:sum(parts.map(row=>row.expenses)),
      living:sum(parts.map(row=>row.livingExpenses)),obligations:sum(parts.map(row=>row.expenses-row.livingExpenses)),
      kaspi:sum(parts.map(row=>row.kaspi)),termTransfer:sum(parts.map(row=>row.termTransfer)),otInterest:sum(parts.map(row=>row.otInterest)),
      actualIncome:sum(actual.filter(row=>row.kind==='income').map(row=>row.amount)),
      actualExpenses:sum(actual.filter(row=>row.kind==='expense').map(row=>row.amount)),
      sale:sum(parts.map(row=>row.saleIncome)),interest:end.interest-interest,bonus:end.bonus-bonus,
      op:end.op,availableDown:end.availableDown,liquid:end.liquid,deficit:end.deficit,savings:end.savings,capital:end.capital,deposits});
    opening=end.capital;
    interest=end.interest;
    bonus=end.bonus;
  }
  return rows;
}

export function savingsActions(data:Data,goal:Goal,start:string,optimized:SavingsOptimization){
  const target=optimized.estimate.reached||goal.latest;
  const before=(date:string)=>date<start?start:date;
  const tasks:{id:string;name:string;date:string;detail:string;amount?:number}[]=[];
  const ot=data.accounts.filter(a=>a.kind==='otbasy');
  if(ot.filter(a=>a.opened&&a.opened<=start||balance(a,data.transactions)>0).length<2){
    tasks.push({id:'spouse:'+goal.id,name:'Проверить и при необходимости открыть вклад супруги',date:before(start),detail:'Уточнить владельца, дату открытия, право на премию и условия семейного пакета.'});
  }
  for(const account of data.accounts.filter(a=>a.kind==='market'&&balance(a,data.transactions)>0&&a.goalIncluded!==false)){
    const sales=(data.settings.plannedSales??[]).filter(sale=>sale.account===account.id&&sale.date>=start&&!data.transactions.some(t=>t.plannedSale===sale.id));
    if(!sales.length){
      tasks.push({id:'sale:'+account.id,name:'Оценить продажу · '+account.name,date:before(addDays(goal.date,-90)),detail:'Внести дату и ожидаемую выручку после комиссий. Цена продажи может отличаться от оценки.'});
    }
    for(const sale of sales)tasks.push({id:'sale:'+sale.id,name:'Проверить условия продажи · '+account.name,date:sale.date,detail:'Оценка выручки требует подтверждения фактической сделкой.'});
  }
  for(const account of data.accounts.filter(a=>a.kind==='bcc')){
    const maturity=nextBccMaturity(account,start);
    if(maturity>=start)tasks.push({id:'maturity:'+account.id+':'+maturity,name:'Окончание срока · '+account.name,date:maturity,
      detail:account.rollover?'Проверить отключение продления и окно перевода до сделки.':'Сверить проценты и доступную сумму со вкладом.'});
  }
  for(const award of governmentAwards(data).filter(a=>a.date>=start&&a.date<=goal.latest)){
    const account=data.accounts.find(a=>a.id===award.account);
    if(account)tasks.push({id:'bonus:'+award.id,name:'Проверить госпремию · '+account.name,date:award.date,
      detail:award.actual?'Сверить подтверждённую сумму с фактом зачисления.':'Ожидаемая премия зависит от права вкладчика, базы и подтверждения банка.'});
  }
  for(const [period,rows] of Map.groupBy(optimized.estimate.deposits.filter(row=>row.date<=target),row=>first(row.date))){
    if(sum(rows.map(row=>row.amount))>0)tasks.push({id:'fund:'+period,name:'Пополнить счета по плану месяца',date:before(period),detail:'Суммы и назначение каждого перевода указаны в таблице месяца.'});
  }
  const deal=optimized.estimate.rows.find(row=>row.date===optimized.estimate.reached);
  const totalDown=deal?deal.requiredDown+(goal.mortgageYears?deal.baseLoan-deal.mortgagePrincipal:0):0;
  if(deal&&goal.mortgageYears&&totalDown>deal.otbasy){
    tasks.push({id:'move:'+goal.id,name:'Довести вклад Отбасы до первоначального взноса',date:deal.date,
      detail:'После объединения использовать доступные деньги и созревшие вклады. Дату, остатки и сумму перевода сверить перед сделкой.',
      amount:totalDown-deal.otbasy});
  }else if(deal&&deal.availableBcc>0){
    const down=deal.requiredDown;
    const transfer=Math.min(deal.availableBcc,Math.max(0,down-deal.otbasy-Math.max(0,deal.liquid)));
    if(transfer>0)tasks.push({id:'move:'+goal.id,name:'Перевести доступную часть БЦК в Отбасы',date:deal.date,detail:'Сверить окно снятия, сумму и реквизиты перед переводом.',amount:transfer});
  }
  if(data.debts.some(debt=>debt.kind==='installment'&&effectiveDebt(debt,data).balance>0)){
    const rate=Math.max(0,...data.accounts.filter(a=>a.kind==='bcc').map(a=>a.rate));
    const positive=data.debts.filter(d=>d.kind==='installment'&&d.confirmed).some(debt=>debtComparison(effectiveDebt(debt,data),rate).net>0);
    tasks.push({id:'debt:'+goal.id,name:'Сравнить досрочное погашение рассрочек',date:month(first(start),1),
      detail:positive?'Оценка показывает возможную экономию. Сверить её с банком и сохранить обязательные резервы.':'Сравнить экономию процентов с доходностью вклада и датой покупки.'});
  }
  tasks.push(
    {id:'score:'+goal.id,name:'Проверить ОП и семейный пакет в Отбасы',date:before(addDays(target,-45)),detail:'Сверить договорную сумму и банковский ОП после возможного объединения вкладов.'},
    {id:'approval:'+goal.id,name:'Запросить предварительную оценку платёжеспособности',date:before(addDays(target,-30)),detail:'Банк оценивает доходы, действующие долги и объект. Прогноз приложения не подтверждает одобрение.'},
  );
  return tasks.sort((a,b)=>a.date.localeCompare(b.date));
}

function additionalMonthlyFunding(data:Data,goal:Goal,start:string,optimized:SavingsOptimization){
  if(addDays(goal.date,1)<=month(first(start),start===first(start)?0:1))return null;
  const model={...optimized.model,otbasyShare:90};
  function works(amount:number){
    const prediction=forecast(data,goal,start,model,{...(goal.mortgageYears?{opContract:goal.price}:{}),monthlyExtra:amount,endDate:addDays(goal.date,1)});
    const row=prediction.deadline;
    return !!row&&row.deficit===0&&row.op>=loanScore(goal)+goal.buffer&&!!prediction.reached&&prediction.rows.every(r=>r.cashFloor>=0);
  }
  let lower=0,upper=Math.ceil(goal.price/100_000);
  if(upper<=0||!works(upper*100_000))return null;
  while(lower<upper){
    const middle=Math.floor((lower+upper)/2);
    if(works(middle*100_000))upper=middle;else lower=middle+1;
  }
  return lower*100_000;
}

export function earlyOtbasyNeeds(data:Data,goal:Goal,date:string,optimized:SavingsOptimization){
  const account=primaryOtbasy(data.accounts);
  const base=optimized.estimate.deadline;
  if(!account?.contract||!base||date>=goal.date)return [];
  const rate=account.rate*optimized.model.rates/100;
  const bankDays=otbasyDays(date,goal.date);
  if(!rate||!bankDays)return [];
  const available=Math.min(Math.max(0,cash(data)-reserved(data)),dailyBudget(data,date).save);
  return [...new Set([loanScore(goal),loanScore(goal)+goal.buffer,loanScore(goal)+0.3,loanScore(goal)+0.6])].sort((a,b)=>a-b).map(target=>{
    const amount=Math.ceil(Math.max(0,target-base.op)*account.contract/1000*36_000/(rate*bankDays));
    return {target,amount,bankDays,rate,contract:account.contract,available,baseOp:base.op};
  });
}

export function savingsCorrections(data:Data,goal:Goal,start:string,optimized:SavingsOptimization){
  const deadline=optimized.end;
  if(!deadline)return null;
  const targetOp=loanScore(goal)+goal.buffer;
  const deposit=primaryOtbasy(data.accounts);
  const contract=goal.mortgageYears?Math.round(goal.price*optimized.model.price/100):deposit?.contract??0;
  const rate=(deposit?.rate??0)*optimized.model.rates/100;
  const one=otbasyYield(100_000_000,rate,start,goal.date);
  const opGap=Math.max(0,targetOp-deadline.op);
  const earlyOpContribution=one&&contract?Math.ceil((opGap*contract/1000)*100_000_000/one):null;
  const cashDeficit=Math.max(0,deadline.deficit);
  const downPercent=Math.max(goal.down,goal.intermediate?50:0)/100;
  const priceLimit=downPercent&&optimized.model.price>0&&deadline.reserves>=goal.reserve?Math.floor(Math.max(0,deadline.availableDown+deadline.availableRenovation-(goal.renovation??0))/downPercent*100/optimized.model.price):null;
  const limit=optimized.estimate.latest;
  const months=planningMonths(start,goal.date);
  return {cashDeficit,opGap,earlyOpContribution,priceLimit,additionalMonthly:optimized.coverage?null:additionalMonthlyFunding(data,goal,start,optimized),monthlyLowerBound:months?Math.ceil(cashDeficit/months):cashDeficit,
    lateDeficit:limit?.deficit,lateOp:limit?.op,liquidity:optimized.liquidity};
}

export function savingsSensitivity(data:Data,goal:Goal,date:string,model:Scenario){
  return {
    withoutSales:forecast(data,goal,date,model,{excludeSales:true}).deadline,
    verifiedBonus:forecast(data,goal,date,model,{conditionalBonus:true}).deadline,
  };
}

export function compareSavingsRisks(data:Data,goal:Goal,date:string,model:Scenario){
  const premiums=new Set(data.rules.filter(rule=>rule.kind==='income'&&rule.repeat==='quarterly').map(rule=>rule.id));
  const reduce=(value:number)=>Math.round(value*0.8);
  const premiumData={...data,
    rules:data.rules.map(rule=>premiums.has(rule.id)?{...rule,amount:reduce(rule.amount),base:rule.base===undefined?undefined:reduce(rule.base)}:rule),
    events:data.events.map(event=>event.kind==='income'&&premiums.has(event.rule)?{...event,amount:reduce(event.amount)}:event)};
  const rate=goal.futureBccRate??Math.max(0,...data.accounts.filter(account=>account.kind==='bcc'&&account.liquidity!=='liquid').map(account=>account.nominal??0));
  const cases=[
    {name:'Доходы ниже на 10%',scenario:{...model,income:model.income*0.9}},
    {name:'Расходы выше на 10%',scenario:{...model,expenses:model.expenses*1.1},policy:{billsFactor:1.1}},
    {name:'Квартальная премия ниже на 20%',data:premiumData},
    {name:'Новый БЦК ниже на 2 п. п.',goal:{...goal,futureBccRate:Math.max(0,rate-2)}},
    ...(goal.mortgageYears?[{name:'Стоимость жилья выше на 10%',scenario:{...model,price:model.price*1.1}}]:[]),
    {name:'Банк не согласовал семейное объединение',policy:{noFamilyMerge:true}},
    {name:'Банк не согласовал изменение договора',policy:{}},
  ];
  const alternative={...goal,contractChangeDate:goal.contractChangeDate||(goal.mortgageYears?'':goal.date)};
  return cases.map((test,index)=>({name:test.name,estimate:optimizeSavings(test.data??data,
    {...alternative,...test.goal,contractChangeDate:alternative.contractChangeDate},date,test.scenario??model,
    {...(index===cases.length-1?{excludedContractChange:!!goal.mortgageYears}:{opContract:goal.price}),...test.policy}).estimate}));
}

export function compareRiskProfiles(data:Data,goal:Goal,start:string,optimized:SavingsOptimization){
  const score=loanScore(goal);
  return [
    {id:'yield' as const,name:goal.mortgageYears?'Максимальная доходность':'Быстрая покупка',target:score},
    {id:'balanced' as const,name:'Сбалансированная',target:score+goal.buffer},
    {id:'conservative' as const,name:'Консервативная',target:Math.max(score+0.6,score+goal.buffer)},
  ].map(profile=>({...profile,plan:profile.id==='balanced'?optimized:optimizeSavings(data,{...goal,buffer:profile.target-score},start,optimized.model,goal.mortgageYears?{opContract:goal.price,...(profile.id==='conservative'?{ladderEnd:month(goal.date,-12)}:{})}:{})}));
}

export function applySavingsStrategy(data:Data,strategy:SavingsStrategy){
  return {...data,settings:{...data.settings,savingsStrategy:strategy}};
}

export function clearSavingsPins(data:Data,date:string){
  const period=first(date);
  const pins=Object.entries(data.settings.monthlySavingPlan??{});
  return {...data,settings:{...data.settings,
    monthlySavingPlan:Object.fromEntries(pins.filter(([month])=>month<period)),
    archivedMonthlySavingPlan:{...data.settings.archivedMonthlySavingPlan,...Object.fromEntries(pins.filter(([month])=>month>=period))},
  }};
}

export function automaticSavings(data:Data,goal:Goal,date:string,model?:Scenario){
  const hasPins=Object.keys(data.settings.monthlySavingPlan??{}).some(period=>period>=first(date));
  const unpinned=hasPins?clearSavingsPins(data,date):data;
  const configuredGoal={...goal,buffer:Math.max(goal.buffer,Number((5.3-loanScore(goal)).toFixed(2)))};
  const balanced=optimizeSavings(unpinned,configuredGoal,date,model,configuredGoal.mortgageYears?{opContract:configuredGoal.price}:{});
  const profiles=compareRiskProfiles(unpinned,configuredGoal,date,balanced);
  const compatible=profiles.filter(profile=>profile.plan.estimate.reached&&profile.plan.liquidity===0);
  const recommended=compatible.find(profile=>profile.id==='balanced'&&profile.plan.estimate.reached<=goal.latest)
    ??compatible.sort((a,b)=>a.plan.estimate.reached.localeCompare(b.plan.estimate.reached))[0]
    ??profiles.find(profile=>profile.id==='balanced')!;
  const selected=profiles.find(profile=>profile.id===data.settings.savingsStrategy)??recommended;
  const activeGoal={...goal,buffer:selected.target-loanScore(goal)};
  const active=hasPins?optimizeSavings(data,activeGoal,date,model,goal.mortgageYears?{opContract:goal.price}:{}):selected.plan;
  return {active,activeGoal,profiles,recommended,selected,hasPins};
}

export function comparePlanPayoff(data:Data,goal:Goal,date:string,active:SavingsOptimization){
  const debt=data.debts.find(row=>row.kaspiMode==='aggregate'&&effectiveDebt(row,data).balance>0);
  if(!debt)return [];
  const baseDate=active.estimate.reached||goal.latest;
  const baseline=active.estimate.rows.find(row=>row.date>=baseDate);
  const budget=Math.floor(effectiveDebt(debt,data).balance/20);
  return ([
    ['По графику',null],['Закрыть мелкие','count'],['Снизить ближайший платёж','payment'],['Полное погашение','full'],
  ] as const).map(([name,priority])=>{
    const selection=priority?selectInstallmentPositions(data,debt,budget,priority):null;
    const preview=selection&&selection.spent<=Math.max(0,cash(data)-reserved(data))?simulateInstallmentPayoff(data,debt,date,selection):null;
    const plan=priority?(preview?optimizeSavings(preview,goal,date,active.model):null):active;
    const at=plan?.estimate.rows.find(row=>row.date>=baseDate);
    return {name,amount:selection?.spent??0,contracts:selection?.chosen.length??0,plan,at,baseDate,
      reduction:selection?.estimate[0]?.reduction??0,interestLost:at?Math.max(0,(baseline?.interest??0)-at.interest):null,
      preliminary:priority==='count'||priority==='payment'};
  });
}

export function conditionalFamilySavings(data:Data,goal:Goal,date:string,active:SavingsOptimization){
  const year=Number(date.slice(0,4));
  const awards=governmentAwards(data);
  const owners=new Set(awards.filter(row=>row.year===year).map(row=>data.accounts.find(account=>account.id===row.account)?.owner.trim().toLocaleLowerCase('ru')));
  const missing=data.accounts.filter(account=>account.kind==='otbasy'&&goalShare(account)>0&&goalPurpose(account)==='down').flatMap(account=>{
    const owner=account.owner.trim().toLocaleLowerCase('ru');
    if(!owner||owners.has(owner)||!(data.settings.mrp[String(year)]>0))return [];
    owners.add(owner);
    return [{id:'hypothetical-bonus:'+account.id,account:account.id,year,date:`${year+1}-03-01`,eligible:account.eligible,credited:account.awarded,actual:0,eligibilityConfirmed:false}];
  });
  const hypothetical=[...awards,...missing].filter(row=>!row.actual&&!row.eligibilityConfirmed&&row.date>=date&&row.date<=goal.latest);
  if(!hypothetical.length)return null;
  const ids=new Set(hypothetical.map(row=>row.id));
  const unpinned=clearSavingsPins(data,date);
  const preview={...unpinned,bonuses:[...data.bonuses,...missing].map(row=>ids.has(row.id)?{...row,eligibilityConfirmed:true}:row)};
  const estimate=optimizeSavings(preview,goal,date,active.model).estimate;
  const solo=forecast(unpinned,goal,date,active.model,{allOtbasy:true,soloOtbasy:true,conditionalBonus:true});
  const rows=hypothetical.flatMap(award=>{
    const account=data.accounts.find(row=>row.id===award.account);
    const deposit=sum(estimate.deposits.filter(row=>row.account===award.account&&row.date.startsWith(String(award.year))).map(row=>row.amount));
    const premium=Math.floor(Math.min((data.settings.mrp[String(award.year)]??0)*200,Math.max(0,award.eligible+deposit-award.credited))*0.2);
    return account&&premium>0?[{name:account.name,opened:account.opened,deposit,premium,date:award.date,assumed:missing.some(row=>row.id===award.id)}]:[];
  });
  return rows.length?{rows,estimate,solo}:null;
}

export function compareSavingsStrategies(data:Data,goal:Goal,start:string,optimized:SavingsOptimization){
  const next=month(first(start),1);
  const withSales=(date:string,fraction:number):Data=>({...data,settings:{...data.settings,
    plannedSales:data.accounts.filter(account=>account.kind==='market'&&goalShare(account)>0).flatMap(account=>{
      const value=Math.floor(balance(account,data.transactions)*fraction);
      return value>0?[{id:'preview:'+account.id,account:account.id,date,value,
        proceeds:Math.round(value*(1-account.fee/100))}]:[];
    }),
  }});
  const cases:{id:string;name:string;data:Data;policy:SavingsPolicy}[]=[
    {id:'all',name:'Весь доступный остаток в Отбасы',data,policy:{allOtbasy:true}},
    {id:'50',name:'До 50 000 ₸ в месяц в Отбасы',data,policy:{fixedOtbasy:5_000_000}},
    {id:'100',name:'До 100 000 ₸ в месяц в Отбасы',data,policy:{fixedOtbasy:10_000_000}},
    {id:'early',name:'Продажа в следующем месяце · выручка в Отбасы',data:withSales(next,1),policy:{allOtbasy:true}},
    {id:'later',name:'Продажа через месяц · упор на доступный БЦК',data:withSales(month(next,1),1),policy:{fixedOtbasy:0}},
    {id:'partial',name:'Частичная продажа через два месяца · распределение по плану',data:withSales(month(next,2),0.5),policy:{}},
  ];
  const compare=cases.map(item=>({id:item.id,name:item.name,estimate:forecast(item.data,goal,start,optimized.model,item.policy)}));
  return [...compare,{id:'dynamic',name:'Рекомендация по текущим настройкам',estimate:optimized.estimate}];
}

export function compareSavingsContracts(data:Data,goal:Goal,start:string,scenario:Scenario){
  const main=data.accounts.filter(account=>account.kind==='otbasy'&&goalShare(account)>0)
    .sort((a,b)=>b.contract-a.contract)[0];
  if(!main?.contract||!goal.price||main.contract===goal.price)return [];
  return [
    {id:'current',price:main.contract,contract:main.contract},
    {id:'adjusted',price:goal.price,contract:goal.price},
  ].map(settings=>{
    const estimate=optimizeSavings(data,goal,start,scenario,{opContract:settings.contract,excludedContractChange:!!goal.mortgageYears&&settings.id==='current'}).estimate;
    return {...settings,price:goal.price,estimate};
  });
}

export function renewalEstimates(principal:number,from:string,to:string,nominalRates:number[]){
  const termDays=days(from,to);
  return nominalRates.map(rate=>({rate,interest:depositYield(principal,rate,termDays)}));
}

export function savingsPlanCsv(rows:ReturnType<typeof monthlySavingsRows>){
  const accounts=[...new Map(rows.flatMap(row=>row.deposits.map(deposit=>[deposit.id,deposit.name] as const)))];
  const cell=(value:string|number)=>'"'+String(typeof value==='string'&&/^[=+@\-]/.test(value)?"'"+value:value).replaceAll('"','""')+'"';
  const amount=(value:number)=>(value/100).toFixed(2);
  const header=['Месяц','Начальный капитал, ₸','Доход, ₸','Расход всего, ₸','Обязательные расходы и покупки, ₸','На жизнь, ₸','Kaspi по графику, ₸','ЧДП в базовом прогнозе, ₸','Продажи, ₸','Перевод из закрытого БЦК в Отбасы, ₸','Вознаграждение Отбасы, ₸','Проценты всех вкладов, ₸','Госпремия, ₸','Ликвидный остаток, ₸','Доступный первоначальный взнос, ₸','Разрыв по взносу и подушке, ₸','ОП','Итоговый капитал, ₸',...accounts.map(([,name])=>name+' · пополнение, ₸')];
  return '\ufeff'+[header,...rows.map(row=>[row.period,...[row.opening,row.income,row.expenses,row.obligations,row.living,row.kaspi,0,row.sale,row.termTransfer,row.otInterest,row.interest,row.bonus,row.liquid,row.availableDown,row.deficit].map(amount),row.op.toFixed(4),amount(row.capital),
    ...accounts.map(([id])=>amount(row.deposits.find(deposit=>deposit.id===id)?.amount??0))])].map(row=>row.map(cell).join(',')).join('\r\n');
}

export function recommendRenewalTopup(data:Data,goal:Goal,day:string,model:Scenario|undefined,
  baseline:ReturnType<typeof forecast>,account:string,maturity:string,months:number,rate:number){
  const date=baseline.reached;
  if(!date||maturity<day||month(maturity,months)>date)return null;
  const period=first(maturity);
  const budget=sum(baseline.deposits.filter(row=>first(row.date)===period&&
    data.accounts.some(item=>item.id===row.account&&item.kind==='otbasy')).map(row=>row.amount));
  const comparison=baseline.rows.find(row=>row.date===date);
  const step=1_000_000;
  function preview(topup:number){
    const estimate=forecast(data,goal,day,model,{allOtbasy:model?.otbasyShare===100,
      termDecision:{account,transferShare:0,renewalRate:rate,months,topup}});
    const placed=sum(estimate.deposits.filter(row=>row.account===account&&row.date===maturity&&row.reason==='Условное пополнение нового вклада')
      .map(row=>row.amount));
    const at=estimate.rows.find(row=>row.date===date);
    const viable=placed===topup&&!!at&&!!estimate.reached&&estimate.reached<=date&&at.op>=loanScore(goal)+goal.buffer&&
      estimate.rows.filter(row=>row.date<=date).every(row=>row.cashFloor>=0);
    return {placed,estimate,at,viable};
  }
  let lower=0,upper=Math.floor(budget/step);
  const zero=preview(0);
  if(!zero.viable)return null;
  let best=zero;
  while(lower<upper){
    const middle=Math.ceil((lower+upper)/2);
    const result=preview(middle*step);
    if(result.viable){lower=middle;if((result.at?.capital??0)>(best.at?.capital??0))best=result;}
    else upper=middle-1;
  }
  return best.at&&comparison&&best.at.capital>comparison.capital?
    {topup:best.placed,op:best.at.op,date:best.estimate.reached,gain:best.at.capital-comparison.capital}:null;
}
