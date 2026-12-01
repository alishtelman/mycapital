import {affordablePrincipal,defaultForecastMrp,housingPayment,housingTerm} from './housing-loan.ts';

export type Account = {id:string; name:string; kind:'cash'|'otbasy'|'bcc'|'reserve'|'market'; owner:string; opening:number; rate:number; basis:number; maturity:string; contract:number; futureContract:number; score:number; interest:number; eligible:number; awarded:number; fee:number; earlyRate:number; opened:string; rollover:boolean; balanceDate?:string; scoreDate?:string; scoreContract?:number; contractScore?:number; contractMonths?:number; tariff?:string; effectiveRate?:number; paidInterest?:number; liquidity?:'liquid'|'term'; nominal?:number; termMonths?:number; goalIncluded?:boolean; goalShare?:number; goalAmount?:number; goalPurpose?:'down'|'cushion'};
export type Entry = {id:string; date:string; name:string; kind:'income'|'expense'|'transfer'|'sale'|'valuation'; amount:number; from:string; to:string; category:string; event:string; reservation:string; sold:number; plannedSale?:string; budgetMonth?:string; openingBalanceIncluded?:boolean; reducePayment?:boolean; finalPayment?:boolean; reserveUses?:{id:string;amount:number}[]; comment?:string};
export type Event = {id:string; name:string; date:string; kind:'income'|'expense'|'saving'|'notice'; amount:number; status:'planned'|'partial'|'received'|'settled_before_tracking'|'moved'|'canceled'; rule:string; comment:string; deadline?:string; payment?:Payment};
export type Payment = {category?:string; minimum?:number; maximum?:number; account?:string; priority?:number; partial?:boolean; early?:boolean; automatic?:boolean; reminders?:number[]; comment?:string; grace?:number; discount?:number};
export type Rule = {id:string; name:string; kind:'income'|'expense'; amount:number; date:string; base?:number; percent?:number; repeat:'monthly'|'weekly'|'fortnightly'|'bimonthly'|'quarterly'|'semiannual'|'yearly'|'once'|'custom'; active:boolean; payment?:Payment; dates?:string[]; uncertain?:boolean};
export type Category = {id:string; name:string; budget:number; minimum:number; maximum:number; rank:number; flexible:boolean};
export type Purchase = {id:string; name:string; date:string; amount:number; minimum:number; maximum:number; rank:number; required:boolean; movable:boolean; staged:boolean; category:string; status:'planned'|'done'|'canceled'; comment:string};
export type InstallmentPosition={name:string;balance:number;total?:number;paid?:number};
export type Debt = {id:string; name:string; kind:'mortgage'|'installment'; balance:number; payment:number; date:string; rate:number; apr:number; original:number; confirmed:boolean; kaspiMode?:'aggregate'|'individual'; accountedPayments?:string[]; positions?:InstallmentPosition[]; positionsDate?:string; installments?:{date:string;amount:number}[]};
export type Goal = {id:string; name:string; price:number; down:number; reserve:number; date:string; latest:string; score:number; buffer:number; laterScore:number; rentMin:number; rentMax:number; rate:number; laterRate:number; completed:boolean; primary?:boolean; areaMin?:number; areaMax?:number; renovation?:number; bccAnnualRateDrop?:number; mortgageYears?:number; largeOtbasyFrom?:string; comfortablePayment?:number; intermediate?:boolean; familyPackage?:boolean; familyAccount?:string; familyMonth?:string; familyContribution?:number; familyPremiumConfirmed?:boolean; familyMergeConfirmed?:boolean; familyMergeDate?:string; contractChangeDate?:string; depositMinimumGain?:number; futureBccRate?:number; futureBccMonths?:number};
export type Scenario = {id:string; name:string; income:number; expenses:number; rates:number; market:number; price:number; bonusDelay:number; otbasyShare:number};
export type Item = {id:string; name:string; amount:number; target:string; reason:string; group:string; budgetMonth?:string};
export type Plan = {id:string; date:string; items:Item[]; status:'accepted'|'released'};
export type Bonus = {id:string; account:string; year:number; date:string; eligible:number; credited:number; actual:number; eligibilityConfirmed?:boolean; ineligible?:boolean};
export type SavingsStrategy='automatic'|'yield'|'balanced'|'conservative';
export type Settings = {firstTrackingMonth?:string; livingAccount?:string; monthly?:Record<string,Record<string,number>>; conservative?:boolean; safetyDays?:number; reminderTime?:string; timeZone?:string; monthlySavingPlan?:Record<string,Record<string,number>>; archivedMonthlySavingPlan?:Record<string,Record<string,number>>; savingsStrategy?:SavingsStrategy; roadmap?:Record<string,{done?:boolean;date?:string}>; plannedSales?:{id:string;account:string;date:string;value:number;proceeds:number}[]; partialMonths?:Record<string,boolean>; notifications?:Record<string,{read?:boolean; until?:string}>; closings?:Record<string,{date:string; score?:number; interest?:number; carried?:Record<string,number>}>; mrp:Record<string,number>; forecastMrp?:Record<string,number>; priority:string[]};
export type Data = {accounts:Account[]; transactions:Entry[]; events:Event[]; rules:Rule[]; categories:Category[]; purchases:Purchase[]; debts:Debt[]; goals:Goal[]; scenarios:Scenario[]; plans:Plan[]; bonuses:Bonus[]; settings:Settings};

export const empty = ():Data => ({accounts:[],transactions:[],events:[],rules:[],categories:[],purchases:[],debts:[],goals:[],scenarios:[],plans:[],bonuses:[],settings:{mrp:{},priority:['bills','living','purchases','reserve','otbasy','bcc','debt','free']}});
export const sum = (items:number[]) => items.reduce((a,b)=>a+b,0);
export const money = (n:number) => new Intl.NumberFormat('ru-KZ',{maximumFractionDigits:2}).format(n/100)+' ₸';
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Almaty'}).format(new Date());
const stamp = (date:string) => Date.parse(date+'T00:00:00Z');
export const days = (from:string,to:string) => Math.round((stamp(to)-stamp(from))/86400000);
export const addDays = (date:string,n:number) => new Date(stamp(date)+n*86400000).toISOString().slice(0,10);
export function month(date:string,n:number) {
  const [y,m,d]=date.split('-').map(Number);
  const last=new Date(Date.UTC(y,m+n,0)).getUTCDate();
  return new Date(Date.UTC(y,m+n-1,Math.min(d,last))).toISOString().slice(0,10);
}
export const first = (date:string) => date.slice(0,7)+'-01';
export const depositYield = (amount:number,rate:number,days:number,effective=false) =>
  Math.round(amount*(effective ? Math.pow(1+rate/100,Math.max(0,days)/365)-1 : rate/100*Math.max(0,days)/365));
export function bccYield(account:Account,principal:number,span:number,rateFactor=1){
  return account.nominal&&account.nominal>0
    ?depositYield(principal,account.nominal*rateFactor,span)
    :depositYield(principal,account.rate*rateFactor,span,true);
}
export function otbasyDays(from:string,to:string){
  const dayNumber=(date:string)=>{
    const [year,month,day]=date.split('-').map(Number);
    return year*360+(month-1)*30+Math.min(day,30);
  };
  return Math.max(0,dayNumber(to)-dayNumber(from));
}
export function otbasyYield(principal:number,rate:number,from:string,to:string){
  return Math.round(principal*rate*otbasyDays(from,to)/36000);
}
export const score = (interest:number,contract:number) => contract>0 ? interest*1000/contract : 0;
export const openingOpInterest = (account:Account) => account.scoreDate
  ? Math.round(account.score*(account.scoreContract||account.contract)/1000)
  : account.interest||Math.round(account.score*(account.scoreContract||account.contract)/1000);
export function primaryOtbasy(accounts:Account[]){
  return accounts.filter(a=>a.kind==='otbasy'&&goalShare(a)>0&&goalPurpose(a)==='down')
    .sort((a,b)=>b.contract-a.contract)[0];
}
export function regressedOtbasySnapshots(current:Account[],incoming:Account[]){
  return current.filter(account=>account.kind==='otbasy'&&account.scoreDate&&incoming.some(next=>
    next.id===account.id&&(!next.scoreDate||next.scoreDate<account.scoreDate!)));
}
export const forecastMrp = (settings:Settings) => ({...defaultForecastMrp,...settings.forecastMrp,...settings.mrp});
export const bonus = (eligible:number,mrp:number,previouslyRewarded=0) => Math.round(Math.min(Math.max(0,eligible-previouslyRewarded),mrp*200)*0.2);
export const downPayment = (goal:Goal) => Math.round(goal.price*Math.max(goal.down,goal.intermediate?50:0)/100);
export const primaryGoal = (goals:Goal[]) => goals.find(g=>!g.completed&&g.primary)??goals.find(g=>!g.completed);
export const purchaseDownPayment = (goal:Goal,contract:number,priceFactor=1) =>
  Math.max(Math.round(downPayment(goal)*priceFactor),Math.ceil(contract/2));
export function accruedBccInterest(a:Account,entries:Entry[],end:string){
  let cursor=a.balanceDate&&a.balanceDate>a.opened?a.balanceDate:a.opened;
  if(!cursor||!end||end<=cursor||!a.nominal)return 0;
  let principal=a.opening,total=0;
  const moves=entries.filter(t=>!t.openingBalanceIncluded&&(t.from===a.id||t.to===a.id))
    .sort((x,y)=>x.date.localeCompare(y.date));
  for(const item of moves.filter(t=>t.date>=cursor&&t.date<end)){
    total+=bccYield(a,principal,days(cursor,item.date));
    principal+=(item.to===a.id?item.amount:0)-(item.from===a.id?item.amount:0);
    cursor=item.date;
  }
  return total+bccYield(a,principal,days(cursor,end));
}
export const largeOtbasyFrom = (goal:Goal) => goal.largeOtbasyFrom??(goal.mortgageYears?'2028-01-01':'');
export const protectedDepositCeiling = 1_000_000_000;
export const loanScore = (goal:Goal) => Math.max(goal.score,goal.mortgageYears?16:goal.intermediate?5:0);
export const ruleAmount = (r:Rule) => r.base&&r.percent ? Math.round(r.base*r.percent/100) : r.amount;
export const categoryBudget = (d:Data,c:Category,date:string) => d.settings.monthly?.[first(date)]?.[c.id]??c.budget;
export const availableForGoal = (a:Account,date:string) => a.goalIncluded!==false && (a.kind==='otbasy'||a.kind==='reserve'||(a.kind==='bcc'&&(!a.maturity||a.maturity<=date)&&(a.liquidity!=='term'||!!a.maturity)));
export const entryMonth = (entry:Entry) => entry.budgetMonth??first(entry.date);
export const balance = (a:Account,entries:Entry[]) => a.opening+sum(entries.filter(e=>!e.openingBalanceIncluded).map(e=>
  (e.to===a.id?e.amount:0)-(e.from===a.id?(e.kind==='sale'?e.sold:e.amount):0)));
