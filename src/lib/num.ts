/** 表示用の番号の2桁。ブラウザ側からも読むので、カタログ本体を引き込まない小さなモジュールに置く */
export const pad2 = (n: number): string => String(n).padStart(2, "0");
