import {balance,days,depositYield,type Account,type Entry} from './finance.ts';

export function termDepositPreview(account:Account,entries:Entry[],today:string,extra=0,extraDate=today,extraRate=account.nominal??0){
  const {opened,maturity,nominal}=account;
  if(!opened||maturity<=opened||nominal===undefined||nominal<=0)return null;
  const movements=entries.filter(entry=>!entry.openingBalanceIncluded&&(entry.to===account.id||entry.from===account.id));
  const end=maturity<today?maturity:today;
  const openingDate=account.balanceDate&&account.balanceDate>opened?account.balanceDate:opened;
  const accruedTo=(until:string)=>{
    let outstanding=account.opening,total=0,date=openingDate;
    for(const entry of movements.filter(row=>row.date>=openingDate&&row.date<=until).sort((a,b)=>a.date.localeCompare(b.date))){
      total+=depositYield(outstanding,nominal,days(date,entry.date));
      outstanding+=entry.to===account.id?entry.amount:-entry.amount;
      date=entry.date;
    }
    return total+depositYield(outstanding,nominal,days(date,until));
  };
  const credited=account.paidInterest??0;
  const accrued=accruedTo(end);
  const full=accruedTo(maturity);
  const additional=extraDate>=opened&&extraDate>=today&&extraDate<maturity?depositYield(extra,extraRate,days(extraDate,maturity)):0;
  const current=balance(account,entries);
  return {current,opening:account.opening,credited,accrued,full,additional,payout:current+Math.max(0,full-credited),
    daysLeft:Math.max(0,days(today,maturity)),totalDays:days(opened,maturity)};
}