export function opInterestAt(account:Account,entries:Entry[],date:string){
  const base=openingOpInterest(account);
  const from=account.scoreDate;
  if(!from||from>=date||account.balanceDate&&account.balanceDate>from)return base;
  const movements=entries.filter(entry=>!entry.openingBalanceIncluded&&(entry.from===account.id||entry.to===account.id));
  let principal=balance(account,movements.filter(entry=>entry.date<=from));
  let cursor=from,interest=base;
  for(const entry of movements.filter(entry=>entry.date>from&&entry.date<=date).sort((a,b)=>a.date.localeCompare(b.date))){
    interest+=otbasyYield(principal,account.rate,cursor,entry.date);
    principal+=(entry.to===account.id?entry.amount:0)-(entry.from===account.id?entry.amount:0);
    cursor=entry.date;
  }
  return interest+otbasyYield(principal,account.rate,cursor,date);
}
export function goalShare(account:Account){
  if(account.goalIncluded===false)return 0;
  return account.goalShare??(account.kind==='cash'?0:account.kind==='market'&&account.goalIncluded!==true?0:100);
}
export const goalPurpose = (account:Account) => account.goalPurpose??(account.kind==='reserve'?'cushion':'down');
export function goalValue(account:Account,entries:Entry[]){
  const total=balance(account,entries);
  if(account.kind==='cash'&&account.goalAmount!==undefined&&account.goalIncluded!==false)
    return Math.min(Math.max(0,total),account.goalAmount);
  return Math.round(total*goalShare(account)/100);
}
export function goalHoldings(d:Data,goal:Goal){
  const value=(kind:Account['kind'])=>sum(d.accounts.filter(a=>a.kind===kind).map(a=>goalValue(a,d.transactions)));
  const otbasy=value('otbasy'), bcc=value('bcc'), market=value('market'), cashForGoal=value('cash');
  const liquidByPurpose=(purpose:NonNullable<Account['goalPurpose']>)=>sum(d.accounts.filter(a=>
    goalPurpose(a)===purpose&&a.kind!=='market'&&(a.kind!=='bcc'||availableForGoal(a,goal.date))).map(a=>goalValue(a,d.transactions)));
  const cushion=liquidByPurpose('cushion');
  return {otbasy,bcc,market,cushion,cashForGoal,total:otbasy+bcc+market+cashForGoal+value('reserve'),downPaymentFunds:liquidByPurpose('down')};
}
export const uses = (entry:Entry) => entry.reserveUses??(entry.reservation?[{id:entry.reservation,amount:entry.amount}]:[]);
export const usedReserve = (entries:Entry[],id:string) => sum(entries.flatMap(uses).filter(x=>x.id===id).map(x=>x.amount));
export const reserved = (d:Data,target?:string) => sum(d.plans.filter(p=>p.status==='accepted').flatMap(p=>p.items.filter(i=>!target||i.target===target)
  .map(i=>Math.max(0,i.amount-usedReserve(d.transactions,i.id)))));
export const planningMonths = (start:string,end:string) => Math.max(0,(Number(end.slice(0,4))-Number(start.slice(0,4)))*12+Number(end.slice(5,7))-Number(start.slice(5,7))+Number(start===first(start)));
export const cash = (d:Data) => sum(d.accounts.filter(a=>a.kind==='cash').map(a=>balance(a,d.transactions)));
export const availableEnvelope = (item:Item,date?:string) => !date||!item.budgetMonth||item.budgetMonth<=first(date);
export function livingReserve(d:Data,category?:string,date?:string){
  return sum(d.plans.filter(p=>p.status==='accepted').flatMap(p=>p.items.filter(i=>i.group==='living'&&
    (!category||i.target===category)&&availableEnvelope(i,date))
    .map(i=>Math.max(0,i.amount-usedReserve(d.transactions,i.id)))));
}
export function livingFundingError(d:Data){
  const linkedWallet=d.accounts.find(account=>account.kind==='cash'&&account.id===d.settings.livingAccount);
  return linkedWallet&&balance(linkedWallet,d.transactions)<livingReserve(d)?
    'На привязанном счёте должны остаться деньги, выделенные на жизнь.':'';
}
export function releaseLiving(d:Data,category:string,amount:number,date?:string){
  if(!Number.isSafeInteger(amount)||amount<=0||amount>livingReserve(d,category,date))return null;
  let left=amount;
  const plans=d.plans.map(p=>p.status!=='accepted'?p:{...p,items:p.items.map(i=>{
    if(!left||i.group!=='living'||i.target!==category||!availableEnvelope(i,date))return i;
    const release=Math.min(left,Math.max(0,i.amount-usedReserve(d.transactions,i.id)));
    left-=release;
    return {...i,amount:i.amount-release};
  })});
  return {...d,plans};
}
export const remainingEvent = (e:Event,entries:Entry[]) => ['received','settled_before_tracking','canceled'].includes(e.status)?0:Math.max(0,e.amount-sum(entries.filter(t=>t.event===e.id&&t.kind===e.kind&&!t.openingBalanceIncluded).map(t=>t.amount)));

type OpenDebt=Debt&{pendingPayment?:{amount:number;interest:number}};

export function schedule(debt:OpenDebt, limit=600) {
  let remaining=debt.balance;
  const payments: {date:string; amount:number; interest:number; remaining:number}[]=[];
  if(!debt.date || !debt.confirmed) return payments;
  if(debt.installments){
    for(const row of debt.installments.slice(0,limit)){
      const amount=Math.min(remaining,row.amount);
      if(amount<=0)break;
      remaining-=amount;
      payments.push({...row,amount,interest:0,remaining});
    }
    return payments;
  }
  for(let i=0;i<limit&&remaining>0;i++){
    const pending=i===0?debt.pendingPayment:undefined;
    const interest=pending?.interest??Math.round(remaining*debt.rate/1200);
    if(!pending&&debt.payment<=interest) break;
    const amount=Math.min(pending?.amount??debt.payment,remaining+interest);
    remaining+=interest-amount;
    payments.push({date:month(debt.date,i),amount,interest,remaining});
  }
  return payments;
}
export function effectiveDebt(debt:Debt,d:Data):OpenDebt{
  const accounted=new Set(debt.accountedPayments??[]);
  const linked=d.transactions.filter(t=>!accounted.has(t.id)&&!t.openingBalanceIncluded&&t.kind==='expense'&&(t.category===debt.id||t.event.startsWith(debt.id+'@')||d.events.some(e=>e.id===t.event&&e.rule===debt.id)));
  if(debt.installments){
    const payments=debt.installments.map(row=>{
      const id=debt.id+'@'+row.date;
      const event=d.events.find(e=>e.id===id);
      const paid=sum(linked.filter(t=>t.event===id).map(t=>t.amount));
      return {...row,amount:event?.status==='received'||event?.status==='settled_before_tracking'?0:Math.max(0,row.amount-paid)};
    }).filter(row=>row.amount>0);
    const early=linked.filter(t=>!t.event);
    const reducePayment=early.some(t=>t.reducePayment);
    const total=sum(payments.map(p=>p.amount));
    const remaining=Math.max(0,total-sum(early.map(t=>t.amount)));
    let available=remaining;
    const revised=payments.flatMap((row,index)=>{
      const proportional=total>0&&reducePayment;
      const amount=Math.min(available,proportional&&index<payments.length-1?Math.round(row.amount*remaining/total):proportional?available:row.amount);
      available-=amount;
      return amount>0?[{...row,amount}]:[];
    });
    return {...debt,installments:revised,balance:remaining,date:revised[0]?.date??'',payment:revised[0]?.amount??0};
  }
  const groups=Map.groupBy(linked.filter(t=>t.event&&(t.event.startsWith(debt.id+'@')||d.events.some(e=>e.id===t.event&&e.rule===debt.id))),t=>t.event);
  let principal=debt.balance, date=debt.date;
  let pendingPayment:OpenDebt['pendingPayment'];
  for(const [id,tx] of [...groups].sort((a,b)=>(d.events.find(e=>e.id===a[0])?.date??a[0]).localeCompare(d.events.find(e=>e.id===b[0])?.date??b[0]))){
    const event=d.events.find(e=>e.id===id);
    const paid=sum(tx.map(t=>t.amount));
    const interest=Math.round(principal*debt.rate/1200);
    const dueAmount=event?.amount??Math.min(debt.payment,principal+interest);
    const dueDate=id.startsWith(debt.id+'@')?id.slice(debt.id.length+1):event?.date;
    principal=Math.max(0,principal-Math.max(0,paid-interest));
    if(debt.date&&dueDate&&date<=dueDate&&(event?.status==='received'||paid>=dueAmount||tx.some(t=>t.finalPayment))){
      const periods=(Number(dueDate.slice(0,4))-Number(debt.date.slice(0,4)))*12+Number(dueDate.slice(5,7))-Number(debt.date.slice(5,7))+1;
      date=month(debt.date,Math.max(1,periods));
      pendingPayment=undefined;
    }else if(dueDate===date&&paid>0){
      pendingPayment={amount:Math.max(0,dueAmount-paid),interest:Math.max(0,interest-paid)};
    }
  }
  const scheduledIds=new Set([...groups.values()].flat().map(t=>t.id));
  const early=linked.filter(t=>!scheduledIds.has(t.id));
  const reduced=Math.max(0,principal-sum(early.map(t=>t.amount)));
  const payment=early.some(t=>t.reducePayment)&&principal>0?Math.floor(debt.payment*reduced/principal):debt.payment;
  return {...debt,date,balance:reduced,payment,pendingPayment};
}
export function categorySpent(d:Data,id:string,date:string){
  return sum(d.transactions.filter(t=>t.kind==='expense'&&t.category===id&&!t.event&&entryMonth(t)===first(date)).map(t=>t.amount));
}
export function debtComparison(debt:Debt,depositRate:number,date?:string){
  const table=schedule(debt);
  const saved=sum(table.map(p=>p.interest));
  const horizon=table.at(-1)?.date;
  const keepDeposit=horizon?depositYield(debt.balance,depositRate,Math.max(0,date?days(date,horizon):days(debt.date,horizon)+30),true):0;
  const investFreedPayments=horizon?sum(table.map(p=>depositYield(p.amount,depositRate,days(p.date,horizon),true))):0;
  const lost=keepDeposit-investFreedPayments;
  return {saved,lost,net:saved-lost,months:table.length};
}
export function calendar(d:Data,start:string,end:string) {
  const overrides=new Map(d.events.map(e=>[e.id,e]));
  const generated:Event[]=[];
  const append=(e:Event)=>{
    if(!overrides.has(e.id)&&e.date>=start&&e.date<=end) generated.push(e);
  };
  // Legacy standalone duties are already included in the salary for this workspace model.
  const duties=(name:string)=>/^\s*(?:оплата\s+)?дежурств/i.test(name);
  const dutyRules=new Set(d.rules.filter(r=>r.kind==='income'&&duties(r.name)).map(r=>r.id));
  for(const [id,event] of overrides){
    if(event.kind==='income'&&(dutyRules.has(event.rule)||duties(event.name))&&remainingEvent(event,d.transactions)>0){
      overrides.set(id,{...event,status:'canceled'});
    }
  }
  for(const r of d.rules.filter(r=>r.active&&!dutyRules.has(r.id)&&(r.date||r.repeat==='custom'))){
    const recurring={monthly:1,bimonthly:2,quarterly:3,semiannual:6,yearly:12,once:1};
    const dates=r.repeat==='custom'?[...new Set(r.dates??[])].sort():[];
    if(r.repeat!=='custom')for(let i=0;i<1600;i++){
      if(r.repeat==='once'&&i>0)break;
      const date=r.repeat==='weekly'||r.repeat==='fortnightly'?addDays(r.date,i*(r.repeat==='weekly'?7:14)):month(r.date,i*recurring[r.repeat]);
      if(date>end)break;
      dates.push(date);
    }
    for(const date of dates)append({id:r.id+'@'+date,name:r.name,kind:r.kind,date,amount:ruleAmount(r),status:'planned',rule:r.id,
      comment:r.payment?.comment??'',deadline:r.payment?.grace?addDays(date,r.payment.grace):undefined,payment:r.payment});
  }
  for(const loan of d.debts){
    const payments=schedule(effectiveDebt(loan,d));
    const dates=new Set(payments.map(p=>loan.id+'@'+p.date));
    for(const event of overrides.values()){
      if(loan.confirmed&&event.rule===loan.id&&!dates.has(event.id)&&remainingEvent(event,d.transactions)>0){
        overrides.set(event.id,{...event,status:'canceled'});
      }
    }
    for(const p of payments){
    const id=loan.id+'@'+p.date;
    const alreadyPaid=sum(d.transactions.filter(t=>t.kind==='expense'&&t.event===id&&!t.openingBalanceIncluded).map(t=>t.amount));
    const override=overrides.get(id);
    if(loan.installments&&override&&override.status!=='received'){
      overrides.set(id,{...override,amount:p.amount+alreadyPaid});
    }
    append({id,name:loan.name,kind:'expense',date:p.date,amount:p.amount+alreadyPaid,status:'planned',rule:loan.id,comment:''});
  }
  }
  for(const p of d.purchases.filter(p=>p.status==='planned')) append({id:'purchase@'+p.id,name:p.name,kind:'expense',date:p.date,amount:p.amount,status:'planned',rule:p.id,comment:p.comment});
  for(const a of d.accounts.filter(a=>a.kind==='bcc'&&a.maturity)){
    for(let i=0;i<(a.rollover&&a.termMonths?120:1);i++){
      const date=month(a.maturity,i*(a.termMonths??0));
      if(date>end)break;
      append({id:'maturity@'+a.id+'@'+date,name:'Окончание вклада · '+a.name,kind:'notice',date,amount:0,status:'planned',rule:a.id,comment:''});
    }
  }
  for(const p of d.plans.filter(p=>p.status==='accepted')) for(const i of p.items.filter(i=>['reserve','bcc','otbasy'].includes(i.group))){
    const pending=i.amount-usedReserve(d.transactions,i.id);
    if(pending>0)append({id:'saving@'+i.id,name:i.name,kind:'saving',date:p.date,amount:pending,status:'planned',rule:i.target,comment:i.reason});
  }
  for(const b of governmentAwards(d).filter(b=>b.date)) append({id:'bonus@'+b.id,name:'Госпремия · '+(d.accounts.find(a=>a.id===b.account)?.name??''),kind:'notice',date:b.date,amount:0,status:'planned',rule:b.id,comment:''});
  return [...[...overrides.values()].filter(e=>e.date>=start&&e.date<=end),...generated].sort((a,b)=>a.date.localeCompare(b.date));
}

