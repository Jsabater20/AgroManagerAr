export function ultimoDiaDeRegistro(finExclusivo:string){
  return new Intl.DateTimeFormat('es-AR',{
    day:'numeric',month:'long',year:'numeric',timeZone:'America/Argentina/Buenos_Aires',
  }).format(new Date(new Date(finExclusivo).getTime()-1));
}
