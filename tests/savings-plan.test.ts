import {bccPlacementBreakdown,nextMonthPlan} from '../lib/month-plan.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {downPayment,empty,forecast,loanScore,openingOpInterest,opInterestAt,regressedOtbasySnapshots,planningMonths,nextBccMaturity,optimizeSavings,type Account,type Data,type Goal,type Scenario} from '../lib/finance.ts';
import {settings as settingsSchema,dataSchema} from '../lib/schema.ts';

import {applySavingsStrategy,clearSavingsPins,automaticSavings,compareSavingsStrategies,monthlySavingsRows,savingsPlanCsv,savingsActions,savingsCorrections,savingsSensitivity} from '../lib/savings-plan.ts';

const tenge=(value:number)=>value*100;
const today='2026-12-01';
const goal:Goal={id:'home',name:'Квартира',price:tenge(16_000_000),down:50,reserve:tenge(1_000_000),date:'2027-08-31',latest:'2027-09-30',score:5,buffer:.15,
  laterScore:16,rentMin:0,rentMax:0,rate:0,laterRate:0,completed:false,intermediate:true};
const scenario:Scenario={id:'base',name:'Базовый',income:100,expenses:100,rates:100,market:100,price:100,bonusDelay:0,otbasyShare:0};
const account=(id:string,kind:Account['kind'],opening:number,attrs:Partial<Account>={}):Account=>({
  id,name:id,kind,opening:tenge(opening),owner:id,rate:0,basis:0,maturity:'',contract:0,futureContract:0,score:0,interest:0,eligible:0,awarded:0,
  fee:0,earlyRate:0,opened:'',rollover:false,...attrs,
});
function fixture():Data{
  const d=empty();
  d.accounts=[
    account('cash','cash',700_000),account('ot','otbasy',2_000_000,{rate:2,contract:tenge(16_000_000),interest:tenge(30_000)}),
    account('wife','otbasy',300_000,{rate:2,contract:tenge(1_000_000),opened:'2026-05-01'}),
    account('bcc','bcc',1_000_000,{rate:16,nominal:15,liquidity:'liquid'}),account('reserve','reserve',500_000),
  ];
  d.rules=[
    {id:'salary',name:'Зарплата с дежурствами',kind:'income',amount:tenge(1_000_000),date:today,repeat:'monthly',active:true},
    {id:'advance',name:'Аванс',kind:'income',amount:tenge(250_000),date:'2026-12-16',repeat:'monthly',active:true},
    {id:'bonus13',name:'13-я зарплата',kind:'income',amount:tenge(400_000),date:'2026-12-25',repeat:'once',active:true},
    {id:'quarter',name:'Квартальная премия',kind:'income',amount:tenge(100_000),date:'2026-12-24',repeat:'quarterly',active:true},
    {id:'bill',name:'Обязательный платёж',kind:'expense',amount:tenge(300_000),date:'2026-12-05',repeat:'monthly',active:true},
  ];
  d.categories=[{id:'life',name:'Жизнь',budget:tenge(220_000),minimum:tenge(180_000),maximum:tenge(300_000),rank:1,flexible:true}];
  d.purchases=[{id:'purchase',name:'Покупка',date:'2027-01-10',amount:tenge(100_000),minimum:0,maximum:tenge(100_000),rank:1,required:true,movable:false,staged:false,category:'',status:'planned',comment:''}];
  d.debts=[{id:'loan',name:'Рассрочка',kind:'installment',balance:tenge(100_000),payment:tenge(50_000),date:'2026-12-20',rate:0,apr:0,original:tenge(100_000),confirmed:true}];
  return d;
}

test('подбор сравнивает варианты и оставляет часть накоплений на более доходном вкладе',()=>{
  const d=fixture();
  const plan=optimizeSavings(d,goal,today,scenario);
  assert.ok(plan.candidates.length>=3);
  assert.ok(plan.candidates.some(row=>!row.coverage));
  assert.ok(plan.coverage,JSON.stringify({share:plan.share,opGap:plan.opGap,liquidity:plan.liquidity,deficit:plan.end?.deficit}));
  assert.ok(plan.end!.op>=loanScore(goal)+goal.buffer);
  assert.equal(plan.estimate.reached,plan.candidates.filter(row=>row.coverage).map(row=>row.estimate.reached).sort()[0]);
  assert.equal(plan.end!.deficit,0);
  assert.equal(plan.liquidity,0);
  assert.ok(plan.estimate.deposits.some(row=>row.account==='bcc'&&row.amount>0));
  assert.ok(plan.estimate.deposits.some(row=>row.account==='ot'&&row.amount>0));
  assert.ok(plan.candidates.filter(row=>row.coverage&&row.estimate.reached===plan.estimate.reached).every(row=>{
    const capital=(value:typeof row)=>value.estimate.rows.find(item=>item.date===value.estimate.reached)!.capital;
    return capital(plan)>=capital(row);
  }));
  const rows=monthlySavingsRows(d,plan,goal.latest);
  assert.equal(rows[0].opening,tenge(4_500_000));
  assert.equal(rows[0].income,tenge(1_750_000));
  assert.equal(rows[0].expenses,tenge(570_000));
  assert.equal(rows[1].expenses,tenge(670_000));
  assert.equal(rows[1].opening,rows[0].capital);
  assert.ok(rows[1].interest>0);
});

