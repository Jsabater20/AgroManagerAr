import type { ImportGuide } from '../config/imports';
import { templateRows } from '../config/imports';

export async function downloadImportTemplate(guide:ImportGuide,format:'xlsx'|'csv') {
  const XLSX=await import('xlsx');
  const book=XLSX.utils.book_new();
  const sheet=XLSX.utils.json_to_sheet(templateRows(guide));
  sheet['!cols']=Object.keys(templateRows(guide)[0]).map(()=>({wch:25}));
  XLSX.utils.book_append_sheet(book,sheet,'Datos');
  if(format==='xlsx')XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['GUÍA — '+guide.title],['La fila es un ejemplo: reemplazala por tus datos.'],[guide.note],
    ['Columnas opcionales: '+guide.optional.join(', ')],
    ['Fechas: DD/MM/AAAA o AAAA-MM-DD. Revisá el formato de números al importar.'],
    ['También podés usar tu propia planilla. Elegí la hoja Datos, no la hoja Ayuda.'],
  ]),'Ayuda');
  XLSX.writeFile(book,'agromanager-'+guide.id+'.'+format,{bookType:format});
}
