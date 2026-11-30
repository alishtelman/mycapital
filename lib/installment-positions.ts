import {balance,effectiveDebt,month,schedule,sum,type Data,type Debt,type Entry,type InstallmentPosition} from './finance.ts';
import {saveKaspiSchedule,updateDebtCalendar} from './debt-planning.ts';

export function parseInstallmentPositions(csv:string):InstallmentPosition[]{
  const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  const positions:InstallmentPosition[]=[];
  for(const [index,line] of lines.entries()){
    if(index===0&&/^рассрочка[,;\t]/i.test(line))continue;
    if(!line.trim())continue;
    const [name,amount,total,paid,...extra]=line.split(/[,;\t]/).map(part=>part.trim());
    const balance=Number(amount?.replace(/\s/g,''))*100;
    const count=total?Number(total):undefined;
    const done=paid?Number(paid):undefined;
    if(!name||extra.length||!Number.isSafeInteger(balance)||balance<=0||balance>1e12||
      (count===undefined?done!==undefined:!Number.isInteger(count)||count>600||done===undefined||!Number.isInteger(done)||done<0||done>=count)){
      throw new Error(`Проверьте строку ${index+1}. Укажите название, остаток в целых тенге, всего платежей и оплачено.`);
    }
    positions.push({name,balance,total:count,paid:done});
  }
  if(!positions.length||positions.length>600)throw new Error('Добавьте от 1 до 600 рассрочек.');
  return positions;
}

export type PayoffPriority='cost'|'count'|'payment'|'mortgage'|'full';

export function selectInstallmentPositions(data:Data,debt:Debt,budget:number,priority:PayoffPriority,deadline?:string){
  const current=effectiveDebt(debt,data);
  const payments=schedule(current);
  const positions=(debt.positions??[]).map((row,index)=>{
    const remaining=row.total!==undefined&&row.paid!==undefined?row.total-row.paid:undefined;
    return {...row,index,remaining,monthly:remaining?Math.round(row.balance/remaining):undefined,
      end:remaining&&current.date?month(current.date,remaining-1):undefined};
  });
  const reconciled=sum(positions.map(row=>row.balance))===current.balance&&positions.length>0;
  const target=priority==='full'?current.balance:Math.min(current.balance,Math.max(0,budget));
  let remainingBudget=target;
  const chosen:typeof positions=[];
  const full=priority==='full'&&current.balance>0;
  if(reconciled&&priority!=='cost'){
    const ranked=positions.filter(row=>priority!=='mortgage'||!!row.end&&!!deadline&&row.end>=deadline)
      .sort((a,b)=>{
        if(priority==='payment'||priority==='mortgage')return (a.remaining??Infinity)-(b.remaining??Infinity)||a.balance-b.balance;
        return a.balance-b.balance;
      });
    for(const row of ranked){
      if(row.balance>remainingBudget)continue;
      chosen.push(row);
      remainingBudget-=row.balance;
    }
  }
  const selectionComplete=chosen.every(row=>row.monthly!==undefined);
  const estimate=full?payments.map(row=>({date:row.date,reduction:row.amount})):
    !selectionComplete?[]:payments.map((row,index)=>({date:row.date,reduction:Math.min(row.amount,
      sum(chosen.map(item=>{
        if(!item.remaining||index>=item.remaining)return 0;
        return Math.floor(item.balance/item.remaining)+(index<item.balance%item.remaining?1:0);
      })))}));
  return {positions,chosen,reconciled,spent:full?current.balance:target-remainingBudget,
    contractsLeft:reconciled?positions.length-chosen.length:undefined,estimate};
}

export function simulateInstallmentPayoff(data:Data,debt:Debt,date:string,selection:ReturnType<typeof selectInstallmentPositions>){
  if(!selection.spent||sum(selection.estimate.map(row=>row.reduction))!==selection.spent)return null;
  const source=data.accounts.filter(account=>account.kind==='cash'&&account.goalPurpose!=='cushion')
    .find(account=>balance(account,data.transactions)>=selection.spent);
  if(!source)return null;
  const reductions=new Map(selection.estimate.map(row=>[row.date,row.reduction]));
  const remaining=schedule(effectiveDebt(debt,data)).map(row=>({...row,amount:row.amount-(reductions.get(row.date)??0)})).filter(row=>row.amount>0);
  const updated=remaining.length?saveKaspiSchedule(data,{id:debt.id,name:debt.name,mode:'aggregate',
    text:remaining.map(row=>row.date+' '+(row.amount/100).toFixed(2)).join('\n'),date}):
    updateDebtCalendar({...data,debts:data.debts.map(row=>row.id===debt.id?{...row,balance:0,payment:0,installments:[]}:row)},
      {...debt,balance:0,payment:0,installments:[]},date);
  const entry:Entry={id:'simulated-kaspi-payoff',name:'Оценка досрочного погашения',kind:'expense',date,
    from:source.id,to:'',amount:selection.spent,category:'',event:'',reservation:'',sold:0};
  return {...updated,transactions:[...updated.transactions,entry]};
}