export const dueDate = (e:Event) => e.deadline||e.date;
export const guaranteed = (d:Data,e:Event) => !d.settings.conservative||d.rules.some(r=>r.id===e.rule&&!r.uncertain&&['monthly','weekly','fortnightly'].includes(r.repeat)&&!/дежурств|преми|13-я/i.test(r.name));
export function payDate(d:Data,e:Event,date:string){
  const deadline=dueDate(e);
  if(e.payment?.automatic)return e.date;
  if(e.payment?.early===false||deadline<=date)return deadline;
  let day=addDays(deadline,-(d.settings.safetyDays??2));
  while([0,6].includes(new Date(stamp(day)).getUTCDay()))day=addDays(day,-1);
  return day<date?date:day;
}
export function nextIncome(d:Data,events:Event[],date:string){
  return events.find(e=>e.kind==='income'&&e.date>date&&remainingEvent(e,d.transactions)>0&&guaranteed(d,e));
}
export function paymentNeed(d:Data,e:Event){return Math.max(0,remainingEvent(e,d.transactions)-reserved(d,e.id));}
export function forecastsForBills(d:Data,date:string){
  const events=calendar(d,month(date,-12),addDays(date,95));
  const income=nextIncome(d,events,date);
  const delayed=events.some(e=>e.kind==='income'&&e.date<date&&e.date>=addDays(date,-7)&&remainingEvent(e,d.transactions)>0&&guaranteed(d,e));
  const end=income?.date??addDays(date,30);
  const bills=events.filter(e=>e.kind==='expense'&&!e.id.startsWith('purchase@')&&remainingEvent(e,d.transactions)>0);
  return {events,income,delayed,end,bills};
}
export function livingNeed(d:Data,c:Category,start:string,end:string,minimum=true){
  let total=0;
  for(let date=start;date<end;){
    const endMonth=month(first(date),1);
    const until=endMonth<end?endMonth:end;
    const level=minimum?c.minimum:categoryBudget(d,c,date);
    total+=Math.min(Math.max(0,level-categorySpent(d,c.id,date)),Math.round(level*days(date,until)/days(first(date),endMonth)));
    date=until;
  }
  return total;
}
export function billNeeds(d:Data,date:string){
  const {events,income,delayed,end,bills}=forecastsForBills(d,date);
  const essential=bills.filter(e=>payDate(d,e,date)<=end);
  const future=bills.filter(e=>!essential.includes(e)&&payDate(d,e,date)<=addDays(end,35));
  const incomeAfter=events.filter(e=>e.kind==='income'&&guaranteed(d,e)&&e.date>=end);
  const needs=essential.sort((a,b)=>dueDate(a).localeCompare(dueDate(b))||(a.payment?.priority??5)-(b.payment?.priority??5))
    .map(event=>({event,amount:paymentNeed(d,event),reason:'Обеспечить к '+dueDate(event)}));
  let earlier=0;
  for(const event of future.sort((a,b)=>payDate(d,a,date).localeCompare(payDate(d,b,date)))){
    const payment=payDate(d,event,date);
    const inflows=sum(incomeAfter.filter(e=>e.date<payment).map(e=>remainingEvent(e,d.transactions)));
    const life=sum(d.categories.map(c=>livingNeed(d,c,end,payment)));
    const amount=paymentNeed(d,event);
    const shortage=Math.min(amount,Math.max(0,amount-Math.max(0,inflows-life-earlier)));
    earlier+=amount;
    if(shortage>0)needs.push({event,amount:shortage,reason:'Часть нужна заранее: будущих поступлений может не хватить'});
  }
  const purchases=events.filter(e=>e.kind==='expense'&&e.id.startsWith('purchase@')&&remainingEvent(e,d.transactions)>0&&e.date>=month(date,-3)&&
    (e.date<=end||d.purchases.some(p=>'purchase@'+p.id===e.id&&p.staged)))
    .map(event=>({event,amount:Math.max(0,Math.round(remainingEvent(event,d.transactions)*(event.date<=end?1:Math.min(1,days(date,end)/Math.max(1,days(date,event.date)))))-reserved(d,event.id))}));
  return {needs,purchases,end,income,delayed};
}
export function undatedObligations(d:Data){
  return sum(d.rules.filter(r=>r.active&&r.kind==='expense'&&!r.date&&(r.repeat!=='custom'||!r.dates?.length)).map(ruleAmount))
    +sum(d.debts.filter(debt=>!debt.date||!debt.confirmed).map(debt=>Math.min(debt.payment,effectiveDebt(debt,d).balance)));
}
export function dailyBudget(d:Data,date:string){
  const {needs,purchases,end,income,delayed}=billNeeds(d,date);
  const undated=undatedObligations(d);
  const obligations=sum(needs.map(x=>x.amount))+undated;
  const planned=sum(purchases.map(x=>x.amount));
  const free=Math.max(0,cash(d)-reserved(d));
  const categories=d.categories.map(c=>({id:c.id,minimum:Math.max(0,livingNeed(d,c,date,end)-livingReserve(d,c.id,date)),
    available:Math.max(0,livingNeed(d,c,date,end,false)-livingReserve(d,c.id,date))}));
  const forLife=Math.min(Math.max(0,free-obligations-planned),sum(categories.map(c=>c.available)));
  return {income,end,undated,horizon:Math.max(1,days(date,end)),delayed,free,obligations,planned,forLife,
    daily:Math.floor(forLife/Math.max(1,days(date,end))),shortage:Math.max(0,obligations-free),
    save:Math.max(0,free-obligations-planned-sum(categories.map(c=>c.minimum)))};
}

export function depositTransfers(d:Data,accountId:string,period:string){
  return Math.max(0,sum(d.transactions.filter(t=>t.kind==='transfer'&&entryMonth(t)===period)
    .map(t=>(t.to===accountId?t.amount:0)-(t.from===accountId?t.amount:0))));
}

export function savingPlanProgress(d:Data,period:string,draft:Item[]=[]){
  const targets=d.settings.monthlySavingPlan?.[period];
  if(!targets)return [];
  return d.accounts.flatMap(account=>{
    const target=targets[account.id];
    if(target===undefined||!['otbasy','bcc','reserve'].includes(account.kind))return [];
    const transferred=depositTransfers(d,account.id,period);
    const held=sum(d.plans.filter(p=>p.status==='accepted').flatMap(p=>p.items.filter(item=>item.group===account.kind&&item.target===account.id)
      .map(item=>Math.max(0,item.amount-usedReserve(d.transactions,item.id)))));
    const proposed=sum(draft.filter(item=>item.group===account.kind&&item.target===account.id).map(item=>item.amount));
    return [{id:account.id,group:account.kind,name:account.name,target,transferred,held,proposed,left:Math.max(0,target-transferred-held-proposed)}];
  });
}

export function allocation(d:Data,date:string,choice?:Scenario,period=first(date)):Item[]{
  let left=Math.max(0,cash(d)-reserved(d));
  const {needs,purchases,end:next}=billNeeds(d,date);
  const goal=primaryGoal(d.goals);
  const premiumOnly=!!goal&&!!largeOtbasyFrom(goal)&&date<largeOtbasyFrom(goal);
  const items:Item[]=[];
  function add(group:string,target:string,name:string,wanted:number,reason:string){
    const amount=Math.min(left,Math.max(0,Math.round(wanted)-(group==='living'?livingReserve(d,target,date):reserved(d,target))));
    if(amount>0){items.push({id:group+':'+target,group,target,name,amount,reason});left-=amount;}
  }
  let undatedHeld=0;
  const protectedGroups=['bills','living','purchases'];
  const personalPlan=d.settings.monthlySavingPlan?.[period];
  const groups=personalPlan?protectedGroups:[...new Set([...protectedGroups,...d.settings.priority,...empty().settings.priority])].filter(g=>g!=='free');
  for(const group of groups){
    if(group==='bills'){
      for(const {event,amount,reason} of needs)add(group,event.id,event.name,amount+reserved(d,event.id),reason);
      undatedHeld=Math.min(left,undatedObligations(d));
      left-=undatedHeld;
    }
    if(group==='purchases')for(const {event,amount} of purchases)add(group,event.id,event.name,amount+reserved(d,event.id),'Резерв к дате покупки');
    if(group==='living')for(const c of [...d.categories].sort((a,b)=>a.rank-b.rank)){
      add(group,c.id,c.name,livingNeed(d,c,date,next),'Комфортный минимум до следующего поступления');
    }
    if(group==='reserve'&&goal){
      const a=d.accounts.find(a=>a.kind==='reserve');
      if(a) add(group,a.id,a.name,Math.max(0,goal.reserve-balance(a,d.transactions))*Math.min(1,days(date,next)/Math.max(1,days(date,goal.date))),'Пополнение подушки в темпе цели');
    }
    if(group==='otbasy'&&goal&&!premiumOnly){
      const accounts=d.accounts.filter(a=>a.kind==='otbasy'&&goalShare(a)>0&&goalPurpose(a)==='down');
      const horizon=otbasyDays(date,goal.date);
      const contract=primaryOtbasy(accounts)?.contract??0;
      const base=sum(accounts.map(a=>openingOpInterest(a)+otbasyYield(balance(a,d.transactions),a.rate,date,goal.date)));
      let needed=Math.max(0,contract*(goal.score+goal.buffer)/1000-base);
      const awards=governmentAwards(d);
      for(const a of [...accounts].sort((a,b)=>b.rate-a.rate)){
        const mrp=d.settings.mrp[date.slice(0,4)]??0;
        const record=awards.find(b=>b.account===a.id&&String(b.year)===date.slice(0,4));
        const bonusRoom=record&&goal.date.slice(0,4)>date.slice(0,4)&&(!record?.date||record.date<=goal.date)?Math.max(0,mrp*200-Math.max(0,(record?.eligible??a.eligible)-(record?.credited??a.awarded))):0;
        const opNeed=horizon&&a.rate?needed*36000/(a.rate*horizon):0;
        const share=choice?left*choice.otbasyShare/100:0;
        const before=left;
        add(group,a.id,a.name,Math.max(opNeed,bonusRoom,share),opNeed>0?'Пополнение для прогнозного ОП':bonusRoom>0?'Доступный годовой лимит госпремии':'Доля выбранного сценария');
        needed=Math.max(0,needed-otbasyYield(before-left,a.rate,date,goal.date));
      }
    }
    if(group==='bcc'&&!premiumOnly){
      const a=d.accounts.filter(a=>a.kind==='bcc'&&(!goal||availableForGoal(a,goal.date))).sort((a,b)=>b.rate-a.rate)[0];
      if(a) add(group,a.id,a.name,left+reserved(d,a.id),'Остаток на вклад, доступный к сроку цели');
    }
    if(group==='debt') for(const loan of d.debts.filter(x=>x.kind==='installment'&&x.confirmed)){
      const current=effectiveDebt(loan,d);
      const comparison=debtComparison(current,Math.max(0,...d.accounts.filter(a=>a.kind==='bcc').map(a=>a.rate)));
      if(comparison.net>0&&left>=current.balance) add(group,loan.id,loan.name,current.balance,'Экономия процентов выше упущенного дохода');
    }
  }
  if(personalPlan){
    let available=Math.min(left,dailyBudget(d,date).save);
    for(const row of savingPlanProgress(d,period)){
      const amount=Math.min(available,row.left);
      if(!amount)continue;
      items.push({id:row.group+':'+row.id,group:row.group,target:row.id,name:row.name,amount,reason:'По твоему плану на месяц'});
      available-=amount;
      left-=amount;
    }
  }
  left+=undatedHeld;
  if(left)items.push({id:'free',group:'free',target:'',name:'Ликвидный остаток',amount:left,
    reason:undatedObligations(d)?'Включает запас на обязательства без даты':'Свободные средства без срока размещения'});
  return items;
}