test('неподтверждённые премии исключены, подтверждённые условия дают отдельную оценку для обоих владельцев',()=>{
  const d=fixture();
  d.settings.mrp['2026']=tenge(4_000);
  d.bonuses=d.accounts.filter(a=>a.kind==='otbasy').map(a=>({id:a.id,account:a.id,year:2026,date:'2027-03-01',
    eligible:tenge(800_000),credited:0,actual:0}));
  const safe=forecast(d,goal,today,scenario,{});
  assert.equal(safe.deadline?.bonus,0);
  assert.equal(savingsSensitivity(d,goal,today,scenario).verifiedBonus?.bonus,0);
  d.bonuses=d.bonuses.map(b=>({...b,eligibilityConfirmed:true}));
  assert.equal(savingsSensitivity(d,goal,today,scenario).verifiedBonus?.bonus,tenge(320_000));
  assert.equal(forecast(d,goal,today,scenario,{}).deadline?.bonus,0);
  d.bonuses[0].actual=tenge(150_000);
  assert.equal(forecast(d,goal,today,scenario,{}).deadline?.bonus,tenge(150_000));
});

test('более поздний срочный вклад блокируется, план продажи остаётся оценкой',()=>{
  const d=fixture();
  d.accounts[3]={...d.accounts[3],liquidity:'term',maturity:'2027-10-01',termMonths:3};
  d.accounts.push(account('gold','market',1_000_000,{goalIncluded:true}));
  d.settings.plannedSales=[{id:'sale',account:'gold',date:'2027-03-01',value:tenge(1_000_000),proceeds:tenge(950_000)}];
  const plan=optimizeSavings(d,goal,today,scenario);
  assert.equal(plan.end?.availableBcc,0);
  assert.ok(!plan.estimate.deposits.some(row=>row.account==='bcc'&&!row.reason?.startsWith('Сценарный вклад')));
  assert.equal(monthlySavingsRows(d,plan,goal.latest).find(row=>row.period==='2027-03-01')?.sale,tenge(950_000));
  assert.equal(forecast(d,goal,today,{...scenario,market:80},{}).rows.find(row=>row.date==='2027-03-31')?.saleIncome,tenge(760_000));
  assert.equal(forecast(d,goal,today,scenario,{excludeSales:true}).rows.some(r=>r.saleIncome>0),false);
  assert.equal(nextBccMaturity({...d.accounts[3],rollover:true,maturity:'2026-08-15'},today),'2027-02-15');
  const tasks=savingsActions(d,goal,today,plan);
  assert.ok(tasks.some(t=>t.id==='sale:sale'));
  assert.ok(tasks.some(t=>t.id.startsWith('maturity:bcc')));
  assert.ok(tasks.some(t=>t.id.startsWith('approval:')));
});

test('покупка до дохода оставляет кассовый разрыв, а слишком дорогая цель даёт измеримые поправки',()=>{
  const d=fixture();
  d.accounts[0].opening=0;
  d.accounts[3].liquidity='term';d.accounts[3].maturity='2027-12-01';
  d.rules[0].date='2026-12-11';
  const plan=optimizeSavings(d,{...goal,price:tenge(40_000_000)},today,scenario);
  assert.equal(plan.coverage,false);
  assert.ok(plan.liquidity>=tenge(300_000));
  const gaps=savingsCorrections(d,{...goal,price:tenge(40_000_000)},today,plan);
  assert.ok(gaps&&gaps.cashDeficit>0&&gaps.monthlyLowerBound>0);
  assert.equal(downPayment({...goal,down:30}),tenge(8_000_000));
  assert.equal(loanScore({...goal,score:4}),5);
});

test('проверенная база госпремии супруги получает приоритет в пределах доли Отбасы',()=>{
  const d=fixture();
  d.settings.mrp['2026']=tenge(4_000);
  d.bonuses=[{id:'wife-award',account:'wife',year:2026,date:'2027-03-01',eligible:tenge(600_000),credited:0,actual:0,eligibilityConfirmed:true}];
  const estimate=forecast(d,goal,today,{...scenario,otbasyShare:50},{});
  const wife=estimate.deposits.find(row=>row.account==='wife');
  assert.equal(wife?.amount,tenge(200_000));
  assert.match(wife?.reason??'',/госпремии/);
  assert.equal(estimate.deadline?.bonus,0);
  const deposits=estimate.deposits.filter(row=>row.date.startsWith('2026-12'));
  assert.ok(deposits.some(row=>row.account==='bcc'&&row.amount>0));
});

