export function Logo({ size = 'md', className = '' }) {
  const sizes = {
    sm: { box: 'w-8 h-8', svg: 'w-4 h-4', text: 'text-base', bd: 'text-[9px]' },
    md: { box: 'w-9 h-9', svg: 'w-5 h-5', text: 'text-lg',  bd: 'text-[10px]' },
    lg: { box: 'w-12 h-12', svg: 'w-7 h-7', text: 'text-2xl', bd: 'text-xs' },
  }[size];
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className={`${sizes.box} bg-red-500 rounded-xl grid place-items-center text-white shadow-lg shadow-red-500/40`}>
        <svg className={sizes.svg} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="10" r="6"/>
          <path d="M14.7 14.7L20 20"/>
          <circle cx="10" cy="10" r="1.6" stroke="none" fill="currentColor"/>
        </svg>
      </div>
      <span className={`en font-bold ${sizes.text} text-slate-800 tracking-tight`}>
        ClientFinder<span className={`inline-block px-1.5 py-0.5 bg-red-50 text-red-600 ${sizes.bd} font-extrabold rounded ml-0.5 align-top`}>BD</span>
      </span>
    </div>
  );
}