export function governmentAwards(d:Data){
  const rows=new Map<string,Bonus>();
  const accountById=new Map(d.accounts.filter(a=>a.kind==='otbasy').map(a=>[a.id,a]));
  for(const award of d.bonuses){
    const account=accountById.get(award.account);
    if(!account)continue;
    const owner=account.owner.trim().toLocaleLowerCase('ru').replace(/\s+/g,' ');
    const key=award.year+':'+(owner?'owner:'+owner:'account:'+account.id);
    const recorded=(row:Bonus)=>row.actual>0||d.transactions.some(t=>t.event==='credited@'+row.id&&t.kind==='income');
    const previous=rows.get(key);
    if(!previous||(!recorded(previous)&&recorded(award)))rows.set(key,award);
  }
  return [...rows.values()];
}

export function nextBccMaturity(account:Account,date:string){
  let maturity=account.maturity;
  if(maturity&&account.rollover&&account.termMonths&&maturity<date){
    const elapsed=(Number(date.slice(0,4))-Number(maturity.slice(0,4)))*12+Number(date.slice(5,7))-Number(maturity.slice(5,7));
    const offset=Math.max(0,Math.floor(elapsed/account.termMonths));
    const candidate=month(maturity,offset*account.termMonths);
    maturity=candidate<date?month(maturity,(offset+1)*account.termMonths):candidate;
  }
  return maturity;
}

export type SavingsPolicy={protectCommercialDeposits?:boolean; commercialScenarioCeiling?:number; opContract?:number; ladderShare?:number; ladderEnd?:string; premiumMonth?:number; excludedContractChange?:boolean; singleTermOnly?:boolean; billsFactor?:number; noFamilyMerge?:boolean;soloOtbasy?:boolean;noBccFunding?:boolean;conditionalBonus?:boolean; excludeSales?:boolean; monthlyExtra?:number; fixedOtbasy?:number; allOtbasy?:boolean; termDecision?:{account:string;transferShare:number;renewalRate?:number;months:number;topup?:number}; endDate?:string};

type MortgageBudget={period:string;stable:number;obligations:number;life:number;spare:number};
type ProjectionInputs={events?:Event[]; debtSchedules?:{current:OpenDebt;table:ReturnType<typeof schedule>}[];
  budget:Map<string,MortgageBudget>};

