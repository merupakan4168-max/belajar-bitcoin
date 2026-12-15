import { useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { MODULE5_QUIZ } from '../../data/module5Content';

interface QuizSectionM5Props {
  savedAnswers: Record<string, number>;
  onSaveAnswers: (answers: Record<string, number>) => void;
}

export function QuizSectionM5({ savedAnswers, onSaveAnswers }: QuizSectionM5Props) {
  const [submitted, setSubmitted] = useState<boolean>(
    Object.keys(savedAnswers).length === MODULE5_QUIZ.length
  );

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (submitted) return;
    onSaveAnswers({
      ...savedAnswers,
      [questionId]: optionIndex,
    });
  };

  const allAnswered = MODULE5_QUIZ.every((q) => savedAnswers[q.id] !== undefined);
  const correctCount = MODULE5_QUIZ.reduce(
    (acc, q) => acc + (savedAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  const handleSubmit = () => {
    if (!allAnswered) return;
    setSubmitted(true);
  };

  const handleReset = () => {
    onSaveAnswers({});
    setSubmitted(false);
  };

  return (
    <section id="kuis" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>05. Kuis Singkat Modul 5</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Uji Pemahaman Anda (3 Soal)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pastikan Anda memahami prinsip eksekusi stack LIFO, non-Turing-completeness, P2PKH,
              serta aturan BIP 65 &amp; BIP 147 sebelum lanjut ke perhitungan tanda tangan di Modul 6.
            </p>
          </div>

          {submitted && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 shrink-0">
              Skor: <span className="font-mono">{correctCount} / 3</span>
            </div>
          )}
        </div>

        <div className="mt-8 space-y-6">
          {MODULE5_QUIZ.map((q, qIdx) => {
            const selected = savedAnswers[q.id];
            const isCorrect = selected === q.correctIndex;

            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 p-5 sm:p-6"
              >
                <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                  Pertanyaan {qIdx + 1} dari {MODULE5_QUIZ.length}
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">{q.question}</h3>

                <div className="mt-4 space-y-2.5">
                  {q.options.map((option, optIdx) => {
                    const isPicked = selected === optIdx;
                    const isRightAnswer = q.correctIndex === optIdx;

                    let optionStyle =
                      'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70';
                    if (!submitted && isPicked) {
                      optionStyle = 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100 font-medium';
                    } else if (submitted && isRightAnswer) {
                      optionStyle = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100 font-medium';
                    } else if (submitted && isPicked && !isRightAnswer) {
                      optionStyle = 'border-red-500 bg-red-50 dark:bg-red-950/35 text-red-950 dark:text-red-100';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => handleSelectOption(q.id, optIdx)}
                        className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                          submitted ? 'cursor-default' : 'cursor-pointer'
                        } ${optionStyle}`}
                      >
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 pt-0.5 shrink-0">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span className="flex-1">{option}</span>
                        {submitted && isRightAnswer && (
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                            aria-label="Jawaban benar"
                          />
                        )}
                        {submitted && isPicked && !isRightAnswer && (
                          <XCircle
                            className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5"
                            aria-label="Jawaban kurang tepat"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div
                    className={`mt-4 rounded-lg border p-4 text-xs leading-relaxed ${
                      isCorrect
                        ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                        : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
                    }`}
                  >
                    <span className="font-semibold">
                      {isCorrect ? 'Benar — ' : 'Penjelasan — '}
                    </span>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          {!submitted ? (
            <button
              type="button"
              disabled={!allAnswered}
              onClick={handleSubmit}
              className={`rounded-lg px-5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                allAnswered
                  ? 'bg-amber-700 text-white hover:bg-amber-800 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              Periksa Jawaban
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>Ulangi Kuis</span>
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                Siap melanjutkan ke Modul 6 (Tanda Tangan: Sighash, ECDSA &amp; Schnorr)? Ketik{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">&quot;lanjut&quot;</strong> di chat.
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
