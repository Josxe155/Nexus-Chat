import {providerRelay} from '../features/providerRelay';
import {safeAdminAnswer} from './safeAdminAssistant';
import type {OverviewSnapshot} from './Overview';

export function askDashboardAI(question:string,snapshot:OverviewSnapshot|undefined,signal:AbortSignal){
 return safeAdminAnswer(question,snapshot?.metrics,signal,(metrics,signal)=>providerRelay<{text?:unknown}>('geminiReport',{metrics},signal,40000));
}
