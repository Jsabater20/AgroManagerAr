import { useState } from 'react';
import type { ImportSource } from '../../lib/importSource';
import DomainImportModal from './DomainImportModal';
import type { DomainImportMode } from '../../lib/domainImport';

type Mode = Extract<DomainImportMode,'cultivos'|'cosechas-fruti'|'cuadros'|'cosechas-yerba'|'tareas'|'mantenimientos'|'gastos-maquinaria'>;
export default function ProductionImportButton({mode,choices=[],onImport,targetId}:{mode:Mode;choices?:Array<{id:number;nombre:string}>;targetId?:number;onImport:(rows:Record<string,unknown>[],key:string,source?:ImportSource)=>Promise<{importados:number}>}) {
  const [open,setOpen]=useState(false);
  const titles:Record<Mode,string>={cultivos:'cultivos','cosechas-fruti':'cosechas frutihortícolas',cuadros:'cuadros','cosechas-yerba':'cosechas de yerba',tareas:'tareas rurales',mantenimientos:'mantenimientos','gastos-maquinaria':'gastos de maquinaria'};
  const relation=mode==='cosechas-fruti'?'destinoCultivo':mode==='cosechas-yerba'?'cuadro':'campo';
  const context={choices:{[relation]:choices.map(item=>({...item,aliases:[item.nombre.split(' — ')[0]]}))}};
  return <><button type="button" onClick={()=>setOpen(true)} className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-400 dark:text-emerald-300 dark:hover:bg-emerald-950">Importar {titles[mode]}</button>
    {open&&<DomainImportModal mode={mode} context={context} targetId={targetId} onImport={onImport} onClose={()=>setOpen(false)}/>}
  </>;
}