export function forecast(d:Data,goal:Goal,start:string,s?:Scenario,policy?:SavingsPolicy,prepared?:ProjectionInputs){
  const cutoff=largeOtbasyFrom(goal);
  if(cutoff&&!policy)policy={conditionalBonus:true};
  const protectCommercial=!!cutoff||!!policy?.protectCommercialDeposits;
  const accounts=d.accounts.filter(a=>a.kind==='otbasy'&&goalShare(a)>0&&goalPurpose(a)==='down');
  const main=primaryOtbasy(accounts.filter(a=>!goal.familyPackage||a.id!==goal.familyAccount));
  const familyAccount=goal.familyPackage&&!policy?.soloOtbasy?accounts.find(a=>a.id===goal.familyAccount&&a.id!==main?.id):undefined;
  const initialContract=main?.contract??0;
  const modeledContract=policy?.opContract??(goal.mortgageYears&&!policy?.excludedContractChange?goal.price:undefined);
  const futureContract=goal.mortgageYears&&modeledContract===goal.price
    ? Math.round(goal.price*(s?.price??100)/100):modeledContract;
  const contractAt=(date:string)=>futureContract!==undefined&&(!goal.contractChangeDate||date>=goal.contractChangeDate)?futureContract:initialContract;
  const opAccounts=policy?.soloOtbasy||policy?.noFamilyMerge?accounts.filter(a=>a.id===main?.id):accounts;
  let otbasy=sum(accounts.map(a=>goalValue(a,d.transactions)));
  // The bank's actual score is tied to the contract, independent of the amount earmarked in MyCapital.
  let interest=sum(opAccounts.map(a=>opInterestAt(a,d.transactions,start)));
  let personalInterest=main?opInterestAt(main,d.transactions,start):0;
  const cushionAccounts=d.accounts.filter(a=>goalPurpose(a)==='cushion'&&(policy?['cash','reserve'].includes(a.kind)||a.kind==='bcc'&&a.liquidity==='liquid':a.kind==='cash'||availableForGoal(a,goal.date)));
  let reserves=sum(cushionAccounts.map(a=>goalValue(a,d.transactions)));
  const bccAccounts=d.accounts.filter(a=>a.kind==='bcc'&&goalShare(a)>0&&goalPurpose(a)==='down')
    .map(a=>policy?{...a,maturity:nextBccMaturity(a,start),liquidity:a.liquidity??'term' as const}:a);
  const decision=policy?.termDecision;
  const decisionAccount=decision&&bccAccounts.find(account=>account.id===decision.account&&account.maturity>=start);
  const availableDeposit=(account:Account,at:string)=>{
    if(account.id===decisionAccount?.id&&decision?.renewalRate!==undefined&&at>=account.maturity)
      return availableForGoal({...account,maturity:month(account.maturity,decision.months)},at);
    return availableForGoal(account,at);
  };
  let bcc=sum(bccAccounts.map(a=>goalValue(a,d.transactions)));
  const otRate=(main?.rate??0)*(s?.rates??100)/100;
  const earmarkedCash=sum(cushionAccounts.filter(a=>a.kind==='cash').map(a=>goalValue(a,d.transactions)));
  const otherDownPayment=sum(d.accounts.filter(a=>a.kind==='reserve'&&goalPurpose(a)==='down').map(a=>goalValue(a,d.transactions)));
  let liquid=cash(d)-earmarkedCash+otherDownPayment;
  const goalExcluded=sum(d.accounts.filter(a=>a.kind!=='cash'&&a.kind!=='market').map(a=>balance(a,d.transactions)))
    -otbasy-bcc-(reserves-earmarkedCash)-otherDownPayment;
  const marketBalances=new Map(d.accounts.filter(a=>a.kind==='market').map(a=>[a.id,balance(a,d.transactions)]));
  const marketFactor=(s?.market??100)/100;
  const sales=(policy?.excludeSales?[]:d.settings.plannedSales??[]).filter(sale=>sale.date>=start&&!d.transactions.some(t=>t.kind==='sale'&&t.plannedSale===sale.id))
    .sort((a,b)=>a.date.localeCompare(b.date));

  const defaultEnd=goal.mortgageYears?month(first(goal.latest),61):month(start,36);
  const end=policy?.endDate??(goal.latest>=defaultEnd?month(first(goal.latest),13):defaultEnd);
  const calendarEnd=goal.mortgageYears?month(first(end),13):end;
  const allEvents=prepared?.events??calendar(d,month(start,-12),calendarEnd);
  if(prepared)prepared.events=allEvents;
  const events=allEvents.filter(e=>e.date<=end).filter(e=>!e.id.startsWith('credited@')&&(e.date>=start||e.kind==='expense'));
  const due=events.map(e=>({...e,date:e.kind==='expense'&&e.date<start?start:e.kind==='income'&&d.rules.some(r=>r.id===e.rule&&r.repeat==='quarterly')?addDays(e.date,s?.bonusDelay??0):e.date}));
  const dueByMonth=Map.groupBy(due,event=>first(event.date));
  const checkpoints=[goal.date,goal.latest,...(cutoff?[addDays(cutoff,-1)]:[]),...[goal.contractChangeDate,goal.familyMergeDate].filter((v):v is string=>!!v)].filter(date=>date>=start&&date<end).map(date=>addDays(date,1)).sort();
  const otBalances=new Map(accounts.map(a=>[a.id,goalValue(a,d.transactions)]));
  const unpaidBcc=new Map(bccAccounts.filter(a=>a.liquidity==='term'&&a.maturity>=start&&a.opened&&a.maturity>a.opened)
    .map(a=>[a.id,Math.max(0,accruedBccInterest(a,d.transactions,start)-(a.paidInterest??0))]));
  const fixedPrincipal=new Map(bccAccounts.map(a=>[a.id,goalValue(a,d.transactions)]));
  const ladderProducts=bccAccounts.filter(a=>a.liquidity==='term'&&a.nominal).sort((a,b)=>(b.nominal??0)-(a.nominal??0));
  const minimumGain=goal.depositMinimumGain??100_000;
  const termLots:{date:string;account:string;maturity:string;amount:number;rate:number}[]=[];
  function termYield(principal:number,from:string,to:string,rate:number){
    if(!protectCommercial)return depositYield(principal,rate,days(from,to));
    // Scenario for new placements: credited monthly interest is reinvested.
    let total=principal;
    for(let index=1,at=from;at<to;index++){
      const next=month(from,index);
      const boundary=next<to?next:to;
      total+=depositYield(total,rate,days(at,boundary));
      at=boundary;
    }
    return total-principal;
  }
  const commercialOutsideGoal=sum(d.accounts.filter(account=>account.kind==='bcc').map(account=>
    Math.max(0,balance(account,d.transactions)-(bccAccounts.some(candidate=>candidate.id===account.id)?goalValue(account,d.transactions):0))));

  const termActions:{date:string;account:string;amount:number;action:string;maturity?:string}[]=[];
  const bccBalances=new Map(bccAccounts.map(a=>[a.id,goalValue(a,d.transactions)]));
  const otChoice=main;
  const bccChoice=[...bccAccounts].filter(a=>availableForGoal(a,goal.date)).sort((a,b)=>b.rate-a.rate)[0];
  const rateFactor=(s?.rates??100)/100;
  const mrp=goal.mortgageYears?forecastMrp(d.settings):d.settings.mrp;
  const familyYear=goal.familyMonth?.slice(0,4);
  const grantCap=familyYear?(mrp[familyYear]??0)*200:0;
  const awards=governmentAwards(d);
  const familyAwards=new Set<string>();
  const modeledAwardYears=goal.mortgageYears
    ? Object.keys(mrp).filter(year=>year>=String(Number(start.slice(0,4))-1)&&year<=end.slice(0,4))
    : familyYear?[familyYear]:[];
  if(familyAccount)for(const year of modeledAwardYears){
    if(!(mrp[year]>0))continue;
    const owners=new Set<string>();
    for(const account of [main,familyAccount]){
      const owner=account?.owner.trim().toLocaleLowerCase('ru').replace(/\s+/g,' ');
      if(!account||!owner||owners.has(owner))continue;
      owners.add(owner);
      const award=awards.find(row=>row.year===Number(year)&&
        accounts.find(a=>a.id===row.account)?.owner.trim().toLocaleLowerCase('ru').replace(/\s+/g,' ')===owner);
      if(award){
        if(goal.mortgageYears&&!award.date)awards[awards.indexOf(award)]={...award,date:`${Number(year)+1}-03-01`};
        familyAwards.add(award.id);continue;
      }
      const id=`family-plan@${account.id}@${year}`;
      awards.push({id,account:account.id,year:Number(year),date:`${Number(year)+1}-03-01`,
        eligible:year===familyYear?account.eligible:0,credited:year===familyYear?account.awarded:0,actual:0});
      familyAwards.add(id);
    }
  }
  const annualCarry=new Map<string,number>();
  const annualEligible=(award:Bonus)=>{
    const year=String(award.year);
    const entries=d.transactions.filter(t=>t.date.startsWith(year)&&!t.openingBalanceIncluded&&t.kind==='transfer');
    const net=Math.max(0,sum(entries.map(t=>t.to===award.account?t.amount:t.from===award.account?-t.amount:0)));
    const planned=sum(deposits.filter(row=>row.account===award.account&&row.date.startsWith(year)).map(row=>row.amount));
    const accountCarry=annualCarry.get(award.account)??0;
    return Math.max(0,Math.max(award.eligible-award.credited,accountCarry,net+accountCarry)+planned);
  };
  const targetScore=loanScore(goal);
  const requestedOp=targetScore+goal.buffer;
  const otAccrued=new Map<string,number>();
  let cumulativeInterest=0, cumulativeBonus=0, reached='',bankReady='',purchaseReady='',renovationReady='';
  const rows=[];
  const deposits:{date:string;account:string;amount:number;reason?:string;fromBcc?:number}[]=[];
  const projectedPlanTransfers=new Map<string,number>();
  const pendingPlanAmount=(item:Item)=>Math.max(0,item.amount-usedReserve(d.transactions,item.id)-(projectedPlanTransfers.get(item.id)??0));
  function applyProjectedPlan(items:Item[],amount:number){
    if(!policy)return;
    for(const item of items){
      const applied=Math.min(amount,pendingPlanAmount(item));
      if(applied)projectedPlanTransfers.set(item.id,(projectedPlanTransfers.get(item.id)??0)+applied);
      amount-=applied;
      if(!amount)break;
    }
  }
  const startingCapital=sum(d.accounts.map(a=>balance(a,d.transactions)));
  const debtSchedules=prepared?.debtSchedules??d.debts.map(loan=>{const current=effectiveDebt(loan,d);return {current,table:schedule(current)};});
  if(prepared)prepared.debtSchedules=debtSchedules;
  const scaledIncome=(events:Event[])=>Math.round(sum(events.filter(e=>e.kind==='income').map(e=>remainingEvent(e,d.transactions)))*(s?.income??100)/100);
  const incomeRules=new Set(d.rules.filter(rule=>rule.kind==='income'&&rule.active&&!rule.uncertain&&
    ['monthly','weekly','fortnightly'].includes(rule.repeat)&&!/преми|13-я|^\s*(?:оплата\s+)?дежурств/i.test(rule.name)).map(rule=>rule.id));
  const housingCalendar=goal.mortgageYears?Map.groupBy(allEvents,event=>first(event.date)):null;
  const recurrenceFactors:Partial<Record<Rule['repeat'],number>>={weekly:52/12,fortnightly:26/12,bimonthly:1/2,quarterly:1/3,semiannual:1/6,yearly:1/12};
  const baselineUndated=sum(d.rules.filter(rule=>rule.active&&rule.kind==='expense'&&!rule.date&&
    rule.repeat!=='once'&&(rule.repeat!=='custom'||!rule.dates?.length)).map(rule=>
    Math.ceil(ruleAmount(rule)*(recurrenceFactors[rule.repeat]??1))));
  const budgetByPeriod=prepared?.budget??new Map<string,MortgageBudget>();
  function mortgageBudget(after:string){
    const years=Array.from({length:12},(_,index)=>{
      const at=month(first(after),index+1);
      const saved=budgetByPeriod.get(at);
      if(saved)return saved;
      const entries=housingCalendar?.get(at)??[];
      const stable=scaledIncome(entries.filter(event=>incomeRules.has(event.rule)))+(policy?.monthlyExtra??0);
      const scheduled=sum(entries.filter(event=>event.kind==='expense').map(event=>remainingEvent(event,d.transactions)));
      const undated=sum(debtSchedules.filter(({current})=>!current.date||!current.confirmed).map(({current,table})=>{
        if(current.date&&table.some(payment=>first(payment.date)===at))return 0;
        const elapsed=Math.max(0,planningMonths(first(start),at)-1);
        return Math.min(current.payment,Math.max(0,current.balance-elapsed*current.payment));
      }));
      const obligations=Math.round((scheduled+baselineUndated+undated)*(policy?.billsFactor??1));
      const life=Math.round(sum(d.categories.map(category=>categoryBudget(d,category,at)))*(s?.expenses??100)/100);
      const result={period:at,stable,obligations,life,spare:stable-obligations-life};
      budgetByPeriod.set(at,result);
      return result;
    });
    return years.reduce((worst,row)=>row.spare<worst.spare?row:worst);
  }
  for(let date=start;date<end;){
    const naturalEnd=month(first(date),1);
    const until=checkpoints.find(point=>point>date&&point<naturalEnd)??(naturalEnd>end?end:naturalEnd);
    const span=days(date,until);
    const boundary=addDays(until,-1);
    const premiumOnly=!!cutoff&&boundary<cutoff;
    const contract=contractAt(boundary);
    const goalContract=futureContract??contract;
    const down=purchaseDownPayment(goal,contract,(s?.price??100)/100);
    const monthFraction=span/days(first(date),naturalEnd);
    const closed=!!d.settings.closings?.[first(date)];
    const period=first(date);
    const candidates=(dueByMonth.get(period)??[]).filter(e=>e.date>=date&&e.date<until);
    const extra=policy?.monthlyExtra&&date===period?policy.monthlyExtra:0;
    const income=scaledIncome(candidates)+extra;
    const billsFactor=policy?.billsFactor??1;
    const datedBills=Math.round(sum(candidates.filter(e=>e.kind==='expense').map(e=>remainingEvent(e,d.transactions)))*billsFactor);
    const kaspi=sum(candidates.filter(e=>e.kind==='expense'&&d.debts.some(debt=>debt.id===e.rule&&debt.kaspiMode))
      .map(e=>remainingEvent(e,d.transactions)));
    const undatedBills=
      sum(d.rules.filter(r=>r.active&&r.kind==='expense'&&!r.date&&(r.repeat!=='custom'||!r.dates?.length)&&(r.repeat!=='once'||first(date)===first(start))).map(r=>Math.round(ruleAmount(r)*(r.repeat==='weekly'?52/12:r.repeat==='fortnightly'?26/12:r.repeat==='yearly'?1/12:r.repeat==='semiannual'?1/6:r.repeat==='bimonthly'?1/2:r.repeat==='quarterly'?1/3:1))))+
      sum(d.debts.filter(l=>!l.date||!l.confirmed).map(l=>{const debt=effectiveDebt(l,d);return Math.min(debt.payment,Math.max(0,debt.balance-debt.payment*Math.max(0,(Number(date.slice(0,4))-Number(start.slice(0,4)))*12+Number(date.slice(5,7))-Number(start.slice(5,7)))));}));

    const living=sum(d.categories.map(c=>{
      const actual=categorySpent(d,c.id,date);
      return Math.max(0,Math.round(categoryBudget(d,c,date)*(s?.expenses??100)/100)-actual);
    }));
    const livingExpenses=closed?0:Math.round(living*monthFraction);
    const expenses=datedBills+(closed?0:Math.round(undatedBills*billsFactor*monthFraction))+livingExpenses;
    let opEarned=0;
    let otInterest=sum(accounts.map(a=>{
      const principal=otBalances.get(a.id)??0;
      const earned=otbasyYield(principal,a.rate*rateFactor,date,until);
      if(opAccounts.includes(a))opEarned+=earned;
      if(a.id===main?.id)personalInterest+=earned;
      const accrued=(otAccrued.get(a.id)??0)+earned;
      if(until.endsWith('-01-01')){
        otBalances.set(a.id,principal+accrued);
        otAccrued.set(a.id,0);
      }else otAccrued.set(a.id,accrued);
      return earned;
    }));
    const openingBcc=policy?new Map(bccBalances):null;
    const settledBccAccounts=new Set<string>();
    let termTransfer=0;
    let maturingBcc=0;
    let bccInterest=0;
    let settledOriginalBcc=0;
    const maturedLots:{date:string;amount:number}[]=[];
    for(const lot of termLots.filter(lot=>lot.maturity>=date&&lot.maturity<until)){
      const earned=termYield(lot.amount,lot.date,lot.maturity,lot.rate);
      liquid+=lot.amount+earned;
      maturedLots.push({date:lot.maturity,amount:lot.amount+earned});
      bcc-=lot.amount;
      cumulativeInterest+=earned;
      termActions.push({date:lot.maturity,account:lot.account,amount:lot.amount+earned,action:'Окончание срочного размещения'});
    }
    bccInterest+=sum(bccAccounts.map(a=>{
      const principal=bccBalances.get(a.id)??0;
      const affected=a.id===decisionAccount?.id&&decision;
      const earningDays=!a.maturity||(!affected&&a.rollover)||a.liquidity==='liquid'?span:Math.max(0,Math.min(span,days(date,a.maturity)));
      const fixed=unpaidBcc.has(a.id)&&date<=a.maturity;
      let earned=bccYield(a,fixed?fixedPrincipal.get(a.id)??principal:principal,earningDays,rateFactor);
      if(fixed&&date<=a.maturity&&a.maturity<until){
        earned+=unpaidBcc.get(a.id)??0;
        unpaidBcc.set(a.id,0);
      }else if(fixed){
        unpaidBcc.set(a.id,(unpaidBcc.get(a.id)??0)+earned);
        earned=0;
      }
      let total=principal+earned;
      if(a.maturity&&date<=a.maturity&&a.maturity<until&&!a.rollover&&(a.id!==decisionAccount?.id||decision?.renewalRate===undefined))maturingBcc+=total;
      if(a.maturity&&date<=a.maturity&&a.maturity<until)
        termActions.push({date:a.maturity,account:a.id,amount:total,action:'Окончание действующего вклада'});
      if(affected&&date<=a.maturity&&a.maturity<until&&otChoice&&(!cutoff||a.maturity>=cutoff)){
        termTransfer=Math.round(total*Math.min(100,Math.max(0,decision.transferShare))/100);
        total-=termTransfer;
      }
      if(affected&&decision.renewalRate!==undefined&&date<=month(a.maturity,decision.months)&&month(a.maturity,decision.months)<until)
        termActions.push({date:month(a.maturity,decision.months),account:a.id,amount:total+depositYield(total,decision.renewalRate,
          days(date>a.maturity?date:a.maturity,month(a.maturity,decision.months))),action:'Окончание переоткрытого вклада'});
      if(affected&&decision.renewalRate!==undefined&&a.maturity<until){
        const renewStart=date>a.maturity?date:a.maturity;
        const renewEnd=month(a.maturity,decision.months);
        const renewalYield=depositYield(total,decision.renewalRate,days(renewStart,until<renewEnd?until:renewEnd));
        total+=renewalYield;
        earned+=renewalYield;
      }
      const settlement=affected&&decision.renewalRate!==undefined?month(a.maturity,decision.months):a.maturity;
      if((policy?.ladderShare||protectCommercial)&&settlement&&date<=settlement&&settlement<until){
        maturedLots.push({date:settlement,amount:total});
        liquid+=total;settledOriginalBcc+=total;settledBccAccounts.add(a.id);total=0;
      }
      bccBalances.set(a.id,total);
      return earned;
    }));
    interest+=opEarned;
    otbasy+=otInterest;
    bcc+=bccInterest-termTransfer-settledOriginalBcc;
    if(otChoice&&termTransfer){
      otBalances.set(otChoice.id,(otBalances.get(otChoice.id)??0)+termTransfer);
      otbasy+=termTransfer;
      const earned=otbasyYield(termTransfer,otChoice.rate*rateFactor,decisionAccount!.maturity,until);
      otInterest+=earned;interest+=earned;personalInterest+=earned;otbasy+=earned;
      if(until.endsWith('-01-01'))otBalances.set(otChoice.id,(otBalances.get(otChoice.id)??0)+earned);
      else otAccrued.set(otChoice.id,(otAccrued.get(otChoice.id)??0)+earned);
      termActions.push({date:decisionAccount!.maturity,account:decisionAccount!.id,amount:termTransfer,action:'Перевод в Отбасы'});
    }
    cumulativeInterest+=bccInterest+otInterest;
    for(const award of awards.filter(x=>x.date>=date&&x.date<until&&(!!goal.mortgageYears||!d.events.some(e=>e.id==='credited@'+x.id&&e.status==='received'))&&accounts.some(a=>a.id===x.account))){
      const actualPosted=sum(d.transactions.filter(t=>t.event==='credited@'+award.id&&t.kind==='income').map(t=>t.amount));
      const awardYear=String(award.year);
      const posted=familyAwards.has(award.id)?sum(d.transactions.filter(t=>t.kind==='transfer'&&!t.openingBalanceIncluded&&
        t.to===award.account&&t.date.startsWith(awardYear)).map(t=>t.amount)):0;
      const eligible=Math.max(award.eligible,posted)+(policy?sum(deposits.filter(row=>row.account===award.account&&row.date.startsWith(awardYear)).map(row=>row.amount)):0);
      const base=goal.mortgageYears?annualEligible(award):Math.max(0,eligible-award.credited);
      const eligibleForAward=!award.ineligible&&(!policy||policy.conditionalBonus&&(award.eligibilityConfirmed||familyAwards.has(award.id)));
      const premiumBase=Math.min(base,(mrp[awardYear]??0)*200);
      const planned=eligibleForAward?Math.round(premiumBase*.2):0;
      if(goal.mortgageYears)annualCarry.set(award.account,Math.max(0,base-(award.actual?award.actual*5:actualPosted?actualPosted*5:planned*5)));
      const alreadyReceived=d.events.some(e=>e.id==='credited@'+award.id&&e.status==='received');
      const amount=alreadyReceived?0:Math.max(0,(award.actual||planned)-actualPosted);
      otbasy+=amount;
      otBalances.set(award.account,(otBalances.get(award.account)??0)+amount);
      cumulativeBonus+=amount;
      if(amount){
        const account=accounts.find(a=>a.id===award.account)!;
        const earned=otbasyYield(amount,account.rate*rateFactor,award.date,until);
        otInterest+=earned;otbasy+=earned;cumulativeInterest+=earned;
        if(opAccounts.includes(account))interest+=earned;
        if(account.id===main?.id)personalInterest+=earned;
        const accrued=otAccrued.get(account.id)??0;
        if(until.endsWith('-01-01'))otBalances.set(account.id,(otBalances.get(account.id)??0)+earned);
        else otAccrued.set(account.id,accrued+earned);
      }
    }
    const periodSales=sales.filter(sale=>sale.date>=date&&sale.date<until).flatMap(sale=>{
      const holding=marketBalances.get(sale.account)??0;
      if(sale.value<=0||sale.value>holding)return [];
      marketBalances.set(sale.account,holding-sale.value);
      return [{date:sale.date,amount:policy?Math.round(sale.proceeds*marketFactor):sale.proceeds}];
    });
    const saleIncome=sum(periodSales.map(sale=>sale.amount));
    const market=Math.round(sum([...marketBalances.values()])*marketFactor);
    const openingLiquidity=liquid-sum(maturedLots.map(lot=>lot.amount));
    liquid+=income+saleIncome-expenses;
    const nearEvents=policy?due.filter(e=>e.date>=until&&e.date<addDays(until,16)):[];
    const firstIncome=nearEvents.filter(e=>e.kind==='income'&&remainingEvent(e,d.transactions)>0).map(e=>e.date).sort()[0];
    const nearEnd=firstIncome??addDays(until,16);
    const liquidityBuffer=Math.round(sum(nearEvents.filter(e=>e.kind==='expense'&&e.date<nearEnd).map(e=>remainingEvent(e,d.transactions)))*billsFactor)+
      (policy?sum(d.categories.map(c=>livingNeed(d,c,until,nearEnd))):0);
    const pendingLaterSavings=policy?sum(d.plans.filter(p=>p.status==='accepted'&&p.date>=until).flatMap(p=>
      p.items.filter(item=>['bcc','otbasy','reserve'].includes(item.group)).map(pendingPlanAmount))):0;
    const save=closed?0:Math.max(0,liquid-liquidityBuffer-pendingLaterSavings);
    const remainingPeriods=Math.max(1,planningMonths(date,goal.date));
    const accepted=d.plans.filter(p=>p.status==='accepted'&&(policy?p.date<until:
      (p.date<date&&date===start)||(p.date>=date&&p.date<until))).flatMap(p=>p.items);
    const reserveItems=accepted.filter(i=>d.accounts.some(a=>a.id===i.target&&a.kind==='reserve'));
    const toReserve=Math.min(save,Math.max(sum(reserveItems.map(pendingPlanAmount)),Math.ceil(Math.max(0,goal.reserve-reserves)/remainingPeriods)));
    applyProjectedPlan(reserveItems,toReserve);
    if(policy&&toReserve>0)deposits.push({date,account:cushionAccounts[0]?.id??'',amount:toReserve,reason:'Подушка отдельно от первоначального взноса'});
    reserves+=toReserve;
    liquid-=toReserve;
    let available=save-toReserve;
    const explicit=d.settings.monthlySavingPlan?.[period];
    const availableOn=(at:string)=>Math.max(0,openingLiquidity+extra+
      scaledIncome(candidates.filter(event=>event.date<=at))+sum(periodSales.filter(sale=>sale.date<=at).map(sale=>sale.amount))+sum(maturedLots.filter(lot=>lot.date<=at).map(lot=>lot.amount))-
      expenses-liquidityBuffer-pendingLaterSavings-toReserve);
    const fundingDays=[...new Set([date,...candidates.filter(e=>e.kind==='income').map(e=>e.date),...periodSales.map(e=>e.date),...maturedLots.map(lot=>lot.date),boundary])].sort();
    let committed=0;
    let reusedBcc=0;
    const maturityFunding=(at:string,amount:number)=>{
      if(!goal.mortgageYears)return 0;
      const used=Math.min(amount,Math.max(0,sum(maturedLots.filter(lot=>lot.date<=at).map(lot=>lot.amount))-reusedBcc));
      reusedBcc+=used;
      return used;
    };
    // Without bank and depositor group identifiers, use one shared, conservative ceiling
    // and reserve room for interest already accrued or expected at maturity.
    const commercialRoom=()=>{
      if(!protectCommercial)return Infinity;
      const accountsAtMaturity=sum(bccAccounts.map(account=>{
        const principal=bccBalances.get(account.id)??0;
        return principal+Math.max(0,unpaidBcc.get(account.id)??0)+
          bccYield(account,principal,Math.max(0,days(boundary,account.maturity||boundary)),rateFactor);
      }));
      const lotsAtMaturity=sum(termLots.filter(lot=>lot.maturity>boundary).map(lot=>lot.amount+termYield(lot.amount,lot.date,lot.maturity,lot.rate)));
      return Math.max(0,(policy?.commercialScenarioCeiling??protectedDepositCeiling)-commercialOutsideGoal-accountsAtMaturity-lotsAtMaturity);
    };
    const credit=(account:Account,value:number,reason?:string,forPremium=false)=>{
      if(premiumOnly&&account.kind==='otbasy'&&!forPremium)return 0;
      if(protectCommercial&&account.kind==='bcc'){
        const duration=account.maturity?Math.max(0,days(date,account.maturity)):365;
        const factor=1+bccYield(account,1_000_000,duration,rateFactor)/1_000_000;
        value=Math.min(value,Math.floor(commercialRoom()/factor));
      }
      const earlyTermFunding=policy&&account.kind==='bcc'&&account.liquidity==='term'&&account.maturity<until;
      // The month may include income received after the deposit closes.
      const lateFunding=earlyTermFunding
        ? scaledIncome(candidates.filter(event=>event.date>=account.maturity))+
          sum(periodSales.filter(sale=>sale.date>=account.maturity).map(sale=>sale.amount))
        : 0;
      const amount=Math.min(Math.max(0,available-lateFunding),Math.max(0,value));
      if(amount<=0)return 0;
      const balances=account.kind==='otbasy'?otBalances:bccBalances;
      balances.set(account.id,(balances.get(account.id)??0)+amount);
      if(account.kind==='otbasy')otbasy+=amount;else bcc+=amount;
      available-=amount;liquid-=amount;
      if(policy&&account.kind==='otbasy'){
        let left=amount;
        for(const at of fundingDays){
          const part=at===boundary?left:Math.min(left,Math.max(0,availableOn(at)-committed));
          if(!part)continue;
          committed+=part;left-=part;
          deposits.push({date:at,account:account.id,amount:part,reason,fromBcc:maturityFunding(at,part)});
          const earned=otbasyYield(part,account.rate*rateFactor,at,until);
          otInterest+=earned;otbasy+=earned;cumulativeInterest+=earned;
          if(opAccounts.includes(account))interest+=earned;
        if(account.id===main?.id)personalInterest+=earned;
          if(until.endsWith('-01-01'))balances.set(account.id,(balances.get(account.id)??0)+earned);
          else otAccrued.set(account.id,(otAccrued.get(account.id)??0)+earned);
          if(!left)break;
        }
      }else{
        committed+=amount;
        deposits.push({date:policy?(earlyTermFunding?addDays(account.maturity,-1):boundary):date,account:account.id,amount,...(policy?{reason}:{})});
        if(fixedPrincipal.has(account.id))fixedPrincipal.set(account.id,(fixedPrincipal.get(account.id)??0)+amount);
      }
      return amount;
    };
    const planningDate=policy&&until>addDays(goal.date,1)
      ? until<=addDays(goal.latest,1)?goal.latest:month(boundary,3)
      : goal.date;
    const crossingTerm=decisionAccount&&date<=decisionAccount.maturity&&decisionAccount.maturity<until;
    const eligibleBcc=bccAccounts.filter(a=>!(crossingTerm&&a.id===decisionAccount.id)&&availableDeposit(a,planningDate)&&(!policy||
      (a.liquidity!=='term'||a.maturity>date&&(!protectCommercial||a.maturity>=until))));
    const bestBcc=eligibleBcc.filter(a=>(a.nominal??a.rate)>Math.max(0,...accounts.map(a=>a.rate)))
      .sort((a,b)=>(b.nominal??b.rate)-(a.nominal??a.rate))[0];
    const eligible=[...accounts,...eligibleBcc];
    const acceptedFor=(account:Account)=>accepted.filter(item=>item.target===account.id&&item.group===account.kind);
    const familyMonth=familyAccount&&goal.familyMonth&&period===first(goal.familyMonth);
    if(familyMonth){
      const award=awards.find(row=>row.account===familyAccount.id&&String(row.year)===familyYear);
      const actual=depositTransfers(d,familyAccount.id,period);
      const alreadyProjected=sum(deposits.filter(row=>row.account===familyAccount.id&&first(row.date)===period).map(row=>row.amount));
      const room=grantCap>0?Math.max(0,grantCap-(premiumOnly&&award?annualEligible(award):Math.max(0,(award?.eligible??0)-(award?.credited??0),actual))):goal.familyContribution??0;
      const amount=award?.ineligible?0:Math.min(room,Math.max(0,(goal.familyContribution??0)-actual-alreadyProjected));
      applyProjectedPlan(acceptedFor(familyAccount),credit(familyAccount,amount,
        familyAccount.opened?'Семейный пакет · взнос под госпремию':'Открыть вклад супруги и пополнить под госпремию',true));
    }
    if(explicit&&!premiumOnly){
      for(const account of eligible){
        if(account.id===familyAccount?.id)continue;
        if(explicit[account.id]===undefined)continue;
        const alreadyProjected=sum(deposits.filter(row=>row.account===account.id&&first(row.date)===period).map(row=>row.amount));
        applyProjectedPlan(acceptedFor(account),credit(account,explicit[account.id]-depositTransfers(d,account.id,period)-alreadyProjected,'Остаток по вашему плану месяца'));
      }
    }else{
      for(const account of eligible){
        const items=acceptedFor(account);
        applyProjectedPlan(items,credit(account,sum(items.map(pendingPlanAmount)),'Ранее принятое распределение'));
      }
      if(familyMonth&&otChoice&&!goal.mortgageYears){
        credit(otChoice,available,'Остаток после семейного взноса и подушки');
      }else if(policy&&!reached&&until<=addDays(planningDate,1)){
        const before=available;
        const awardPlanningDate=goal.mortgageYears&&boundary<=goal.latest
          ?month(goal.latest,12):planningDate;
        for(const award of awards.filter(a=>!policy.soloOtbasy&&(!policy.premiumMonth||Number(period.slice(5,7))>=policy.premiumMonth)&&(a.eligibilityConfirmed||goal.mortgageYears&&familyAwards.has(a.id))&&!a.actual&&!a.ineligible&&a.date>boundary&&a.date<=awardPlanningDate&&String(a.year)===date.slice(0,4))
          .sort((a,b)=>a.date.localeCompare(b.date)||b.eligible-a.eligible)){
          const account=accounts.find(a=>a.id===award.account&&!!a.owner.trim()&&(!a.opened||a.opened<=boundary));
          if(!account||account.id===familyAccount?.id&&(!goal.mortgageYears||String(award.year)===familyYear))continue;
          const posted=sum(deposits.filter(row=>row.account===award.account&&row.date.startsWith(String(award.year))).map(row=>row.amount));
          const cap=(mrp[String(award.year)]??0)*200;
          const room=Math.max(0,cap-(goal.mortgageYears?annualEligible(award):Math.max(0,award.eligible+posted-award.credited)));
          const bccReturn=bestBcc?bccYield(bestBcc,room,days(boundary,award.date),rateFactor):0;
          const bankReturn=otbasyYield(room,account.rate*rateFactor,boundary,award.date);
          const premiumLimit=premiumOnly?available:Math.max(0,Math.floor(before*0.9)-(before-available));
          if(premiumOnly||room*0.2+bankReturn>bccReturn)
            credit(account,Math.min(room,premiumLimit),account.opened?'Для госпремии · начисление зависит от банка':'Открыть вклад для госпремии',true);
        }
        if(crossingTerm&&decision.renewalRate!==undefined&&availableDeposit(decisionAccount,planningDate)){
          const amount=credit(decisionAccount,decision.topup??0,'Условное пополнение нового вклада');
          const item=deposits.at(-1);
          if(amount&&item)item.date=decisionAccount.maturity;
          if(decisionAccount.maturity)termActions.push({date:decisionAccount.maturity,account:decisionAccount.id,
            maturity:month(decisionAccount.maturity,decision.months),amount:(bccBalances.get(decisionAccount.id)??0),action:'Условное переоткрытие БЦК'});
        }
        const projected=sum(opAccounts.map(a=>otbasyYield(otBalances.get(a.id)??0,a.rate*rateFactor,until,planningDate)));
        const gap=Math.max(0,goalContract*requestedOp/1000-interest-projected);
        const time=otbasyDays(until,planningDate);
        const cap=time&&otRate?Math.ceil(gap*36000/(time*otRate)):0;
        const share=Math.max(0,Math.round(before*(s?.otbasyShare??0)/100)-(before-available));
        const assigned=sum(deposits.filter(row=>first(row.date)===period&&accounts.some(account=>account.id===row.account)).map(row=>row.amount));
        const otAllocation=policy.allOtbasy?available:policy.fixedOtbasy!==undefined
          ? Math.max(0,policy.fixedOtbasy-assigned) : Math.min(share,cap);
        if(otChoice)credit(otChoice,otAllocation,'Пополнение Отбасы из доступного остатка');
        const ladderShare=premiumOnly?100:policy.ladderShare;
        if(ladderShare&&boundary<=goal.latest){
          for(const at of fundingDays){
            const products=ladderProducts.slice(0,protectCommercial?undefined:1)
              .map(account=>{
                const maturity=month(at,goal.futureBccMonths??account.termMonths??3);
                const rate=Math.max(0,(goal.futureBccRate??account.nominal??0)-(goal.bccAnnualRateDrop??0)*
                  Math.max(0,Number(at.slice(0,4))-Number(start.slice(0,4))))*rateFactor;
                return {account,maturity,rate,span:days(at,maturity)};
              })
              .filter(product=>product.maturity<=(policy.ladderEnd??planningDate)&&product.maturity<=planningDate);
            for(const {account,maturity,rate,span:termDays} of products){
              const interestFactor=1+termYield(1_000_000,at,maturity,rate)/1_000_000;
              const amount=Math.min(available,Math.floor(commercialRoom()/interestFactor),
                Math.floor(Math.max(0,availableOn(at)-committed)*ladderShare/100));
              if(!amount||depositYield(amount,rate-otRate,termDays)<(premiumOnly?1:minimumGain))continue;
              termLots.push({date:at,account:account.id,maturity,amount,rate});
              termActions.push({date:at,account:account.id,maturity,amount,action:'Сценарное срочное размещение'});
              deposits.push({date:at,account:account.id,amount,reason:'Сценарный вклад до '+maturity,fromBcc:maturityFunding(at,amount)});
              bcc+=amount;available-=amount;liquid-=amount;committed+=amount;
              break;
            }
          }
        }
        if(bestBcc&&!policy.noBccFunding)credit(bestBcc,available,'Выше доходность, средства доступны к сроку сделки');
      }else if(!policy){
        const projected=sum(opAccounts.map(a=>otbasyYield(otBalances.get(a.id)??0,a.rate*rateFactor,until,goal.date)));
        const interestGap=Math.max(0,contract*requestedOp/1000-interest-projected);
        const daysToGoal=otbasyDays(until,goal.date);
        const early=daysToGoal>0&&otRate>0?Math.ceil(interestGap*36000/(daysToGoal*otRate)):0;
        if(otChoice)credit(otChoice,Math.max(early,Math.round(available*(s?.otbasyShare??0)/100)));
        if(bccChoice&&until<=goal.date)credit(bccChoice,available);
      }
    }
    for(const a of [...bccAccounts].sort((a,b)=>a.rate-b.rate)){
      if(liquid>=0||!availableDeposit(a,boundary))continue;
      const principal=bccBalances.get(a.id)??0;
      const withdrawal=Math.min(-liquid,principal);
      bccBalances.set(a.id,principal-withdrawal);
      bcc-=withdrawal;liquid+=withdrawal;
    }
    const locked=sum(termLots.filter(lot=>lot.maturity>boundary).map(lot=>lot.amount))+sum(bccAccounts.filter(a=>!availableDeposit(a,boundary)).map(a=>bccBalances.get(a.id)??0));
    const familyOp=score(interest,contract);
    const personalOp=score(personalInterest,contract);
    const op=familyAccount&&goal.familyMergeDate&&boundary<goal.familyMergeDate?personalOp:familyOp;
    const datedLiquidity=(check:string)=>{
      const through=candidates.filter(e=>e.date<=check);
      const bccFunds=sum(bccAccounts.filter(a=>!settledBccAccounts.has(a.id)&&availableDeposit(a,check)).map(a=>
        Math.max(0,(openingBcc?.get(a.id)??0)-(a.id===decisionAccount?.id&&check>=a.maturity?termTransfer:0))));
      const proceeds=sum(periodSales.filter(sale=>sale.date<=check).map(sale=>sale.amount));
      const livingThrough=closed?0:Math.round((undatedBills*billsFactor+living)*days(date,addDays(check,1))/days(period,naturalEnd));
      return openingLiquidity+bccFunds+scaledIncome(through)+extra+proceeds+sum(maturedLots.filter(lot=>lot.date<=check).map(lot=>lot.amount))-livingThrough-
        Math.round(sum(through.filter(e=>e.kind==='expense').map(e=>remainingEvent(e,d.transactions)))*billsFactor);
    };
    const cashFloor=policy?Math.min(liquid,openingLiquidity+extra+sum(bccAccounts.filter(a=>!settledBccAccounts.has(a.id)&&availableDeposit(a,date))
      .map(a=>openingBcc?.get(a.id)??0)),...[...new Set([...candidates.map(e=>e.date),boundary])].map(datedLiquidity)):liquid;
    const unavailableFamily=familyAccount&&(policy?.noFamilyMerge||goal.familyMergeDate&&boundary<goal.familyMergeDate)?(otBalances.get(familyAccount.id)??0)+(otAccrued.get(familyAccount.id)??0):0;
    const otbasyForDeal=Math.max(0,otbasy-unavailableFamily);
    const liquidForDeal=Math.max(0,bcc-locked)+liquid;
    const purchaseFunds=Math.max(0,otbasyForDeal+liquidForDeal);
    const renovation=goal.renovation??0;
    const availableDown=renovation?Math.min(purchaseFunds,down):purchaseFunds;
    const liquidAfterDown=Math.max(0,liquidForDeal-Math.max(0,down-otbasyForDeal));
    const availableRenovation=Math.min(renovation,liquidAfterDown);
    const transferable=Math.min(availableDown,Math.max(0,bcc-locked)+Math.max(0,liquid));
    const otbasyAtDeal=otbasy-unavailableFamily+transferable;
    const deficit=Math.max(0,down-availableDown)+renovation-availableRenovation+Math.max(0,goal.reserve-reserves);
    const funded=!policy?.excludedContractChange&&(!goal.mortgageYears||!!main?.opened&&boundary>=month(main.opened,36)&&
      (futureContract===undefined||contract===futureContract))&&availableDown>=down&&reserves>=goal.reserve&&(!policy||cashFloor>=0)&&otbasyAtDeal>=down&&accounts.length>0&&contract>0;
    const housingOptions=goal.mortgageYears?housingTerm(op):undefined;
    const mortgageYears=Math.min(goal.mortgageYears??0,housingOptions?.years??0);
    const housingPrice=Math.round(goal.price*(s?.price??100)/100);
    const baseLoan=Math.max(0,housingPrice-down);
    const availableExtra=Math.max(0,liquidAfterDown-renovation);
    const budget=housingOptions?mortgageBudget(boundary):null;
    const paymentCap=Math.min(goal.comfortablePayment??70_000_000,budget?.spare??0);
    const neededExtra=housingOptions&&mortgageYears
      ?Math.max(0,baseLoan-affordablePrincipal(paymentCap,housingOptions.rate,mortgageYears)):0;
    const mortgagePrincipal=baseLoan-Math.min(availableExtra,neededExtra);
    const mortgagePayment=housingOptions&&mortgageYears?housingPayment(mortgagePrincipal,housingOptions.rate,mortgageYears):null;
    const comfortable=!goal.mortgageYears||mortgagePayment!==null&&mortgagePayment<=paymentCap;
    if(!bankReady&&funded&&op>=targetScore&&(!goal.mortgageYears?deficit===0:true))bankReady=boundary;
    if(!purchaseReady&&funded&&op>=(policy?requestedOp:targetScore))purchaseReady=boundary;
    if(!renovationReady&&funded&&deficit===0&&op>=(policy?requestedOp:targetScore))renovationReady=boundary;
    if(!reached&&funded&&deficit===0&&comfortable&&op>=(policy?requestedOp:targetScore))reached=boundary;
    rows.push({date:boundary,income,saleIncome,openingLiquidity,maturingBcc,termTransfer,expenses,livingExpenses,kaspi,otInterest,otbasy,bcc,reserves,op,personalOp,familyOp,deficit,interest:cumulativeInterest,bonus:cumulativeBonus,capital:otbasy+bcc+reserves+market+liquid+goalExcluded,
      savings:availableDown+availableRenovation+reserves,financialReady:funded,mortgagePrincipal,mortgagePayment,mortgageYears,
      mortgageBudget:budget,mortgageRate:housingOptions?.rate??0,baseLoan,liquidAfterDown,neededExtra,availableExtra,otbasyBalances:Object.fromEntries([...otBalances].map(([id,value])=>[id,value+(otAccrued.get(id)??0)])),
      target:down+goal.reserve+renovation,liquid,cashFloor,requiredDown:down,availableDown,availableRenovation,opCurrentContract:score(personalInterest,initialContract),opFutureContract:score(personalInterest,goalContract),opFamilyFuture:score(interest,goalContract),availableBcc:Math.max(0,bcc-locked),debt:sum(debtSchedules.map(({table,current})=>table.filter(p=>p.date<until).at(-1)?.remaining??current.balance))});
    if(goal.mortgageYears&&reached&&boundary>=goal.latest)break;
    date=until;
  }
  return {rows,deposits,termActions,reached,bankReady,purchaseReady,renovationReady,startingCapital,familyConditional:!!familyAccount&&(!goal.familyPremiumConfirmed||!goal.familyMergeConfirmed),managed:!!policy,deadline:rows.find(r=>r.date>=goal.date),
    latest:rows.find(r=>r.date>=goal.latest)};
}

