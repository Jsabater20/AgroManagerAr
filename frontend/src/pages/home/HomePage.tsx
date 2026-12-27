import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ClipboardList, Coins, MapPin, Sprout } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import { PromocionLanzamientoBanner } from '../../components/promociones/PromocionLanzamientoBanner';

const steps = [
  { icon: MapPin, title: 'Ubicá tu campo', text: 'Creá tu establecimiento y separalo en lotes. Un lote es un sector del campo que querés seguir por separado.', example: 'Campo La Esperanza', detail: 'Lote Norte · Lote Sur' },
  { icon: ClipboardList, title: 'Organizá el trabajo', text: 'Anotá qué hay que hacer, dónde y para cuándo. Actualizá el estado a medida que el trabajo avanza.', example: 'Revisar el alambrado', detail: 'Pendiente → En curso → Completada' },
  { icon: Coins, title: 'Llevá tus números', text: 'Registrá los ingresos y gastos. Cuando necesites más detalle, consultá los informes de tu actividad.', example: 'Ingresos y gastos', detail: 'Fecha · Concepto · Importe' },
];

const faqs = [
  { question: '¿Por dónde empiezo?', answer: 'Creá una cuenta, registrá tu primer campo y anotá una tarea. Después podés sumar los datos de tu actividad. Cada sección tiene una guía con tres pasos que podés abrir cuando necesites ayuda.' },
  { question: '¿Tengo que cargar todo de una vez?', answer: 'No. Empezá con lo que usás hoy. Podés agregar lotes, producción, insumos, máquinas y otras personas más adelante.' },
  { question: '¿Sirve si ya trabajo con Google Earth?', answer: 'Sí. Podés guardar las coordenadas de tu campo, abrir esa ubicación en Google Earth y descargar un archivo KML con el marcador. El archivo señala la ubicación; no dibuja automáticamente los límites del campo.' },
  { question: '¿Puedo probar antes de registrarme?', answer: 'Sí. La demo personal permite recorrer la plataforma antes de crear tu propia cuenta. También hay una demo para conocer la gestión de empresas.' },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />
      <main>
        <section className="relative overflow-hidden bg-emerald-950 text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-48 h-[650px] w-[650px] rounded-full border border-emerald-300/10 bg-emerald-800/20" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300"><Sprout size={16} aria-hidden="true" />Hecho para el campo argentino</p>
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Tu campo organizado.<br /><span className="text-emerald-300">Sin complicarte.</span></h1>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-emerald-50/80 sm:text-lg">Anotá las tareas, ubicá tus campos y llevá los números en un solo lugar. Empezá con lo que necesitás hoy; sumá el resto a tu ritmo.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link to="/register" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 py-3.5 font-bold text-[#052e16] transition hover:bg-emerald-300">Crear cuenta gratis<ArrowRight size={17} aria-hidden="true" /></Link><Link to="/demo" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10">Probar la demo</Link></div>
              <p className="mt-4 text-sm text-emerald-100/70">Plan gratuito disponible. Sin tarjeta de crédito.</p>
              <a href="#como-funciona" className="mt-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-200 underline decoration-emerald-500/50 underline-offset-4">Mirá cómo empezar<ChevronDown size={15} aria-hidden="true" /></a>
            </div>
            <div className="rounded-[1.75rem] border border-white/15 bg-white/5 p-3 shadow-2xl sm:p-4">
              <div className="overflow-hidden rounded-2xl bg-[#f4f7f4] text-slate-900 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4"><span className="inline-flex items-center gap-2 text-sm font-bold"><Sprout size={17} className="text-emerald-700" />AgroManager</span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Tu inicio</span></div>
                <div className="space-y-4 p-5 sm:p-6"><div><p className="text-xs text-slate-500">Un lugar para saber</p><p className="mt-1 text-xl font-bold">Qué sigue en tu campo.</p></div>
                  <div className="relative overflow-hidden rounded-xl bg-emerald-100 p-4"><div aria-hidden="true" className="absolute -right-2 top-1 h-24 w-32 rotate-12 rounded-2xl border-[10px] border-white/50" /><span className="relative flex items-center gap-2 text-sm font-bold text-emerald-900"><MapPin size={17} />La Esperanza</span><p className="relative mt-1 text-xs text-emerald-800">Tus campos y lotes, a mano.</p></div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Próximas tareas</p>{[{ task: 'Revisar el alambrado', when: 'Hoy' }, { task: 'Controlar los insumos', when: 'Mañana' }].map(({ task, when }) => <div key={task} className="flex items-center gap-3 border-t border-slate-100 py-3 first:border-0"><span className="h-4 w-4 shrink-0 rounded border border-slate-300" aria-hidden="true" /><span className="flex-1 text-sm font-medium">{task}</span><span className="text-xs font-semibold text-emerald-700">{when}</span></div>)}</div>
                  <p className="text-center text-[11px] text-slate-500">Ejemplo ilustrativo. Tus datos aparecen al registrarlos.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-24 px-5 py-16 sm:px-6 sm:py-20" aria-labelledby="home-how-title">
          <div className="mx-auto max-w-6xl"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">Empezar es más simple de lo que parece</p><h2 id="home-how-title" className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Tres pasos. Un campo más ordenado.</h2><p className="mt-4 text-base leading-relaxed text-gray-600">No necesitás aprender todas las herramientas para empezar a usarlas.</p></div>
            <ol className="mt-9 grid gap-5 md:grid-cols-3">{steps.map(({ icon: Icon, title, text, example, detail }, index) => <li key={title} className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon size={23} aria-hidden="true" /></span><span className="text-sm font-semibold text-gray-400">Paso 0{index + 1}</span></div><h3 className="text-lg font-bold text-gray-900">{title}</h3><p className="mt-3 flex-1 text-sm leading-relaxed text-gray-600">{text}</p><div className="mt-6 rounded-xl border border-gray-100 bg-gray-50 p-4"><p className="text-xs font-bold text-gray-800">{example}</p><p className="mt-1 text-xs leading-relaxed text-gray-500">{detail}</p></div></li>)}</ol>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-emerald-50 px-5 py-4"><p className="text-sm leading-relaxed text-emerald-900"><strong>Una ayuda en cada sección.</strong> Abrí “¿Cómo uso esta sección?” para ver el paso a paso.</p><Link to="/funcionalidades" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-800">Conocer las herramientas<ArrowRight size={15} aria-hidden="true" /></Link></div>
          </div>
        </section>

        <section className="border-y border-gray-200 bg-gray-50 px-5 py-14 sm:px-6" aria-labelledby="home-activity-title"><div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">A la medida de tu actividad</p><h2 id="home-activity-title" className="mt-3 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Usá lo que te sirve. El resto, cuando lo necesites.</h2><p className="mt-4 text-sm leading-relaxed text-gray-600">Agricultura, ganadería, tambo, avícola, frutas, hortalizas y yerba mate. Las herramientas están agrupadas para que encuentres lo tuyo con facilidad.</p></div><Link to="/funcionalidades#actividades" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-700 px-5 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-50">Ver mi actividad<ArrowRight size={16} aria-hidden="true" /></Link></div></section>

        <section className="px-5 py-16 sm:px-6 sm:py-20" aria-labelledby="home-plans-title"><div className="mx-auto max-w-6xl"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">Empezá a tu ritmo</p><h2 id="home-plans-title" className="mt-3 text-3xl font-bold tracking-tight text-gray-900">Un plan para cada etapa.</h2></div><Link to="/planes" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-700">Comparar precios y límites<ArrowRight size={15} aria-hidden="true" /></Link></div><div className="mt-8 grid gap-4 md:grid-cols-3">{[
          { title: 'Gratis', text: 'Para dar los primeros pasos y organizar lo básico de tu campo.', to: '/register', action: 'Crear cuenta gratis', icon: Sprout },
          { title: 'Pro', text: 'Para ampliar tu operación y acceder a más herramientas de seguimiento.', to: '/planes', action: 'Conocer Pro', icon: ClipboardList },
          { title: 'Empresas', text: 'Para coordinar varios establecimientos y sus equipos.', to: '/para-empresas', action: 'Conocer el plan Empresa', icon: MapPin },
        ].map(({ title, text, to, action, icon: Icon }) => <article key={title} className="flex flex-col rounded-2xl border border-gray-200 p-6"><Icon size={22} className="text-emerald-700" aria-hidden="true" /><h3 className="mt-4 text-xl font-bold text-gray-900">{title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">{text}</p><Link to={to} className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-700">{action}<ArrowRight size={15} aria-hidden="true" /></Link></article>)}</div></div></section>

        <PromocionLanzamientoBanner />

        <section className="px-5 py-16 sm:px-6" aria-labelledby="home-faq-title"><div className="mx-auto max-w-3xl"><h2 id="home-faq-title" className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Antes de empezar, despejá tus dudas.</h2><div className="mt-7 divide-y divide-gray-200">{faqs.map(({ question, answer }) => <details key={question} className="group py-4"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-gray-900">{question}<ChevronDown size={18} className="shrink-0 text-emerald-700 transition group-open:rotate-180" aria-hidden="true" /></summary><p className="max-w-2xl pb-2 pt-3 text-sm leading-relaxed text-gray-600">{answer}</p></details>)}</div></div></section>

        <section className="bg-emerald-950 px-5 py-14 text-white sm:px-6"><div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center"><div><p className="flex items-center gap-2 text-sm font-medium text-emerald-300"><Check size={17} aria-hidden="true" />Un campo y una tarea son un buen comienzo.</p><h2 className="mt-3 text-2xl font-bold sm:text-3xl">El próximo paso es tuyo.</h2></div><Link to="/register" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 font-bold text-[#052e16] hover:bg-emerald-300">Empezar gratis<ArrowRight size={17} aria-hidden="true" /></Link></div></section>
      </main>
      <PublicFooter />
    </div>
  );
}
