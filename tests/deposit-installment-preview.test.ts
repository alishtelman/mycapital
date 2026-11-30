import assert from 'node:assert/strict';
import {test} from 'node:test';
import {empty,forecast,schedule,type Account,type Entry,type Goal} from '../lib/finance.ts';
import {termDepositPreview} from '../lib/deposit-preview.ts';
import {parseInstallmentPositions,selectInstallmentPositions,simulateInstallmentPayoff} from '../lib/installment-positions.ts';
import {saveKaspiSchedule} from '../lib/debt-planning.ts';

const account:Account={id:'term',name:'Депозит',kind:'bcc',owner:'',opening:50_000_000,rate:18,basis:0,
  maturity:'2027-02-01',contract:0,futureContract:0,score:0,interest:0,eligible:0,awarded:0,fee:0,earlyRate:0,
  opened:'2026-11-01',rollover:false,liquidity:'term',nominal:15};
const today='2026-12-01';

test('срочный вклад начисляет доход по номинальной ставке только за фактические дни пополнения',()=>{
  const entry:Entry={id:'add',name:'Пополнение',kind:'transfer',date:'2026-12-01',amount:20_000_000,from:'cash',to:account.id,
    category:'',event:'',reservation:'',sold:0};
  const preview=termDepositPreview(account,[entry],today,10_000_000,'2027-01-01')!;
  assert.equal(preview.accrued,Math.round(50_000_000*0.15*30/365));
  assert.equal(preview.full,Math.round(50_000_000*0.15*30/365)+Math.round(70_000_000*0.15*62/365));
  assert.equal(preview.additional,Math.round(10_000_000*0.15*31/365));
  assert.equal(termDepositPreview({...account,paidInterest:500_000},[entry],today)!.payout,70_000_000+preview.full-500_000);
  assert.equal(termDepositPreview(account,[entry],today,10_000_000,account.maturity)!.additional,0);
});

test('позиции с одинаковым названием не дублируют банковский график и дают проверяемую оценку ЧДП',()=>{
  const data=saveKaspiSchedule({...empty(),accounts:[{...account,id:'cash',kind:'cash',opening:2_000_000}]},
    {id:'kaspi',name:'Kaspi',mode:'aggregate',text:'2026-12-20 9000\n2027-01-20 3000',date:today});
  const debt=data.debts[0];
  debt.positions=parseInstallmentPositions('Магазин,6000,3,2\nМагазин,6000,3,1');
  const result=selectInstallmentPositions(data,debt,600_000,'count');
  assert.equal(result.positions.length,2);
  assert.equal(schedule(debt).length,2);
  assert.equal(result.contractsLeft,1);
  assert.equal(result.spent,600_000);
  const simulated=simulateInstallmentPayoff(data,debt,today,result)!;
  assert.equal(simulated.debts[0].balance,600_000);
  assert.equal(simulated.transactions[0].amount,600_000);
  assert.equal(data.transactions.length,0);
  assert.equal(data.debts[0].balance,1_200_000);
  assert.equal(simulateInstallmentPayoff(data,debt,today,selectInstallmentPositions(data,debt,0,'full'))!.debts[0].balance,0);
  assert.equal(selectInstallmentPositions(data,{...debt,positions:debt.positions.slice(1)},600_000,'count').spent,0);
});

test('пустой или некорректный список детализации отклоняется',()=>{
  assert.throws(()=>parseInstallmentPositions(''));
  assert.throws(()=>parseInstallmentPositions('Магазин,1000,3,3'));
});

test('условный перевод и переоткрытие не удваивают деньги и меняют доступность вклада',()=>{
  const data=empty();
  data.accounts=[account,{...account,id:'ot',kind:'otbasy',opening:0,contract:100_000_000,rate:2}];
  const goal:Goal={id:'goal',name:'Квартира',price:100_000_000,down:50,reserve:0,date:'2027-03-31',latest:'2027-04-30',
    score:5,buffer:0,laterScore:16,rentMin:0,rentMax:0,rate:0,laterRate:0,completed:false};
  const baseline=forecast(data,goal,today,undefined,{});
  const moved=forecast(data,goal,today,undefined,{termDecision:{account:'term',transferShare:100,months:3}});
  assert.equal(moved.rows[2].bcc,0);
  assert.equal(moved.rows[2].capital,baseline.rows[2].capital+moved.rows[2].otInterest);
  assert.ok(moved.deadline!.op>baseline.deadline!.op);
  const renewed=forecast(data,goal,today,undefined,{termDecision:{account:'term',transferShare:0,renewalRate:14,months:3}});
  assert.equal(renewed.deadline!.availableBcc,0);
  assert.ok(renewed.deadline!.capital>baseline.deadline!.capital);
  assert.ok(renewed.rows.find(row=>row.date==='2027-05-31')!.availableBcc>0);
  assert.equal(data.accounts[0].maturity,'2027-02-01');
});