export function validateEntry(d:Data,e:Entry,checkBalances=true){
  const a=d.accounts.find(x=>x.id===e.from), b=d.accounts.find(x=>x.id===e.to);
  if((e.from&&!a)||(e.to&&!b)) return 'Указанный счёт не найден.';
  if(e.date>today()) return 'Фактическая операция не может быть в будущем.';
  if(e.kind==='income'&&(!b||b.kind==='market'||a)) return 'Выберите счёт для поступления.';
  if(e.kind==='expense'&&(!a||a.kind==='market'||b)) return 'Выберите счёт списания.';
  if(checkBalances&&e.kind==='expense'&&a?.kind==='bcc'&&(a.maturity>e.date||a.liquidity==='term'&&!a.maturity))return 'Этот вклад пока недоступен для платежей.';
  if(e.kind==='transfer'&&(!a||!b||a.id===b.id||a.kind==='market'||b.kind==='market')) return 'Выберите два разных денежных счёта.';
  if(e.kind==='sale'&&(!a||a.kind!=='market'||!b||b.kind!=='cash'||e.sold<=0)) return 'Для продажи укажите рыночный актив, свободный счёт и стоимость продаваемой части.';
  if(e.kind==='valuation'&&((!a&&!b)||(a&&b))) return 'Укажите корректируемый счёт.';
  if(e.plannedSale&&(e.kind!=='sale'||!d.settings.plannedSales?.some(sale=>sale.id===e.plannedSale&&sale.account===e.from)||d.transactions.some(t=>t.id!==e.id&&t.plannedSale===e.plannedSale)))return 'Продажа не соответствует плану или уже подтверждена.';
  if(e.openingBalanceIncluded&&(!['income','expense','transfer'].includes(e.kind)||e.event||e.reservation||uses(e).length||e.sold||e.reducePayment||e.finalPayment))return 'Историческая запись не может изменять платежи, долги или резервы.';
  if(e.budgetMonth&&(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(e.budgetMonth)||e.budgetMonth>first(month(today(),1))))return 'Укажите месяц бюджета до следующего месяца включительно.';
  if(e.amount<=0) return 'Введите сумму больше нуля.';
  if(!checkBalances)return '';
  const remaining=d.transactions.filter(t=>t.id!==e.id);
  if(!d.accounts.every(account=>balance(account,[...remaining,e])>=0)) return 'Недостаточно средств на счёте.';
  const links=uses(e);
  if(sum(links.map(link=>link.amount))>e.amount||new Set(links.map(link=>link.id)).size!==links.length)return 'Проверьте сумму списания из резервов.';
  for(const link of links){
    const prior=d.transactions.find(t=>t.id===e.id);
    const item=d.plans.filter(p=>p.status==='accepted'||(prior&&uses(prior).some(x=>x.id===link.id))).flatMap(p=>p.items).find(i=>i.id===link.id);
    if(!item||!availableEnvelope(item,entryMonth(e))||usedReserve(remaining,link.id)+link.amount>item.amount)return 'Сумма превышает остаток резерва.';
  }
  const updated={...d,transactions:[...remaining,e]};
  const walletError=livingFundingError(updated);
  if(walletError)return walletError;
  if(cash(updated)<reserved(updated)) return 'Часть свободных денег уже зарезервирована. Выберите резерв или освободите его в бюджете.';
  return '';
}

