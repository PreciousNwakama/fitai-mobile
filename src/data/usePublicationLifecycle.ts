import {useLayoutEffect} from 'react';
import {AppState} from 'react-native';
import {resumePublications,stopPublications} from '../services/PublicationQueueService';
export function usePublicationLifecycle(owner?:string){useLayoutEffect(()=>{let live=true;const resume=()=>{if(live)void resumePublications(owner).catch(()=>undefined);};resume();const off=AppState.addEventListener('change',s=>{if(s==='active')resume();});return()=>{live=false;off.remove();stopPublications();};},[owner]);}