test('вклад с неизвестным сроком и доступностью не финансирует взнос',()=>{
  const d=fixture();
  d.accounts[3].liquidity=undefined;
  const result=forecast(d,goal,today,scenario,{});
  assert.equal(result.deadline?.availableBcc,0);
  assert.ok(!result.deposits.some(row=>row.account==='bcc'));
});

test('рассчитанная ежемесячная поправка заново проходит проверки на взнос, подушку, ОП и ликвидность',()=>{
  const d=fixture();
  const expensive={...goal,price:tenge(28_000_000)};
  const plan=optimizeSavings(d,expensive,today,scenario);
  assert.equal(plan.coverage,false);
  const amount=savingsCorrections(d,expensive,today,plan)?.additionalMonthly;
  assert.ok(amount&&amount>0);
  const model={...plan.model,otbasyShare:90};
  const ready=forecast(d,expensive,today,model,{monthlyExtra:amount,endDate:'2027-09-01'});
  assert.equal(ready.deadline?.deficit,0);
  assert.ok(ready.deadline!.op>=loanScore(expensive)+expensive.buffer);
  assert.ok(ready.rows.every(row=>row.cashFloor>=0));
  const below=forecast(d,expensive,today,model,{monthlyExtra:amount-100_000,endDate:'2027-09-01'});
  assert.ok(below.deadline!.deficit>0||below.deadline!.op<loanScore(expensive)+expensive.buffer||below.rows.some(row=>row.cashFloor<0));
});


test('принятое пополнение после досрочного закрытия месяца переносится в прогноз один раз',()=>{
  const d=fixture();
  d.accounts.push(account('priority','bcc',0,{rate:6,liquidity:'liquid'}));
  d.settings.closings={'2026-11-01':{date:'2026-11-28'}};
  d.plans=[{id:'held',date:'2026-11-28',status:'accepted',items:[
    {id:'priority-item',target:'priority',name:'Мой план',group:'bcc',amount:tenge(100_000),reason:''},
  ]}];
  const result=forecast(d,goal,'2026-11-28',scenario,{});
  assert.deepEqual(result.deposits.filter(row=>row.account==='priority').map(row=>[row.date,row.amount]),[['2026-12-31',tenge(100_000)]]);
});


test('сверенный ОП служит базой, а смена договорной суммы сохраняет вознаграждение',()=>{
  const d=empty();
  const deposit=account('ot','otbasy',900_000,{score:0.75,scoreDate:today,scoreContract:tenge(20_000_000),
    contract:tenge(18_000_000),futureContract:tenge(15_000_000),interest:tenge(16_000)});
  d.accounts=[deposit];
  assert.equal(forecast(d,goal,today,scenario,{}).rows[0].op,15/18);
  assert.equal(forecast(d,goal,today,scenario,{opContract:tenge(15_000_000)}).rows[0].op,1);
  assert.equal(forecast({...d,accounts:[{...deposit,score:0}]},goal,today,scenario,{}).rows[0].op,0);
});

test('срочный вклад после окончания остаётся капиталом и прекращает начислять проценты',()=>{
  const d=empty();
  d.accounts=[account('bcc','bcc',500_000,{nominal:12,rate:20,liquidity:'term',maturity:'2026-12-31'})];
  const [before,after]=forecast(d,goal,today,scenario,{}).rows;
  const expected=tenge(500_000)+Math.round(tenge(500_000)*0.12*30/365);
  assert.equal(before.availableBcc,expected);
  assert.equal(before.capital,expected);
  assert.equal(after.capital,expected);
});

test('независимая модель начисления на начальный остаток воспроизводит ручной расчёт',()=>{
  let principal=12_000_000;
  let accrued=120_000;
  const values=[4_800_000,1_200_000,0].map(contribution=>{
    accrued+=principal*0.02/12;
    principal+=contribution;
    return accrued*1000/2_400_000_000;
  });
  assert.deepEqual(values.map(value=>value.toFixed(4)),['0.0583','0.0700','0.0825']);
});

test('сравнение гипотетических продаж не меняет пользовательские настройки',()=>{
  const data=fixture();
  data.accounts.push(account('gold','market',800_000,{goalIncluded:true,fee:2.5}));
  const optimized=optimizeSavings(data,goal,today,scenario);
  const strategies=compareSavingsStrategies(data,goal,today,optimized);
  assert.equal(strategies.length,7);
  assert.equal(strategies.find(row=>row.id==='early')?.estimate.rows.find(row=>row.date==='2027-01-31')?.saleIncome,tenge(780_000));
  assert.equal(strategies.find(row=>row.id==='partial')?.estimate.rows.find(row=>row.date==='2027-03-31')?.saleIncome,tenge(390_000));
  assert.equal(data.settings.plannedSales,undefined);
  assert.equal(strategies.find(row=>row.id==='dynamic')?.estimate,optimized.estimate);
});

