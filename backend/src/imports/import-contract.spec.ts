import { ValidationPipe } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { ImportCamposDto, ImportLotesDto, ImportCampaniasDto, ImportHistoricalSiembrasDto } from './agricultural-import.dto';
import { LivestockLotsDto, LivestockWeightsDto, LivestockPregnanciesDto, LivestockControlsDto } from './livestock-import.controller';
import { ImportRainDto, ImportWorkDto, ImportEstimatedCostsDto, ImportRealCostsDto } from './operational-import.dto';
import { ImportarInsumosDto } from '../insumos/dto/insumos.dto';
import { ImportarMovimientosDto } from '../finanzas/dto/finanzas.dto';
import { ImportarOrdenesDto } from '../tambo/dto/tambo.dto';
import { ImportarGalponesAvicolasDto, ImportarRegistrosAvicolasDto } from '../avicola/dto/avicola.dto';
import { ImportarSiembrasDto, ImportarCosechasDto, ImportarAplicacionesDto } from '../siembras/dto/siembras.dto';
import { ImportarCultivosFrutihorticolasDto, ImportarCosechasFrutihorticolasDto } from '../frutihorticultura/dto/frutihorticultura.dto';
import { ImportarCuadrosYerbaDto, ImportarCosechasYerbaDto } from '../yerba/dto/yerba.dto';
import { ImportarTareasDto } from '../tareas/dto/tareas.dto';
import { ImportarMantenimientosDto, ImportarGastosMaquinariaDto } from '../maquinarias/dto/maquinarias.dto';

describe('Contratos reales del frontend contra la validación de producción',()=>{
  const frontend=resolve(__dirname,'../../../frontend');
  const cache=new Map<string,any>();
  let sent:{path:string;body:Record<string,unknown>};
  function load(path:string):any{
    const file=resolve(frontend,path);
    if(cache.has(file))return cache.get(file);
    const exports={};cache.set(file,exports);
    const output=transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ModuleKind.CommonJS,target:ScriptTarget.ES2022}}).outputText;
    runInNewContext(output,{exports,Date,console,Buffer,TextDecoder,TextEncoder,require:(name:string)=>{
      if(name==='./client')return {api:{post:async(path:string,body:Record<string,unknown>)=>{sent={path,body};return {data:{importados:1}};}}};
      if(name==='xlsx')return {};
      if(name.startsWith('.'))return load(resolve(dirname(file),name+'.ts'));
      throw new Error('Dependencia de contrato no prevista: '+name);
    }},{filename:file});
    return exports;
  }
  const {domainSpecs,prepareDomainRow}=load('src/lib/domainImport.ts');
  const {importGuides,templateRows}=load('src/config/imports.ts');
  const {importDomainRows}=load('src/api/domain-import.api.ts');
  const contracts={
    campos:ImportCamposDto,lotes:ImportLotesDto,campanias:ImportCampaniasDto,'siembras-historicas':ImportHistoricalSiembrasDto,
    'lotes-ganaderos':LivestockLotsDto,pesajes:LivestockWeightsDto,preneces:LivestockPregnanciesDto,'controles-ganaderos':LivestockControlsDto,
    lluvias:ImportRainDto,trabajos:ImportWorkDto,'costos-estimados':ImportEstimatedCostsDto,'costos-reales':ImportRealCostsDto,
    insumos:ImportarInsumosDto,finanzas:ImportarMovimientosDto,tambo:ImportarOrdenesDto,galpones:ImportarGalponesAvicolasDto,'registros-avicolas':ImportarRegistrosAvicolasDto,
    siembras:ImportarSiembrasDto,cosechas:ImportarCosechasDto,aplicaciones:ImportarAplicacionesDto,cultivos:ImportarCultivosFrutihorticolasDto,'cosechas-fruti':ImportarCosechasFrutihorticolasDto,
    cuadros:ImportarCuadrosYerbaDto,'cosechas-yerba':ImportarCosechasYerbaDto,tareas:ImportarTareasDto,mantenimientos:ImportarMantenimientosDto,'gastos-maquinaria':ImportarGastosMaquinariaDto,
  };
  const pipe=new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true});
  it('cubre todos los modos compartidos sin contratos huérfanos',()=>expect(Object.keys(contracts).sort()).toEqual(Object.keys(domainSpecs).sort()));
  for(const [mode,metatype]of Object.entries(contracts))it('la plantilla '+mode+' llega al DTO sin propiedades desconocidas',async()=>{
    const guide=importGuides.find((item:any)=>item.id===mode);
    const row=Object.fromEntries(Object.entries(templateRows(guide)[0]).map(([key,value])=>[key,String(value)]));
    const choices:Record<string,any[]>={};
    for(const field of domainSpecs[mode].fields.filter((item:any)=>item.relation))choices[field.id]=[{id:1,nombre:row[field.id]||'Destino',parentId:1,resourceType:row.recursoTipo,unit:row.unidad}];
    if(mode==='cosechas'||mode==='aplicaciones')choices.siembra=[{id:1,nombre:'Siembra de ejemplo',aliases:[row.lote,row.cultivo],parentName:row.campo,date:row.fechaSiembra||'2026-01-01'}];
    const payload=prepareDomainRow(mode,row,{choices});
    await importDomainRows(mode,[payload],'31a8c393-a48a-4bb5-b3db-f931ad27b398',1);
    expect(sent.path.startsWith('/')).toBe(true);
    await expect(pipe.transform(sent.body,{type:'body',metatype})).resolves.toBeInstanceOf(metatype);
    await expect(pipe.transform({...sent.body,usuarioId:99},{type:'body',metatype})).rejects.toThrow();
  });
});
