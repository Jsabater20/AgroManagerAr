import type { Siembra } from '../api/types';
import type { ImportChoice } from './domainImport';

export function siembraImportChoices(siembras:Siembra[]):ImportChoice[] {
  return siembras.map(item=>({
    id:item.id,
    nombre:[item.lote?.campo?.nombre,item.lote?.nombre,item.tipoCultivo?.nombre,item.fechaSiembra.slice(0,10)].filter(Boolean).join(' — '),
    aliases:[item.lote?.nombre??'',item.tipoCultivo?.nombre??''],
    parentName:item.lote?.campo?.nombre,
    date:item.fechaSiembra,
  }));
}