test('CSV раскрывает разрыв и защищает название счёта от исполнения как формулы',()=>{
  const data=fixture();
  data.accounts[1].name='=2+2';
  const rows=monthlySavingsRows(data,optimizeSavings(data,goal,today,scenario),goal.date);
  const csv=savingsPlanCsv(rows);
  assert.match(csv,/Разрыв по взносу и подушке/);
  assert.ok(csv.includes('"\'=2+2 · пополнение, ₸"'));
  assert.equal(csv.split('\r\n').length,rows.length+1);
});

test('пополняемый срочный вклад принимает деньги до окончания в том же месяце',()=>{
  const data=empty();
  data.accounts=[account('cash','cash',0),account('bcc','bcc',100_000,{nominal:15,rate:17,liquidity:'term',maturity:'2026-12-30'})];
  data.rules=[
    {id:'before',name:'До окончания',kind:'income',amount:tenge(100_000),date:'2026-12-20',repeat:'once',active:true},
    {id:'after',name:'После окончания',kind:'income',amount:tenge(50_000),date:'2026-12-31',repeat:'once',active:true},
  ];
  const estimate=forecast(data,{...goal,reserve:0},today,scenario,{});
  assert.deepEqual(estimate.deposits.filter(row=>row.account==='bcc').map(row=>[row.date,row.amount]),
    [['2026-12-29',tenge(100_000)]]);
  assert.ok(estimate.rows[0].availableBcc>tenge(200_000));
});

test('стратегия сохраняет ручные исключения, отдельная отмена переносит их в архив',()=>{
  const data=fixture();
  data.settings.monthlySavingPlan={'2026-11-01':{ot:tenge(10_000)},'2026-12-01':{ot:0,bcc:0},'2027-01-01':{ot:0,bcc:0}};
  const snapshot=structuredClone(data);
  const before=automaticSavings(data,goal,today,scenario);
  assert.ok(before.hasPins);
  const updated=applySavingsStrategy(data,'conservative');
  const after=automaticSavings(updated,goal,today,scenario);
  assert.equal(after.selected.id,'conservative');
  assert.equal(after.activeGoal.buffer,after.selected.target-loanScore(goal));
  assert.deepEqual(updated.settings.monthlySavingPlan,snapshot.settings.monthlySavingPlan);
  const cleared=clearSavingsPins(updated,today);
  assert.deepEqual(cleared.settings.monthlySavingPlan,{'2026-11-01':{ot:tenge(10_000)}});
  assert.deepEqual(Object.keys(cleared.settings.archivedMonthlySavingPlan??{}),['2026-12-01','2027-01-01']);
  assert.ok(after.hasPins);
  assert.equal(automaticSavings(cleared,goal,today,scenario).hasPins,false);
  assert.deepEqual(updated.transactions,data.transactions);
  assert.deepEqual(data,snapshot);
});

test('формат рабочего пространства сохраняет выбранную стратегию и архив месячных сумм',()=>{
  const data=fixture();
  data.settings.monthlySavingPlan={'2027-01-01':{ot:tenge(20_000)}};
  const updated=applySavingsStrategy(data,'yield');
  const restored=settingsSchema.parse(JSON.parse(JSON.stringify(updated.settings)));
  assert.equal(restored.savingsStrategy,'yield');
  assert.deepEqual(restored.monthlySavingPlan,{'2027-01-01':{ot:tenge(20_000)}});
});

test('автоматический план реагирует на подтверждённую смену ставки БЦК',()=>{
  const data=applySavingsStrategy(fixture(),'balanced');
  const original=automaticSavings(data,goal,today,scenario);
  const adjusted={...data,accounts:data.accounts.map(row=>row.kind==='bcc'?{...row,nominal:1,rate:1}:row)};
  const recalculated=automaticSavings(adjusted,goal,today,scenario);
  assert.notEqual(recalculated.active.estimate.deadline?.interest,original.active.estimate.deadline?.interest);
});


test('подтверждённый семейный лимит участвует в оптимизации даже до открытия вклада',()=>{
  const data=fixture();
  data.accounts[1].opening+=tenge(1_000_000);
  data.accounts[2]={...data.accounts[2],opening:0,opened:''};
  data.settings.mrp['2026']=tenge(4_325);
  data.bonuses=[{id:'wife-2026',account:'wife',year:2026,date:'2027-03-01',eligible:0,credited:0,actual:0,eligibilityConfirmed:true}];
  const plan=optimizeSavings(data,goal,today,scenario);
  assert.equal(plan.estimate.deposits.find(row=>row.account==='wife')?.amount,tenge(865_000));
  assert.equal(plan.estimate.deadline?.bonus,tenge(173_000));
});