export const purchaseComfortFloor = (category:Category,plan:number) => category.minimum||Math.ceil(plan*0.2);

export function budgetCuts(d:Data,date:string,amount:number,except='',forPurchase=false){
  let gap=amount;
  const changes=[];
  const categories=[...d.categories].filter(c=>c.id!==except&&c.flexible).sort((a,b)=>b.rank-a.rank);
  for(const category of categories){
    const before=categoryBudget(d,category,date);
    const spent=categorySpent(d,category.id,date);
    const minimum=forPurchase?purchaseComfortFloor(category,before):category.minimum;
    const protectedBudget=Math.max(minimum,spent+reserved(d,category.id));
    const cut=Math.min(gap,Math.max(0,before-protectedBudget));
    if(cut>0){changes.push({category,amount:cut,newBudget:before-cut});gap-=cut;}
  }
  return {changes,gap};
}

export function optimizeSavings(d:Data,goal:Goal,date:string,scenario?:Scenario,basePolicy:SavingsPolicy={}){
  const basis=scenario??{id:'base',name:'Базовый',income:100,expenses:100,rates:100,market:100,price:100,bonusDelay:0,otbasyShare:0};
  const otbasy=new Set(d.accounts.filter(account=>account.kind==='otbasy').map(account=>account.id));
  const candidates=new Map<number,ReturnType<typeof run>>();
  const prepared:ProjectionInputs={budget:new Map()};
  function run(share:number,termDecision?:SavingsPolicy['termDecision'],noBccFunding=false,ladderShare?:number,timing?:Pick<SavingsPolicy,'ladderEnd'|'premiumMonth'>){
    const model={...basis,otbasyShare:share};
    const estimate=forecast(d,goal,date,model,{...basePolicy,...timing,allOtbasy:share===100,conditionalBonus:true,termDecision,noBccFunding,ladderShare},prepared);
    const end=estimate.deadline;
    const through=estimate.rows.filter(row=>row.date<=(estimate.reached||goal.date));
    const liquidity=Math.max(0,-Math.min(0,...through.map(row=>row.cashFloor)));
    const opGap=Math.max(0,loanScore(goal)+goal.buffer-(end?.op??0));
    const coverage=liquidity===0&&!!estimate.reached&&estimate.reached<=goal.date;
    const contribution=sum(estimate.deposits.filter(row=>otbasy.has(row.account)&&row.date<=goal.date).map(row=>row.amount));
    return {share,model,estimate,end,coverage,contribution,liquidity,opGap,termDecision};
  }
  const shares=[...new Set([0,10,20,35,50,65,80,90,100,Math.min(90,Math.max(0,Math.round(basis.otbasyShare)))])].sort((a,b)=>a-b);
  for(const share of shares)candidates.set(share,run(share));
  const firstCovered=shares.findIndex(share=>candidates.get(share)?.coverage);
  if(firstCovered>0){
    let low=shares[firstCovered-1],high=shares[firstCovered];
    while(high-low>1){
      const share=Math.floor((low+high)/2);
      const result=run(share);
      candidates.set(share,result);
      if(result.coverage)high=share;else low=share;
    }
  }
  const rank=(a:ReturnType<typeof run>,b:ReturnType<typeof run>)=>{
    if(a.coverage!==b.coverage)return Number(b.coverage)-Number(a.coverage);

    const atPurchase=(candidate:ReturnType<typeof run>)=>candidate.estimate.rows.find(row=>row.date===candidate.estimate.reached)?.capital??0;
    const liquidityOrder=a.liquidity-b.liquidity;
    if(goal.mortgageYears&&!liquidityOrder){
      const viable=Number(!a.estimate.reached)-Number(!b.estimate.reached);
      if(viable)return viable;
      if(!a.coverage&&a.estimate.reached&&b.estimate.reached){
        const delay=a.estimate.reached.localeCompare(b.estimate.reached);
        if(delay)return delay;
      }
      const opOrder=Number(a.opGap>0)-Number(b.opGap>0);
      if(opOrder)return opOrder;
      if(!a.opGap&&!b.opGap){
        const deficitOrder=(a.end?.deficit??Infinity)-(b.end?.deficit??Infinity);
        if(deficitOrder)return deficitOrder;
        const capitalOrder=(b.end?.capital??0)-(a.end?.capital??0);
        if(capitalOrder)return capitalOrder;
      }
    }
    return liquidityOrder||
      (a.estimate.reached||'9999').localeCompare(b.estimate.reached||'9999')||
      (a.estimate.reached?(atPurchase(b)-atPurchase(a)):0)||
      (a.end?.deficit??Infinity)-(b.end?.deficit??Infinity)||a.opGap-b.opGap||a.contribution-b.contribution;
  };
  const baseline=[...candidates.values(),run(100,undefined,true)].sort(rank);
  const baselineRenewals:ReturnType<typeof run>[]=[];
  for(const account of d.accounts.filter(a=>a.kind==='bcc'&&goalShare(a)>0&&goalPurpose(a)==='down'&&a.liquidity!=='liquid'&&a.maturity>=date&&a.maturity<=goal.latest)){
    const maturity=account.maturity;
    const months=goal.futureBccMonths??account.termMonths??3;
    if(d.settings.monthlySavingPlan?.[first(maturity)])continue;
    if((!largeOtbasyFrom(goal)||maturity>=largeOtbasyFrom(goal))&&primaryOtbasy(d.accounts))for(const transferShare of [50,100])baselineRenewals.push(run(100,{account:account.id,transferShare,months},true));
    const renewalRate=goal.futureBccRate??account.nominal;
    if(!renewalRate||month(maturity,months)>goal.latest)continue;
    for(const seed of [...new Map([...baseline.slice(0,3),candidates.get(100)!].map(row=>[row.share,row])).values()]){
      const budget=sum(seed.estimate.deposits.filter(row=>first(row.date)===first(maturity)&&otbasy.has(row.account)).map(row=>row.amount));
      const term={account:account.id,transferShare:0,renewalRate,months};
      const evaluate=(topup:number)=>{
        const candidate=run(seed.share,{...term,topup});
        if(!topup||depositYield(topup,renewalRate-(primaryOtbasy(d.accounts)?.rate??0),days(maturity,month(maturity,months)))>=(goal.depositMinimumGain??100_000)&&candidate.estimate.deposits.some(row=>row.date===maturity&&row.account===account.id&&row.amount===topup&&row.reason==='Условное пополнение нового вклада'))baselineRenewals.push(candidate);
        return !!candidate.estimate.reached&&candidate.estimate.reached<=(seed.estimate.reached||goal.latest)&&candidate.liquidity===0;
      };
      evaluate(0);
      const step=100_000;
      let low=0,high=Math.floor(budget/step);
      while(low<high){
        const middle=Math.ceil((low+high)/2);
        if(evaluate(middle*step))low=middle;else high=middle-1;
      }
      if(budget>=50_000_000)evaluate(50_000_000);
    }
  }
  const ladderCandidates=!basePolicy.singleTermOnly&&d.accounts.some(a=>a.kind==='bcc'&&a.nominal)?
    [...new Set([...baseline.slice(0,3).map(row=>row.share),35,65,90])].flatMap(seed=>
      [30,70,100].map(share=>run(seed,undefined,true,share))):[];
  const combined=(basePolicy.singleTermOnly?[]:baselineRenewals).filter(row=>row.termDecision?.renewalRate!==undefined).sort(rank).slice(0,2)
    .map(row=>run(row.share,row.termDecision,true,100));
  const candidatesByReturn=[...baseline,...baselineRenewals,...ladderCandidates,...combined].sort(rank);
  if(goal.mortgageYears&&!basePolicy.singleTermOnly){
    const trialEnd=month(goal.date,-6);
    const ladderEnd=basePolicy.ladderEnd&&basePolicy.ladderEnd<trialEnd?basePolicy.ladderEnd:trialEnd;
    for(const seed of [...new Set(candidatesByReturn.slice(0,3).map(candidate=>candidate.share))]){
      candidatesByReturn.push(run(seed,undefined,true,100,{premiumMonth:11}),
        run(seed,undefined,true,100,{premiumMonth:11,ladderEnd}));
    }
  }
  const ranked=candidatesByReturn.sort(rank);
  return {...ranked[0],candidates:[...ranked].sort((a,b)=>a.share-b.share)};
}

export function marketBasis(account:Account,entries:Entry[]){
  let total=account.opening, basis=account.basis;
  for(const entry of entries.filter(e=>!e.openingBalanceIncluded).sort((a,b)=>a.date.localeCompare(b.date))){
    if(entry.kind==='sale'&&entry.from===account.id&&total>0){
      basis-=Math.round(basis*Math.min(total,entry.sold)/total);
      total-=entry.sold;
    }else if(entry.kind==='valuation'){
      if(entry.to===account.id)total+=entry.amount;
      if(entry.from===account.id)total-=entry.amount;
    }
  }
  return basis;
}
