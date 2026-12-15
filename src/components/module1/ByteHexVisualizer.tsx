import { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Binary } from 'lucide-react';

interface CharMapping {
  charIndex: number;
  displayChar: string;
  codePoint: string;
  bytes: {
    byteIndex: number;
    decimal: number;
    hex: string;
    binary: string;
    leftNibbleHex: string;
    leftNibbleBin: string;
    rightNibbleHex: string;
    rightNibbleBin: string;
  }[];
}

const QUICK_SAMPLES = [
  { label: 'Kirim 1 BTC', value: 'Kirim 1 BTC' },
  { label: 'Satoshi', value: 'Satoshi' },
  { label: 'Simbol ₿ (Multi-byte)', value: '₿ 100' },
  { label: 'Angka 0–9', value: '0129' },
];

export function ByteHexVisualizer() {
  const [text, setText] = useState<string>('Kirim 1 BTC');
  const [selectedByteGlobalIdx, setSelectedByteGlobalIdx] = useState<number>(0);

  const mappings = useMemo<CharMapping[]>(() => {
    const encoder = new TextEncoder();
    const chars = Array.from(text);
    let globalByteCounter = 0;

    return chars.map((ch, idx) => {
      const encoded = encoder.encode(ch);
      const cp = ch.codePointAt(0) ?? 0;
      const bytes = Array.from(encoded).map((b) => {
        const hex = b.toString(16).padStart(2, '0');
        const binary = b.toString(2).padStart(8, '0');
        const item = {
          byteIndex: globalByteCounter,
          decimal: b,
          hex,
          binary,
          leftNibbleHex: hex[0],
          leftNibbleBin: binary.slice(0, 4),
          rightNibbleHex: hex[1],
          rightNibbleBin: binary.slice(4, 8),
        };
        globalByteCounter += 1;
        return item;
      });

      return {
        charIndex: idx,
        displayChar: ch === ' ' ? 'Spasi' : ch,
        codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
        bytes,
      };
    });
  }, [text]);

  const allBytes = useMemo(() => mappings.flatMap((m) => m.bytes), [mappings]);
  const safeSelectedIdx =
    allBytes.length === 0 ? -1 : Math.min(selectedByteGlobalIdx, allBytes.length - 1);
  const selectedByte = safeSelectedIdx >= 0 ? allBytes[safeSelectedIdx] : null;

  const fullHexSpaced = allBytes.map((b) => b.hex).join(' ');
  const fullHexCompact = allBytes.map((b) => b.hex).join('');

  return (
    <section
      aria-labelledby="byte-hex-heading"
      className="border-b border-slate-200 bg-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-sky-800">
              <Binary className="h-4 w-4" aria-hidden="true" />
              <span>Alat Bantu Pemahaman · Representasi Data Mentah</span>
            </div>
            <h2
              id="byte-hex-heading"
              className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
            >
              Bagaimana Teks Diubah Menjadi Byte dan Hex?
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              Fungsi hash tidak membaca huruf seperti manusia—ia hanya membaca deretan angka{' '}
              <strong>byte</strong>. Ketik teks apa saja di bawah ini untuk melihat langsung
              perubahannya menjadi biner (8 bit) dan hex (2 karakter).
            </p>
          </div>
        </div>

        {/* Input dan Sample Buttons */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="byte-visualizer-input" className="text-sm font-semibold text-slate-900">
              Ketik Teks untuk Dipecah per Karakter:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setText(sample.value);
                    setSelectedByteGlobalIdx(0);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    text === sample.value
                      ? 'border-sky-700 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <input
            id="byte-visualizer-input"
            type="text"
            value={text}
            maxLength={48}
            onChange={(e) => {
              setText(e.target.value);
              setSelectedByteGlobalIdx(0);
            }}
            placeholder="Ketik maksimal 48 karakter..."
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/20"
          />

          {/* Summary Bar */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
            <span>
              Jumlah karakter:{' '}
              <strong className="font-mono text-slate-900">{Array.from(text).length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Total ukuran:{' '}
              <strong className="font-mono text-slate-900">
                {allBytes.length} byte ({allBytes.length * 8} bit)
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Panjang teks hex:{' '}
              <strong className="font-mono text-slate-900">{fullHexCompact.length} karakter</strong>
            </span>
          </div>
        </div>

        {/* Character -> Byte -> Hex Grid */}
        {mappings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            Ketik minimal satu huruf atau simbol di atas untuk melihat rincian byte dan hex-nya.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {mappings.map((item) => (
                <div
                  key={item.charIndex}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between"
                >
                  {/* Karakter */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-mono text-base font-bold text-slate-900">
                      {item.displayChar === 'Spasi' ? (
                        <span className="text-xs font-sans font-medium text-slate-500">
                          [Spasi]
                        </span>
                      ) : (
                        item.displayChar
                      )}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{item.codePoint}</span>
                  </div>

                  {/* Byte & Hex List (1 byte for ASCII, 2-4 bytes for UTF-8 symbols like ₿) */}
                  <div className="mt-2.5 space-y-1.5">
                    {item.bytes.map((b) => {
                      const isSelected = b.byteIndex === safeSelectedIdx;
                      return (
                        <button
                          key={b.byteIndex}
                          type="button"
                          onClick={() => setSelectedByteGlobalIdx(b.byteIndex)}
                          className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-amber-600 bg-amber-50/70'
                              : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-[10px] text-slate-500">Desimal {b.decimal}</span>
                            <span className="font-mono text-sm font-bold text-amber-900">
                              0x{b.hex}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-slate-600 tabular-nums">
                            {b.leftNibbleBin} {b.rightNibbleBin}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive 1-Byte Deep Breakdown: Why 8 bit = 2 Hex characters */}
            {selectedByte && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 rounded-xl border border-slate-200 bg-slate-50 p-5">
                <div className="lg:col-span-7 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Bedah Byte ke-{selectedByte.byteIndex + 1} (Kenapa 1 Byte = 2 Karakter Hex?)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Setiap 1 byte terdiri dari <strong>8 bit</strong>. Komputer memecahnya menjadi
                    dua kelompok berisi 4 bit (kiri dan kanan). Masing-masing kelompok 4 bit punya
                    16 kemungkinan (0 sampai 15), yang ditulis memakai satu simbol hex (
                    <code className="font-mono">0–9</code> dan <code className="font-mono">a–f</code>
                    ).
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {/* Left 4 bits */}
                    <div className="rounded-lg border border-sky-200 bg-white px-4 py-2.5 text-center">
                      <div className="text-[10px] text-slate-500">4 Bit Kiri</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-sky-900 tabular-nums">
                        {selectedByte.leftNibbleBin}
                      </div>
                      <ArrowDown className="mx-auto my-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <div className="font-mono text-base font-bold text-sky-800">
                        {selectedByte.leftNibbleHex}
                      </div>
                    </div>

                    <span className="font-mono text-slate-400 font-bold">+</span>

                    {/* Right 4 bits */}
                    <div className="rounded-lg border border-emerald-200 bg-white px-4 py-2.5 text-center">
                      <div className="text-[10px] text-slate-500">4 Bit Kanan</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-900 tabular-nums">
                        {selectedByte.rightNibbleBin}
                      </div>
                      <ArrowDown className="mx-auto my-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <div className="font-mono text-base font-bold text-emerald-800">
                        {selectedByte.rightNibbleHex}
                      </div>
                    </div>

                    <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />

                    {/* Combined byte */}
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-center">
                      <div className="text-[10px] text-amber-900">1 Byte (Hex)</div>
                      <div className="mt-1 font-mono text-xl font-bold text-amber-900">
                        {selectedByte.hex}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-600">
                        Desimal: {selectedByte.decimal}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Combined Raw Output */}
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Deretan Byte Gabungan (Siap Masuk ke SHA-256)
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Dipisah spasi per byte agar mudah dibaca:
                    </p>
                    <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs break-all text-slate-900">
                      {fullHexSpaced}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      Format hex mentah gabungan (sama seperti mode &ldquo;Data Mentah Hex&rdquo; di
                      simulator):
                    </p>
                    <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs break-all text-sky-900">
                      {fullHexCompact}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