test('оптимизатор рассматривает переоткрытие без автопродления и проверяет доступность к сделке',()=>{
  const data=fixture();
  data.accounts[3]={...data.accounts[3],liquidity:'term',maturity:'2027-01-30',termMonths:3,nominal:16.7,rollover:false};
  const plan=optimizeSavings(data,goal,today,scenario);
  const renewed=plan.candidates.filter(row=>row.termDecision?.renewalRate!==undefined);
  assert.ok(renewed.some(row=>row.termDecision?.renewalRate===16.7));
  assert.ok(renewed.some(row=>(row.termDecision?.topup??0)>0));
  assert.ok(renewed.every(row=>(row.estimate.rows.find(month=>month.date==='2027-02-28')?.availableBcc??0)===0));
  assert.equal(data.accounts[3].rollover,false);
});

test('для дополнительного ежемесячного взноса с декабря по август есть девять дат',()=>{
  assert.equal(planningMonths('2026-11-30','2027-08-31'),9);
  assert.equal(planningMonths('2026-12-01','2027-08-31'),9);
});

test('план отдельно учитывает покупку и исключает уже оплаченную подписку',()=>{
  const data=fixture();
  data.rules.push({id:'subscription',name:'Подписка',date:'2026-12-02',kind:'expense',repeat:'once',amount:tenge(10_350),active:true});
  data.events.push({id:'subscription@2026-12-02',date:'2026-12-02',rule:'subscription',name:'Подписка',kind:'expense',
    amount:tenge(10_350),status:'received',comment:''});
  const plan=nextMonthPlan(data,today,null,'2026-12-01');
  assert.ok(!plan.obligations.some(row=>row.name==='Подписка'));
  assert.equal(plan.paid.find(row=>row.name==='Подписка')?.paid,tenge(10_350));
  const projected=forecast(data,goal,today,scenario,{});
  assert.equal(projected.rows.find(row=>row.date==='2026-12-31')?.expenses,tenge(570_000));
  assert.equal(projected.rows.find(row=>row.date==='2027-01-31')?.expenses,tenge(670_000));
});

test('актуальный снимок ОП сохраняется при выборе стратегии и чтении сохранённых данных',()=>{
  const data=fixture();
  const current={...data.accounts[1],score:0.4,scoreDate:today,scoreContract:tenge(20_000_000),
    contract:tenge(20_000_000),futureContract:tenge(15_000_000),interest:tenge(8_500)};
  data.accounts[1]=current;
  const restored=dataSchema.parse(JSON.parse(JSON.stringify(applySavingsStrategy(data,'balanced'))));
  assert.equal(restored.accounts[1].score,0.4);
  assert.equal(openingOpInterest(restored.accounts[1]),tenge(8_000));
  assert.deepEqual(regressedOtbasySnapshots(restored.accounts,[{...current,scoreDate:undefined}]),[restored.accounts[1]]);
  assert.deepEqual(regressedOtbasySnapshots(restored.accounts,[current]),[]);
});

test('пополнение после даты сверки начинает приносить вознаграждение со своей даты',()=>{
  const deposit=account('ot','otbasy',100_000,{score:1,scoreDate:today,scoreContract:tenge(10_000_000),contract:tenge(10_000_000),rate:2});
  const transfer={id:'move',kind:'transfer' as const,name:'Взнос',date:'2026-12-11',amount:tenge(100_000),from:'cash',to:'ot',event:'',reservation:'',category:'',sold:0};
  const result=opInterestAt(deposit,[transfer],'2026-12-21');
  assert.equal(result,tenge(10_000)+5_556+11_111);
});

test('семейный взнос обязателен для всех стратегий, включая пустой вклад и старое закрепление',()=>{
  const data=fixture();
  data.accounts[2]={...data.accounts[2],opening:0,opened:''};
  data.settings.mrp['2026']=tenge(4_325);
  data.settings.monthlySavingPlan={'2026-12-01':{ot:tenge(1_500_000),wife:0}};
  const configured={...goal,familyPackage:true,familyAccount:'wife',familyMonth:'2026-12-01',familyContribution:tenge(865_000)};
  const result=automaticSavings(data,configured,today,scenario);
  for(const {estimate} of [result.active,...result.profiles.map(row=>row.plan)]){
    assert.deepEqual(estimate.deposits.filter(row=>row.account==='wife').map(row=>row.amount),[tenge(865_000)]);
    assert.equal(estimate.familyConditional,true);
    assert.equal(estimate.rows[0].bonus,0);
    assert.equal(estimate.deadline?.bonus,tenge(346_000));
  }
  assert.equal(data.accounts[2].opening,0);
  assert.equal(data.transactions.length,0);
});

