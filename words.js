// The words in each language.
// BUTTON: what Claude's own microphone button is called, [to turn on, to turn off], in every language Claude has (taken from the app, 20.3155).
exports.BUTTON = [
  ['Turn on microphone', 'Turn off microphone'],                    // English
  ['Mikrofon einschalten', 'Mikrofon ausschalten'],                 // German
  ['Activer le microphone', 'Désactiver le microphone'],            // French
  ['Activar micrófono', 'Desactivar micrófono'],                    // Spanish
  ['Attiva microfono', 'Disattiva microfono'],                      // Italian
  ['Ativar microfone', 'Desativar microfone'],                      // Portuguese
  ['Aktifkan mikrofon', 'Nonaktifkan mikrofon'],                    // Indonesian
  ['माइक्रोफ़ोन चालू करें', 'माइक्रोफ़ोन बंद करें'],                             // Hindi
  ['マイクをオンにする', 'マイクをオフにする'],                       // Japanese
  ['마이크 켜기', '마이크 끄기'],                                     // Korean
];
// SHOWN: what stands at the top of the screen, [on, off, no call, and a font where Segoe UI has no letters of its own], in the language Windows is set to; English for any other.
const SHOWN = exports.SHOWN = {
  en: ['CLAUDE MIC ON', 'CLAUDE MIC OFF', 'No Claude call open'],
  de: ['CLAUDE-MIKRO AN', 'CLAUDE-MIKRO AUS', 'Kein Claude-Anruf offen'],
  fr: ['MICRO CLAUDE ACTIVÉ', 'MICRO CLAUDE DÉSACTIVÉ', 'Aucun appel Claude en cours'],
  es: ['MICRÓFONO DE CLAUDE ACTIVADO', 'MICRÓFONO DE CLAUDE DESACTIVADO', 'No hay ninguna llamada de Claude'],
  it: ['MICROFONO CLAUDE ATTIVATO', 'MICROFONO CLAUDE DISATTIVATO', 'Nessuna chiamata Claude aperta'],
  pt: ['MICROFONE DO CLAUDE ATIVADO', 'MICROFONE DO CLAUDE DESATIVADO', 'Nenhuma chamada do Claude aberta'],
  id: ['MIKROFON CLAUDE AKTIF', 'MIKROFON CLAUDE NONAKTIF', 'Tidak ada panggilan Claude'],
  hi: ['Claude का माइक चालू है', 'Claude का माइक बंद है', 'कोई Claude कॉल नहीं चल रही'],
  ja: ['Claudeのマイク オン', 'Claudeのマイク オフ', 'Claudeの通話がありません'],
  ko: ['Claude 마이크 켜짐', 'Claude 마이크 꺼짐', '진행 중인 Claude 통화 없음'],
  nl: ['CLAUDE-MICROFOON AAN', 'CLAUDE-MICROFOON UIT', 'Geen Claude-gesprek open'],
  pl: ['MIKROFON CLAUDE WŁĄCZONY', 'MIKROFON CLAUDE WYŁĄCZONY', 'Brak trwającej rozmowy z Claude'],
  ru: ['МИКРОФОН CLAUDE ВКЛЮЧЁН', 'МИКРОФОН CLAUDE ВЫКЛЮЧЕН', 'Нет активного звонка с Claude'],
  uk: ['МІКРОФОН CLAUDE УВІМКНЕНО', 'МІКРОФОН CLAUDE ВИМКНЕНО', 'Немає активного дзвінка з Claude'],
  tr: ['CLAUDE MİKROFONU AÇIK', 'CLAUDE MİKROFONU KAPALI', 'Açık Claude görüşmesi yok'],
  sv: ['CLAUDE-MIKROFON PÅ', 'CLAUDE-MIKROFON AV', 'Inget Claude-samtal öppet'],
  da: ['CLAUDE-MIKROFON SLÅET TIL', 'CLAUDE-MIKROFON SLÅET FRA', 'Intet Claude-opkald åbent'],
  nb: ['CLAUDE-MIKROFON PÅ', 'CLAUDE-MIKROFON AV', 'Ingen Claude-samtale åpen'],
  fi: ['CLAUDEN MIKROFONI PÄÄLLÄ', 'CLAUDEN MIKROFONI POIS PÄÄLTÄ', 'Ei avointa Claude-puhelua'],
  cs: ['MIKROFON CLAUDE ZAPNUTÝ', 'MIKROFON CLAUDE VYPNUTÝ', 'Žádný hovor s Claude'],
  vi: ['MICRÔ CLAUDE ĐÃ BẬT', 'MICRÔ CLAUDE ĐÃ TẮT', 'Không có cuộc gọi Claude nào'],
  th: ['ไมโครโฟน Claude เปิดอยู่', 'ไมโครโฟน Claude ปิดอยู่', 'ไม่มีสายสนทนากับ Claude'],
  'zh-hans': ['Claude 麦克风已开启', 'Claude 麦克风已关闭', '没有进行中的 Claude 通话', 'Microsoft YaHei UI'],
  'zh-hant': ['Claude 麥克風已開啟', 'Claude 麥克風已關閉', '沒有進行中的 Claude 通話', 'Microsoft JhengHei UI'],
};
// tag: a language as Windows writes it, "de-AT", "zh-TW", "nn-NO"
exports.shown = (tag) => {
  const t = String(tag || '').toLowerCase(), l = t.split('-')[0];
  if (l === 'zh') return SHOWN[/hant|-(tw|hk|mo)\b/.test(t) ? 'zh-hant' : 'zh-hans'];
  return SHOWN[['no', 'nn'].includes(l) ? 'nb' : l] || SHOWN.en;
};
