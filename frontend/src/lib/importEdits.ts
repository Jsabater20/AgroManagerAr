export type ImportEdits = Record<number,Record<string,string>>;
export function importRowStatus(error: string, excluded: boolean, optionalMissing: boolean): string {
  if(excluded)return 'excluded';
  if(!error)return optionalMissing?'optional':'ready';
  const message=error.toLocaleLowerCase();
  if(/más de una coincidencia|no se encontró/.test(message))return 'relation';
  if(/repetid|duplicad|coincidencia/.test(message))return 'duplicate';
  if(/destino|relaci|no se encontró|ambigua|lote|campo asignado|siembra no encontrada/.test(message))return 'relation';
  if(/falta |requerid|necesita/.test(message))return 'required';
  if(/plan free|cupo|límite/.test(message))return 'quota';
  if(/no admit|incompatible/.test(message))return 'incompatible';
  return 'format';
}
export function overlayEdits<Row extends Record<string,string>>(rows: Row[], edits: ImportEdits): Row[] {
  return rows.map((row,index)=>({...row,...edits[index]}));
}
export function bulkImportEdit(rows: Record<string,string>[], excluded: Record<number,boolean>, edits: ImportEdits, key: string, value: string, scope: 'included'|'empty'|'matching', match: string): ImportEdits {
  const next={...edits};
  rows.forEach((row,index)=>{
    if(excluded[index])return;
    if(scope==='empty' && row[key]?.trim())return;
    if(scope==='matching' && (row[key]??'')!==match)return;
    next[index]={...next[index],[key]:value};
  });
  return next;
}
export function importSelection(rows: Record<string,string>[], excluded: Record<number,boolean>, issue: (row: Record<string,string>, index:number)=>string, completed=false) {
  const ready: number[]=[]; const pending:number[]=[];
  rows.forEach((row,index)=>{if(!excluded[index]&&(completed||!issue(row,index)))ready.push(index);else pending.push(index);});
  return {ready,pending};
}