test('частичный фактический взнос вычитается из семейного плана и не уменьшает расчёт премии',()=>{
  const data=fixture();
  data.accounts[2]={...data.accounts[2],opening:0,opened:''};
  data.settings.mrp['2026']=tenge(4_325);
  data.transactions.push({id:'family-transfer',name:'Взнос супруге',kind:'transfer',from:'cash',to:'wife',
    date:today,amount:tenge(300_000),category:'',event:'',reservation:'',sold:0});
  const configured={...goal,familyPackage:true,familyAccount:'wife',familyMonth:today,familyContribution:tenge(865_000)};
  const result=forecast(data,configured,today,scenario,{allOtbasy:true,conditionalBonus:true});
  assert.equal(result.deposits.find(row=>row.account==='wife')?.amount,tenge(565_000));
  assert.equal(result.deadline?.bonus,tenge(346_000));
});

test('январские деньги не финансируют декабрьский взнос, ранний декабрьский взнос даёт больший ОП',()=>{
  const data=empty();
  data.accounts=[account('cash','cash',0),account('ot','otbasy',0,{rate:2,contract:tenge(32_000_000)})];
  data.rules=[{id:'one',name:'Поступление',kind:'income',amount:tenge(4_750_000),date:'2026-12-01',repeat:'once',active:true}];
  const early=forecast(data,goal,today,scenario,{allOtbasy:true});
  const late=forecast({...data,rules:[{...data.rules[0],date:'2026-12-31'}]},goal,today,scenario,{allOtbasy:true});
  assert.equal(early.deposits.find(row=>row.account==='ot')?.date,'2026-12-01');
  assert.equal(late.deposits.find(row=>row.account==='ot')?.date,'2026-12-31');
  assert.ok(early.rows[0].op>late.rows[0].op);
  assert.equal(early.rows[0].target,tenge(17_000_000));
  assert.equal(forecast(data,{...goal,contractChangeDate:'2027-08-31'},today,scenario,{opContract:tenge(30_000_000)}).deadline?.target,tenge(16_000_000));
});

test('прогноз БЦК восстанавливает проценты до старта, учитывая уже выплаченные',()=>{
  const data=empty();
  data.accounts=[account('bcc','bcc',800_000,{opened:'2026-10-30',maturity:'2027-01-30',liquidity:'term',nominal:16.7,paidInterest:0})];
  const result=forecast(data,goal,'2026-11-30',scenario,{});
  const january=result.rows.find(row=>row.date==='2027-01-31')!;
  const expected=tenge(800_000)+Math.round(tenge(800_000)*0.167*92/365);
  assert.ok(Math.abs(january.availableBcc-expected)<=2);
  data.accounts[0].paidInterest=tenge(10_000);
  assert.equal(forecast(data,goal,'2026-11-30',scenario,{}).rows.find(row=>row.date==='2027-01-31')?.availableBcc,january.availableBcc-tenge(10_000));
});

test('срочная лестница рассматривает разные месяцы и возвращает деньги для повторного размещения',()=>{
  const data=fixture();
  data.accounts[3]={...data.accounts[3],liquidity:'term',maturity:'2027-01-30',nominal:16.7,termMonths:2};
  const result=forecast(data,{...goal,depositMinimumGain:0},today,{...scenario,otbasyShare:35},{ladderShare:100,noBccFunding:true});
  const placements=result.termActions.filter(row=>row.action==='Сценарное срочное размещение');
  assert.ok(new Set(placements.map(row=>row.date.slice(0,7))).size>=3);
  assert.ok(result.termActions.some(row=>row.action==='Окончание срочного размещения'));
  assert.ok(placements.some(row=>row.date.startsWith('2027-04')||row.date.startsWith('2027-05')));
});

test('семейная премия появляется к марту, а подушка остается отдельной от взноса',()=>{
  const data=fixture();
  data.settings.mrp['2026']=tenge(4325);
  const configured={...goal,familyPackage:true,familyAccount:'wife',familyMonth:today,familyContribution:tenge(865_000),familyMergeDate:'2027-08-31'};
  const result=forecast(data,configured,today,scenario,{allOtbasy:true,conditionalBonus:true});
  assert.equal(result.rows.find(row=>row.date==='2027-02-28')?.bonus,0);
  assert.equal(result.rows.find(row=>row.date==='2027-03-31')?.bonus,tenge(346_000));
  assert.ok(result.deadline!.reserves>0);
  assert.equal(result.deadline!.target,tenge(9_000_000));
  assert.equal(result.rows.find(row=>row.date==='2027-02-28')?.op,result.rows.find(row=>row.date==='2027-02-28')?.personalOp);
});

