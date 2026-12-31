import * as XLSX from 'xlsx';

export type ImportRow = Record<string, unknown>;
export type NumberFormat = 'argentina' | 'decimal-dot';
export interface ImportField { id: string; label?: string; aliases: string[]; ambiguousAliases?: string[] }
export interface ImportColumn { key: string; label: string; letter: string }
export interface PreparedSheet {
  origen?: { archivo: string; hoja: string };
  headers: string[];
  columns: ImportColumn[];
  rows: ImportRow[];
  sourceRows: number[];
  cellIssues: Array<Record<string,string>>;
}
export const normalizeHeader = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');

export function validateImportContainer(bytes: ArrayBuffer, filename: string) {
  if (!/\.(xlsx|csv)$/i.test(filename)) throw Error('Elegí un archivo .xlsx o .csv.');
  if (!bytes.byteLength || bytes.byteLength > 10*1024*1024) throw Error('El archivo debe tener contenido y pesar hasta 10 MB.');
  if (/\.csv$/i.test(filename)) {
    if (new Uint8Array(bytes).includes(0)) throw Error('El CSV contiene datos binarios. Exportalo como CSV UTF-8.');
    return;
  }
  const view = new DataView(bytes);
  let end = -1;
  for (let index = bytes.byteLength-22; index >= Math.max(0,bytes.byteLength-65557); index--) {
    if (view.getUint32(index,true) === 0x06054b50) { end = index; break; }
  }
  if (end < 0) throw Error('El archivo no es un XLSX válido o está incompleto.');
  const entries = view.getUint16(end+10,true);
  const directorySize = view.getUint32(end+12,true);
  let offset = view.getUint32(end+16,true);
  if (view.getUint16(end+4,true) || view.getUint16(end+6,true) || entries === 65535 || offset === 0xffffffff || offset+directorySize > end) throw Error('Este formato de libro no está admitido. Exportalo como XLSX simple.');
  let expanded = 0;
  for (let index=0; index<entries; index++) {
    if (offset+46 > end || view.getUint32(offset,true)!==0x02014b50) throw Error('El XLSX está dañado.');
    if (view.getUint16(offset+8,true)&1) throw Error('No se admiten libros cifrados.');
    expanded += view.getUint32(offset+24,true);
    if (expanded > 50*1024*1024) throw Error('El libro supera 50 MB descomprimido. Dividilo antes de cargar.');
    offset += 46+view.getUint16(offset+28,true)+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
    if (offset > end) throw Error('El XLSX está dañado.');
  }
}
export function readImportWorkbook(bytes: ArrayBuffer, filename: string): XLSX.WorkBook {
  validateImportContainer(bytes,filename);
  const csv=filename.toLowerCase().endsWith('.csv');
  let content:string|ArrayBuffer=bytes;
  if(csv){
    const prefix=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
    if(prefix[0]===255&&prefix[1]===254)content=new TextDecoder('utf-16le').decode(bytes);
    else if(prefix[0]===254&&prefix[1]===255)content=new TextDecoder('utf-16be').decode(bytes);
    else try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{content=new TextDecoder('windows-1252').decode(bytes);}
  }
  const book = XLSX.read(content,{type:csv?'string':'array',cellDates:true,cellFormula:true,cellNF:true,cellText:true,raw:true,sheetRows:20001,bookVBA:false,cellHTML:false});
  if (!book.SheetNames.length || book.SheetNames.length>30) throw Error('El libro debe tener entre 1 y 30 hojas.');
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name];
    const range = XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref'] ?? 'A1');
    if (range.e.r>20000 || range.e.c>99) throw Error('Una hoja supera 20.000 filas o 100 columnas. Simplificá el libro.');
  }
  return book;
}
function cellLabel(cell?: XLSX.CellObject): string {
  if (!cell || cell.f || cell.t==='e') return '';
  return String(cell.v ?? '').trim();
}
export function suggestHeaderRow(sheet: XLSX.WorkSheet, fields: ImportField[]): number {
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  const known = new Set(fields.flatMap(field=>[field.id,field.label??'',...field.aliases]).map(normalizeHeader).filter(Boolean));
  let best = range.s.r; let score = -1;
  for (let row=range.s.r; row<=Math.min(range.e.r,range.s.r+29); row++) {
    const labels = [];
    for(let column=range.s.c;column<=range.e.c;column++) labels.push(cellLabel(sheet[XLSX.utils.encode_cell({r:row,c:column})]));
    const matches = new Set(labels.map(normalizeHeader).filter(label=>known.has(label))).size;
    if (labels.some(Boolean) && matches>score) { score=matches; best=row; }
  }
  return best+1;
}
export function prepareImportSheet(sheet: XLSX.WorkSheet, headerRow: number): PreparedSheet {
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
  if (!Number.isInteger(headerRow)||headerRow<1||headerRow-1>range.e.r) throw Error('Elegí una fila de encabezados existente.');
  const columns: ImportColumn[] = [];
  const counts = new Map<string,number>();
  for(let column=range.s.c;column<=range.e.c;column++) {
    const label = cellLabel(sheet[XLSX.utils.encode_cell({r:headerRow-1,c:column})]);
    if (label) counts.set(label,(counts.get(label)??0)+1);
  }
  for(let column=range.s.c;column<=range.e.c;column++) {
    const letter=XLSX.utils.encode_col(column);
    const label=cellLabel(sheet[letter+headerRow]);
    columns.push({letter,label:label||'Sin encabezado',key:label && counts.get(label)===1 ? label : (label||'Sin encabezado')+' ['+letter+']'});
  }
  const result: PreparedSheet={columns,headers:columns.map(column=>column.key),rows:[],sourceRows:[],cellIssues:[]};
  for(let row=headerRow;row<=range.e.r;row++) {
    const values: ImportRow={}; const issues: Record<string,string>={}; let filled=false;
    for(const column of columns) {
      const cell=sheet[column.letter+(row+1)] as XLSX.CellObject|undefined;
      let value: unknown=cell?.v??'';
      if(cell?.f) { value=''; issues[column.key]='Fórmula no importada: reemplazala por un valor verificado.'; filled=true; }
      else if(cell?.t==='e') { value=''; issues[column.key]='La celda contiene un error de Excel.'; filled=true; }
      else if(cell?.t==='n' && typeof cell.z==='string' && /^0{2,}$/.test(cell.z)) value=XLSX.utils.format_cell(cell);
      if(value!=='' && value!==null && value!==undefined) filled=true;
      values[column.key]=value;
    }
    if (!filled) continue;
    result.rows.push(values); result.sourceRows.push(row+1); result.cellIssues.push(issues);
    if(result.rows.length>500) throw Error('La hoja tiene más de 500 registros. Dividila; no se recortarán filas.');
  }
  if (!result.rows.length) throw Error('No hay registros debajo de estos encabezados.');
  return result;
}
export function suggestColumns(columns: ImportColumn[], fields: ImportField[]) {
  const mapping: Record<string,string>={}; const ambiguous: string[]=[];
  for(const field of fields) {
    const aliases=[field.id,field.label??'',...field.aliases].map(normalizeHeader);
    const matches=columns.filter(column=>aliases.includes(normalizeHeader(column.label)));
    if(matches.length!==1) { if(matches.length) ambiguous.push(field.id); continue; }
    const column=matches[0];
    const shared=fields.filter(candidate=>[candidate.id,candidate.label??'',...candidate.aliases].map(normalizeHeader).includes(normalizeHeader(column.label))).length>1;
    if(shared || field.ambiguousAliases?.some(alias=>normalizeHeader(alias)===normalizeHeader(column.label))) ambiguous.push(field.id);
    else mapping[field.id]=column.key;
  }
  return {mapping,ambiguous};
}
export function importNumber(raw: unknown, format: NumberFormat): number {
  if(typeof raw==='number') { if(!Number.isFinite(raw)) throw Error('Número inválido'); return raw; }
  const text=String(raw??'').trim();
  const group=format==='argentina' ? '.' : ',';
  const decimal=format==='argentina' ? ',' : '.';
  const escapedGroup=group==='.'?'\\.':',';
  const escapedDecimal=decimal==='.'?'\\.':',';
  if(!new RegExp('^[+-]?(?:\\d+|\\d{1,3}(?:'+escapedGroup+'\\d{3})+)(?:'+escapedDecimal+'\\d+)?$').test(text)) throw Error('Número incompatible con el formato elegido');
  const value=Number(text.split(group).join('').replace(decimal,'.'));
  if(!Number.isFinite(value)) throw Error('Número inválido');
  return value;
}
export function importDate(raw: unknown): string {
  if(raw instanceof Date) return raw.toISOString().slice(0,10);
  const text=String(raw??'').trim();
  const local=text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso=local?local[3]+'-'+local[2].padStart(2,'0')+'-'+local[1].padStart(2,'0'):text;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw Error('Fecha inválida: usá DD/MM/AAAA o AAAA-MM-DD');
  const date=new Date(iso);
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==iso) throw Error('Fecha inválida');
  return iso;
}
export function mappedValue(row: ImportRow, column: string|undefined, kind: 'text'|'number'|'date', format: NumberFormat): string {
  const raw=column?row[column]:undefined;
  if(raw===undefined||raw===null||raw==='') return '';
  try { return kind==='number'?String(importNumber(raw,format)):kind==='date'?importDate(raw):String(raw).trim(); }
  catch(cause) { return '⚠ '+(cause instanceof Error?cause.message:'Valor inválido'); }
}
