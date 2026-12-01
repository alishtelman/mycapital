import {housingComparisons} from './savings-plan.ts';
import type {Data,Goal,Scenario} from './finance.ts';

export type HousingComparisonInput={data:Data;goal:Goal;day:string;model:Scenario};
type Result=ReturnType<typeof housingComparisons>;
export type HousingComparisonOutput={
  byOp:Omit<Result['byOp'][number],'plan'>[];
  byPayment:{payment:number;date:string}[];
  repair20:{date:string;renovationReady:string;deficit:number};
};
type Message={result:HousingComparisonOutput}|{error:true};

const worker=globalThis as unknown as {
  onmessage:(event:MessageEvent<HousingComparisonInput>)=>void;
  postMessage:(message:Message)=>void;
};

worker.onmessage=({data:{data,goal,day,model}})=>{
  try{
    const {byOp,byPayment,repair20}=housingComparisons(data,goal,day,model);
    worker.postMessage({result:{
      byOp:byOp.map(({term,scoreDate,purchase,ready})=>({term,scoreDate,purchase,ready})),
      byPayment:byPayment.map(({payment,plan})=>({payment,date:plan.estimate.reached})),
      repair20:{date:repair20.estimate.reached,renovationReady:repair20.estimate.renovationReady,deficit:repair20.end?.deficit??0},
    }});
  }catch{
    worker.postMessage({error:true});
  }
};