test('срочные размещения, гос­премии и переводы сохраняют баланс капитала по периодам',()=>{
  const data=fixture();
  data.accounts[3]={...data.accounts[3],liquidity:'term',opened:'2026-10-30',maturity:'2027-01-30',nominal:16.7,termMonths:3};
  data.settings.mrp['2026']=tenge(4325);
  const configured={...goal,familyPackage:true,familyAccount:'wife',familyMonth:today,familyContribution:tenge(865_000),depositMinimumGain:0};
  const result=forecast(data,configured,today,{...scenario,otbasyShare:35},{ladderShare:100,conditionalBonus:true,noBccFunding:true});
  let capital=result.startingCapital,interest=0,bonus=0;
  for(const row of result.rows){
    assert.equal(row.capital,capital+row.income-row.expenses+row.interest-interest+row.bonus-bonus,row.date);
    capital=row.capital;interest=row.interest;bonus=row.bonus;
  }
  const denied=forecast(data,configured,today,scenario,{conditionalBonus:true,allOtbasy:true,noFamilyMerge:true});
  const combined=forecast(data,configured,today,scenario,{conditionalBonus:true,allOtbasy:true});
  assert.equal(denied.deadline!.capital,combined.deadline!.capital);
  assert.equal(denied.deadline!.op,denied.deadline!.personalOp);
  assert.ok(denied.deadline!.availableDown<combined.deadline!.availableDown);
});

test('январское размещение БЦК показывает возврат отдельно от новых денег',()=>{
  const steps=[
    {date:'2027-01-25',account:'bcc',maturity:'2027-04-25',amount:4_797_410,action:'Сценарное срочное размещение'},
    {date:'2027-01-30',account:'bcc',amount:83_367_452,action:'Окончание действующего вклада'},
    {date:'2027-01-30',account:'bcc',maturity:'2027-04-30',amount:83_367_452,action:'Сценарное срочное размещение'},
  ];
  const result=forecast(empty(),goal,today,scenario,{});
  assert.deepEqual(bccPlacementBreakdown({...result,termActions:steps},'bcc','2027-01-01').map(row=>[row.rolled,row.additional]),
    [[0,4_797_410],[83_367_452,0]]);
});

test('семейная цель учитывает ремонт отдельно и рассчитывается до декабря 2030 года',()=>{
  const data=empty();
  data.accounts=[
    account('ot','otbasy',55_000_000,{contract:tenge(32_000_000),interest:tenge(1_900_000),opened:'2023-01-01'}),
    account('reserve','reserve',2_000_000),
  ];
  const familyGoal={...goal,price:tenge(110_000_000),renovation:tenge(25_000_000),reserve:tenge(2_000_000),
    date:'2030-12-31',latest:'2030-12-31',score:16,buffer:0,intermediate:false,mortgageYears:6};
  const before=structuredClone(data);
  const result=forecast(data,familyGoal,today,scenario,{opContract:familyGoal.price});
  assert.equal(result.deadline?.date,'2030-12-31');
  assert.equal(result.deadline?.target,tenge(82_000_000));
  assert.equal(result.deadline?.requiredDown,tenge(55_000_000));
  assert.equal(result.deadline?.availableRenovation,0);
  assert.equal(result.deadline?.deficit,tenge(25_000_000));
  assert.equal(result.reached,'');
  assert.ok(result.deadline!.opCurrentContract>result.deadline!.opFutureContract);
  assert.deepEqual(data,before);
  data.accounts.push(account('cash','cash',25_000_000));
  const funded=forecast(data,familyGoal,today,scenario,{opContract:familyGoal.price});
  assert.equal(funded.deadline?.availableRenovation,tenge(25_000_000));
  assert.equal(funded.deadline?.deficit,0);
  assert.equal(funded.deadline?.savings,tenge(82_000_000));
});

test('премия переносит только непоощрённую базу, соблюдает даты и исключает неподходящего владельца',()=>{
  const data=empty();
  data.settings.mrp['2026']=tenge(4325);
  data.accounts=[
    account('ot','otbasy',2_000_000,{contract:tenge(32_000_000),eligible:tenge(2_000_000),opened:'2022-03-01'}),
    account('wife','otbasy',900_000,{eligible:tenge(900_000),opened:'2023-03-01'}),
  ];
  data.bonuses=[{id:'no-wife',year:2026,account:'wife',date:'2027-03-01',eligible:tenge(900_000),credited:0,actual:0,ineligible:true}];
  const familyGoal={...goal,intermediate:false,score:16,mortgageYears:10,familyPackage:true,
    familyAccount:'wife',familyMonth:today,date:'2030-12-31',latest:'2030-12-31'};
  const result=forecast(data,familyGoal,today,scenario,{conditionalBonus:true,endDate:'2029-04-01'});
  const byDate=(date:string)=>result.rows.find(row=>row.date===date)!;
  assert.equal(byDate('2027-02-28').bonus,0);
  assert.equal(byDate('2027-03-31').bonus,tenge(173_000));
  assert.equal(byDate('2028-02-29').bonus,tenge(173_000));
  assert.equal(byDate('2028-03-31').otbasyBalances.ot,tenge(2_360_720));
  assert.equal(byDate('2028-03-31').otbasyBalances.wife,tenge(1_080_000));
  assert.equal(byDate('2029-03-31').otbasyBalances.ot,tenge(2_400_000));
  assert.equal(data.accounts[0].opening,tenge(2_000_000));
});

