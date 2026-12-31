import { useState } from 'react';
import { completeOnboarding, onboardingKey, readOnboarding } from '../../lib/onboarding';

export function useOnboarding(userId?:number,orgId?:number) {
  const key=onboardingKey(userId,orgId);
  const [closed,setClosed]=useState<Set<string>>(()=>new Set());
  let storage:Storage|null=null;
  try{storage=window.localStorage;}catch{storage=null;}
  let persisted=false;
  if(storage)persisted=readOnboarding(storage,key);
  const dismiss=()=>{
    if(!key)return;
    if(storage)completeOnboarding(storage,key);
    setClosed(current=>new Set([...current,key]));
  };
  return {show:Boolean(key&&!closed.has(key)&&!persisted),dismiss};
}
