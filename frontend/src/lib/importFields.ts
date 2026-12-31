import type { ImportField } from './flexibleImport';

export type AnimalImportKey = 'nombre' | 'caravana' | 'especie' | 'sexo' | 'categoria' | 'peso' | 'fechaNacimiento' | 'observaciones' | 'lote';
export const animalImportFields: Array<ImportField & { id: AnimalImportKey; label: string }> = [
  { id: 'nombre', label: 'Nombre (opcional con caravana)', aliases: ['nombre', 'animal'], ambiguousAliases: ['identificacion','id'] },
  { id: 'caravana', label: 'Caravana', aliases: ['caravana', 'arete', 'chapeta', 'crotal', 'rp','identificacion'], ambiguousAliases: ['rp','identificacion'] },
  { id: 'especie', label: 'Especie', aliases: ['especie', 'tipo de animal'] },
  { id: 'sexo', label: 'Sexo', aliases: ['sexo', 'genero'] },
  { id: 'categoria', label: 'Categoría', aliases: ['categoria', 'clase'] },
  { id: 'peso', label: 'Peso (kg)', aliases: ['peso', 'peso kg', 'kg','peso vivo','pv'] },
  { id: 'fechaNacimiento', label: 'Fecha de nacimiento', aliases: ['fecha de nacimiento', 'nacimiento', 'fecha nac'] },
  { id: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'notas', 'comentarios'] },
  { id: 'lote', label: 'Rodeo / lote', aliases: ['rodeo', 'lote ganadero', 'lote', 'grupo'] },
];

export type MaquinariaImportKey = 'nombre'|'tipo'|'marca'|'modelo'|'anio'|'patente'|'estado'|'horasUso'|'seguroVencimiento'|'vtvVencimiento'|'observaciones'|'campo';
export const maquinariaImportFields: Array<ImportField & { id: MaquinariaImportKey; label: string; kind?: 'number'|'date'; required?: boolean }> = [
  { id:'nombre',label:'Nombre',aliases:['nombre','equipo','maquinaria'],required:true },
  { id:'tipo',label:'Tipo',aliases:['tipo','categoria'],ambiguousAliases:['categoria'],required:true },
  { id:'marca',label:'Marca',aliases:['marca'] },{ id:'modelo',label:'Modelo',aliases:['modelo'] },
  { id:'anio',label:'Año',aliases:['anio','año'],kind:'number' },
  { id:'patente',label:'Patente / dominio',aliases:['patente','dominio'] },
  { id:'estado',label:'Estado',aliases:['estado'] },
  { id:'horasUso',label:'Horas de uso',aliases:['horas uso','horometro','horómetro','horas'],kind:'number' },
  { id:'seguroVencimiento',label:'Vencimiento del seguro',aliases:['seguro vencimiento','vencimiento seguro'],kind:'date' },
  { id:'vtvVencimiento',label:'Vencimiento VTV',aliases:['vtv vencimiento','vencimiento vtv'],kind:'date' },
  { id:'observaciones',label:'Observaciones',aliases:['observaciones','notas','comentarios'] },
  { id:'campo',label:'Campo',aliases:['campo'] },
];