test('жилищный заём ограничен тарифом и свободным потоком после обязательств',()=>{
  const data=empty();
  data.accounts=[
    account('ot','otbasy',55_000_000,{contract:tenge(32_000_000),interest:tenge(1_800_000),opened:'2022-03-01'}),
    account('cash','cash',25_000_000),account('reserve','reserve',2_000_000),
  ];
  data.rules=[
    {id:'salary',name:'Зарплата с дежурствами',kind:'income',amount:tenge(1_000_000),date:today,repeat:'monthly',active:true},
    {id:'prem',name:'Премия',kind:'income',amount:tenge(2_000_000),date:today,repeat:'quarterly',active:true},
    {id:'mortgage',name:'Действующий платёж',kind:'expense',amount:tenge(350_000),date:today,repeat:'monthly',active:true},
  ];
  data.categories=[{id:'life',name:'На жизнь',budget:tenge(400_000),minimum:0,maximum:tenge(500_000),rank:0,flexible:true}];
  const familyGoal={...goal,price:tenge(110_000_000),renovation:tenge(25_000_000),reserve:tenge(2_000_000),
    date:'2027-01-31',latest:'2027-01-31',score:16,buffer:0,intermediate:false,mortgageYears:10,comfortablePayment:tenge(900_000)};
  const result=forecast(data,familyGoal,today,scenario,{endDate:'2027-02-01'});
  assert.ok(result.renovationReady);
  assert.equal(result.reached,'');
  assert.equal(result.deadline?.mortgageYears,6);
  assert.equal(result.deadline?.mortgageBudget?.spare,tenge(250_000));
  assert.equal(result.deadline?.mortgageBudget?.stable,tenge(1_000_000));
  assert.ok(result.deadline!.mortgagePayment!>tenge(250_000));
});

test('ограничение Отбасы действует до заданного дня и сохраняет доступные госпремии',()=>{
  const data=empty();
  data.settings.mrp['2026']=tenge(4325);
  data.settings.monthlySavingPlan={'2026-12-01':{ot:tenge(3_000_000)},'2027-01-01':{ot:tenge(3_000_000)}};
  data.accounts=[
    account('cash','cash',18_000_000),
    account('ot','otbasy',450_000,{contract:tenge(32_000_000),eligible:tenge(450_000),rate:2,opened:'2022-01-01'}),
    account('wife','otbasy',0,{rate:2,opened:'2026-10-01'}),
    account('bcc','bcc',800_000,{rate:18.04,nominal:16.7,liquidity:'term',maturity:'2027-01-30',opened:'2026-10-30',termMonths:3}),
  ];
  const familyGoal={...goal,price:tenge(110_000_000),date:'2030-12-31',latest:'2030-12-31',
    score:16,mortgageYears:10,largeOtbasyFrom:'2028-01-15',familyPackage:true,familyAccount:'wife',
    familyMonth:today,familyContribution:tenge(865_000)};
  const result=forecast(data,familyGoal,today,scenario,{allOtbasy:true,conditionalBonus:true,endDate:'2028-02-01',
    termDecision:{account:'bcc',transferShare:100,months:3}});
  const total=(accountId:string,year:string)=>result.deposits.filter(x=>x.account===accountId&&x.date.startsWith(year)).reduce((s,x)=>s+x.amount,0);
  assert.equal(total('ot','2026'),tenge(415_000));
  assert.equal(total('wife','2026'),tenge(865_000));
  assert.equal(total('ot','2027'),tenge(938_600));
  assert.equal(total('wife','2027'),tenge(938_600));
  assert.ok(result.deposits.some(x=>x.account==='ot'&&x.date>='2028-01-15'&&x.amount>tenge(1_000_000)));
  assert.ok(result.rows.filter(x=>x.date<'2028-01-15').every(x=>x.bcc<=tenge(10_000_000)));
  assert.ok(!result.termActions.some(x=>x.action==='Перевод в Отбасы'&&x.date<'2028-01-15'));
  assert.equal(data.settings.monthlySavingPlan['2026-12-01'].ot,tenge(3_000_000));
});
