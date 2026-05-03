import { useState, useMemo } from 'react';

const bnDigits = (s) => String(s).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const bnFormat = (n) => bnDigits(Number(n).toLocaleString('en-IN'));
const bnMoney = (n) => {
  if (n >= 10000000) return (n / 10000000).toFixed(2).replace(/\.?0+$/, '') + ' কোটি';
  if (n >= 100000)   return (n / 100000).toFixed(2).replace(/\.?0+$/, '') + ' লাখ';
  if (n >= 1000)     return (n / 1000).toFixed(0) + ' হাজার';
  return String(n);
};

const PRESETS = [
  { label: '১ লাখ', value: 100000 },
  { label: '৫ লাখ', value: 500000 },
  { label: '১০ লাখ', value: 1000000 },
];

export function RoiCalculator() {
  // Realistic defaults: 500k emails × 1.5% reply × 10% convert × ৳3,000 = ৳22,500.
  // (No more "every reply becomes a client at ৳65k each" fantasy.)
  const [emails, setEmails] = useState(500000);
  const [reply, setReply] = useState(15);   // 1.5%
  const [conv, setConv] = useState(10);
  const [deal, setDeal] = useState(3000);

  const replyPct = reply / 10;
  const total = useMemo(
    () => Math.round(emails * (replyPct / 100) * (conv / 100) * deal),
    [emails, replyPct, conv, deal]
  );

  return (
    <section id="calculator" className="py-20 bg-gradient-to-b from-slate-50 to-white">
      <div className="max-w-6xl mx-auto px-5">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-50 text-red-500 rounded-full text-xs en font-bold tracking-widest uppercase mb-4">● ROI Calculator</span>
          <h2 className="text-3xl md:text-5xl font-bold leading-tight tracking-tight mb-3">
            ৫০ হাজার ইমেইল = <span className="text-red-500">২৫ লাখ টাকার</span> deal
          </h2>
          <p className="text-slate-600">নিচের slider গুলো adjust করে আপনার সম্ভাব্য আয় দেখুন।</p>
        </div>

        <div className="card overflow-hidden shadow-2xl shadow-slate-300/40">
          <div className="grid md:grid-cols-2">
            <div className="p-8 border-b md:border-b-0 md:border-r border-slate-200">
              <h3 className="en font-bold text-lg mb-1">আপনার ইনপুট</h3>
              <p className="text-sm text-slate-500 mb-6">নিজের অনুমান অনুযায়ী values পরিবর্তন করুন</p>

              <div className="mb-6">
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-700">কতগুলো ইমেইল পাঠাবেন?</span>
                  <span className="en font-extrabold text-red-500">{bnFormat(emails)}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map(p => (
                    <button key={p.value} onClick={() => setEmails(p.value)}
                      className={`px-3 py-1.5 rounded-lg en text-xs font-bold border transition
                        ${emails === p.value
                          ? 'bg-red-500 text-white border-red-500'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-red-500 hover:text-red-500'}`}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <Slider label="Reply Rate" suffix="%" displayVal={(reply/10).toFixed(1).replace(/\.0$/,'')} min={5} max={50} step={1} value={reply} onChange={setReply} marks={['0.5%', '1%', '2.5%', '5%']} />
              <Slider label="Reply থেকে Client হবার হার" suffix="%" displayVal={String(conv)} min={10} max={100} step={5} value={conv} onChange={setConv} marks={['10%', '50%', '100%']} />
              <Slider label="প্রতি Client এ গড় deal value" suffix=" টাকা" displayVal={bnFormat(deal)} min={500} max={50000} step={500} value={deal} onChange={setDeal} marks={['৫০০', '৫,০০০', '২৫,০০০', '৫০,০০০']} />
            </div>

            <div className="p-8 bg-slate-800 text-white relative overflow-hidden">
              <div className="absolute inset-0 opacity-50" style={{ background: 'radial-gradient(circle at 80% 0%, rgba(211,47,47,0.25) 0%, transparent 50%)' }}/>
              <div className="relative">
                <h3 className="en font-bold text-lg mb-1">সম্ভাব্য আয়</h3>
                <p className="text-sm text-white/65 mb-5">নিচের সমীকরণ আপনার ইনপুট অনুযায়ী আপডেট হবে</p>

                <div className="bg-white/5 border border-dashed border-white/15 rounded-xl p-4 mb-5 flex flex-wrap items-center gap-2 en">
                  <Eq value={bnFormat(emails)} sub="ইমেইল"/>
                  <span className="text-yellow-400 font-bold">×</span>
                  <Eq value={bnDigits(replyPct.toFixed(1).replace(/\.0$/,''))+'%'} sub="reply"/>
                  <span className="text-yellow-400 font-bold">×</span>
                  <Eq value={bnDigits(String(conv))+'%'} sub="convert"/>
                  <span className="text-yellow-400 font-bold">×</span>
                  <Eq value={bnFormat(deal)+' টাকা'} sub="per deal"/>
                </div>

                <div className="bg-gradient-to-br from-red-500 to-red-700 rounded-2xl p-6 text-center mb-4 shadow-2xl shadow-red-700/40">
                  <div className="text-sm font-semibold text-white/85 mb-1">আপনার সম্ভাব্য আয়</div>
                  <div className="font-extrabold tracking-tight leading-none">
                    <span className="en text-5xl">{bnMoney(total)}</span> <span className="text-3xl text-white/80">টাকা</span>
                  </div>
                  <div className="font-bn text-yellow-300 font-semibold mt-2">{bnFormat(total)} টাকা</div>
                </div>

                <a href="#pricing" className="block text-center w-full bg-yellow-500 hover:bg-yellow-400 text-slate-800 font-bold py-4 rounded-xl transition">
                  ৪৯৯ টাকায় শুরু করুন →
                </a>
                <p className="text-[11px] text-white/50 text-center mt-3">* hypothetical calculation — actual results depend on outreach quality।</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Slider({ label, prefix='', suffix='', displayVal, min, max, step, value, onChange, marks }) {
  // Compute fill % so the track shows a visible red gradient from 0 → thumb.
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="mb-6">
      <div className="flex justify-between mb-2">
        <span className="text-sm font-semibold text-slate-700">{label}</span>
        <span className="en font-extrabold text-red-500">{prefix}{displayVal}{suffix}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseInt(e.target.value))}
        style={{
          background: `linear-gradient(to right, #ef4444 0%, #ef4444 ${pct}%, #f1f5f9 ${pct}%, #f1f5f9 100%)`,
        }}
        className="w-full h-2 rounded-full appearance-none cursor-pointer transition-colors
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6
          [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-red-500
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-lg
          [&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:transition-transform
          [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:bg-white
          [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-red-500 [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:cursor-pointer"/>
      <div className="flex justify-between mt-1 font-mono text-[10px] text-slate-400">
        {marks.map(m => <span key={m}>{m}</span>)}
      </div>
    </div>
  );
}

function Eq({ value, sub }) {
  return (
    <div className="bg-white/10 px-2.5 py-1.5 rounded-md font-bold text-sm">
      {value}
      <em className="block text-[10px] text-yellow-400 not-italic mt-0.5 font-semibold">{sub}</em>
    </div>
  );
}
