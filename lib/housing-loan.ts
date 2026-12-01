// Otbasy Bank housing-loan tariff table: https://hcsbk.kz/ru/faq/2562/2597/
export const housingTerms=[
  {op:16,rate:5,years:6},{op:20,rate:4.8,years:7},{op:25,rate:4.5,years:8},
  {op:29,rate:4.2,years:9},{op:35,rate:4,years:10},{op:41,rate:3.8,years:11},
  {op:45,rate:3.7,years:12},{op:48,rate:3.5,years:14},{op:53,rate:3.5,years:16},
  {op:57,rate:3.5,years:18},{op:61,rate:3.5,years:21},{op:66,rate:3.5,years:23},
  {op:74,rate:3.5,years:25},
];

export const housingTerm=(op:number)=>housingTerms.findLast(term=>op>=term.op);

function paymentFactor(rate:number,years:number){
  const monthlyRate=rate/1200;
  return monthlyRate/(1-(1+monthlyRate)**(-12*years));
}

export function housingPayment(principal:number,rate:number,years:number){
  return Math.ceil(principal*paymentFactor(rate,years));
}

export function affordablePrincipal(payment:number,rate:number,years:number){
  return Math.floor(Math.max(0,payment)/paymentFactor(rate,years));
}

// 2027: Law 14-I of 30 November 2026. Later years are scenarios (+7% per year).
export const defaultForecastMrp:Record<string,number>=Object.fromEntries(Array.from({length:5},(_,i)=>
  [String(2027+i),Math.round(4693*1.07**i)*100]));
