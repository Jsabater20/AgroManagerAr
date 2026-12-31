import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LivestockImportController, LivestockControlsDto, LivestockPregnanciesDto } from './livestock-import.controller';
describe('Importación de registros ganaderos',()=>{
  const tx={animal:{findMany:jest.fn(),update:jest.fn()},loteGanadero:{findMany:jest.fn(),update:jest.fn()},registroPeso:{findMany:jest.fn(),create:jest.fn()},prenez:{findMany:jest.fn(),create:jest.fn()},registroLoteGanadero:{findMany:jest.fn(),create:jest.fn()}};
  const requests={run:jest.fn()};const access={requireModule:jest.fn()};const ganado={crearLote:jest.fn()};
  const controller=new LivestockImportController(requests as never,access as never,ganado as never);
  const req={user:{id:1},organizacionId:3};const key='31a8c393-a48a-4bb5-b3db-f931ad27b398';
  beforeEach(()=>{jest.resetAllMocks();requests.run.mockImplementation(async(_org,_user,_mode,_key,_dto,execute)=>execute(tx));access.requireModule.mockResolvedValue({esOwner:true});tx.animal.findMany.mockResolvedValue([{id:7,sexo:'HEMBRA',especie:'BOVINO',fechaNacimiento:new Date('2020-01-01')}]);tx.loteGanadero.findMany.mockResolvedValue([{id:8,nombre:'Rodeo',fechaIngreso:new Date('2025-01-01'),fechaEgreso:new Date('2025-12-01')}]);tx.registroPeso.findMany.mockResolvedValue([]);tx.prenez.findMany.mockResolvedValue([]);tx.registroLoteGanadero.findMany.mockResolvedValue([]);});
  it('no recupera ni ejecuta confirmaciones sin permiso de owner',async()=>{
    access.requireModule.mockResolvedValue({esOwner:false});await expect(controller.weights(req,{idempotencyKey:key,registros:[{animalId:7,peso:300,fecha:'2025-02-01'}]})).rejects.toThrow('owner');expect(requests.run).not.toHaveBeenCalled();
  });
  it('importa pesajes sin reemplazar el peso actual',async()=>{
    await controller.weights(req,{idempotencyKey:key,registros:[{animalId:7,peso:300,fecha:'2025-02-01'}]});expect(tx.registroPeso.create).toHaveBeenCalledTimes(1);expect(tx.animal.update).not.toHaveBeenCalled();
    expect(tx.animal.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{id:{in:[7]},organizacionId:3}}));
  });
  it('bloquea animales de otra organización',async()=>{tx.animal.findMany.mockResolvedValue([]);await expect(controller.weights(req,{idempotencyKey:key,registros:[{animalId:99,peso:300,fecha:'2025-02-01'}]})).rejects.toThrow('establecimiento');expect(tx.registroPeso.create).not.toHaveBeenCalled();});
  it('rechaza duplicados por animal y día aunque cambie la hora',async()=>{tx.registroPeso.findMany.mockResolvedValue([{animalId:7,fecha:new Date('2025-02-01T15:00:00Z')}]);await expect(controller.weights(req,{idempotencyKey:key,registros:[{animalId:7,peso:300,fecha:'2025-02-01'}]})).rejects.toThrow('repetidos');});
  it('no acepta pesajes anteriores al nacimiento',async()=>{await expect(controller.weights(req,{idempotencyKey:key,registros:[{animalId:7,peso:300,fecha:'2019-01-01'}]})).rejects.toThrow('período');});
  it('rechaza una segunda preñez en curso',async()=>{tx.prenez.findMany.mockResolvedValue([{animalId:7,fechaInicio:new Date('2025-01-01'),estado:'EN_CURSO'}]);await expect(controller.pregnancies(req,{idempotencyKey:key,registros:[{animalId:7,fechaInicio:'2025-02-01',fechaEstimadaParto:'2025-12-01',estado:'EN_CURSO'}]})).rejects.toThrow('en curso');expect(tx.prenez.create).not.toHaveBeenCalled();});
  it('no permite gestaciones en machos o aves',async()=>{tx.animal.findMany.mockResolvedValue([{id:7,sexo:'MACHO',especie:'BOVINO'}]);await expect(controller.pregnancies(req,{idempotencyKey:key,registros:[{animalId:7,fechaInicio:'2025-02-01',fechaEstimadaParto:'2025-12-01',estado:'COMPLETADA'}]})).rejects.toThrow('hembras');});
  it('importa controles históricos sin cambiar el lote actual',async()=>{await controller.controls(req,{idempotencyKey:key,registros:[{loteGanaderoId:8,fecha:'2025-02-01',cantidadActual:30,alimentoKg:0,bajas:0}]});expect(tx.registroLoteGanadero.create).toHaveBeenCalledTimes(1);expect(tx.loteGanadero.update).not.toHaveBeenCalled();});
  it('no convierte alimento o bajas desconocidos en ceros',async()=>{await expect(controller.controls(req,{idempotencyKey:key,registros:[{loteGanaderoId:8,fecha:'2025-02-01',cantidadActual:30}]})).rejects.toThrow('Indicá');expect(tx.registroLoteGanadero.create).not.toHaveBeenCalled();});
  it('rechaza controles posteriores al egreso del lote',async()=>{await expect(controller.controls(req,{idempotencyKey:key,registros:[{loteGanaderoId:8,fecha:'2025-12-15',cantidadActual:30,alimentoKg:0,bajas:0}]})).rejects.toThrow('período');});
  it('valida identificaciones y estados en los DTOs',async()=>{expect((await validate(plainToInstance(LivestockControlsDto,{registros:[{loteGanaderoId:-1,fecha:'2025-02-01',cantidadActual:3}]}))).length).toBeGreaterThan(0);expect((await validate(plainToInstance(LivestockPregnanciesDto,{registros:[{animalId:7,fechaInicio:'2025-01-01',fechaEstimadaParto:'2025-12-01',estado:'OTRO'}]}))).length).toBeGreaterThan(0);});
});
