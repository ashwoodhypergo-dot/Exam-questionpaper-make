const Dict = {
  en: {
    brandSub: 'Offline Question Paper & Multi-Set Designer',
    tabBuilder: 'Question Builder',
    tabPreview: 'A4 Design & Preview',
    tabSets: 'Multi-Set & Export',
    offlineReady: '100% Offline Ready',
    offlineLocal: 'Auto-Saved Locally',
    offlineMode: 'Offline Mode Active',
    bulkPaste: 'Bulk Paste Text',
    addSection: 'Add Section',
    addQuestion: 'Add Question',
    paperSettings: 'Header & Paper Info',
    backupJson: 'Save JSON',
    importJson: 'Load JSON',
    resetSample: 'Reset Sample',
    exportPdf: 'Download PDF',
    exportZip: 'Download All Sets (.ZIP)',
    printVector: 'Print / Save Vector PDF',
  },
  hi: {
    brandSub: 'ऑफ़लाइन प्रश्नपत्र और मल्टी-सेट डिज़ाइनर',
    tabBuilder: 'प्रश्न बनाएँ',
    tabPreview: 'A4 डिज़ाइन और प्रीव्यू',
    tabSets: 'मल्टी-सेट और एक्सपोर्ट',
    offlineReady: '100% ऑफ़लाइन तैयार',
    offlineLocal: 'लोकली ऑटो-सेव्ड',
    offlineMode: 'ऑफ़लाइन मोड चालू',
    bulkPaste: 'बल्क टेक्स्ट पेस्ट',
    addSection: 'नया सेक्शन',
    addQuestion: 'नया प्रश्न',
    paperSettings: 'हेडर और पेपर सेटिंग्स',
    backupJson: 'JSON सेव',
    importJson: 'JSON लोड',
    resetSample: 'सैंपल रीसेट',
    exportPdf: 'PDF डाउनलोड',
    exportZip: 'सभी सेट डाउनलोड (.ZIP)',
    printVector: 'प्रिंट / वेक्टर PDF',
  },
};

let lang = localStorage.getItem('papercraft_lang') === 'hi' ? 'hi' : 'en';
export function getLang() {
  return lang;
}
export function setLang(next) {
  lang = next === 'hi' ? 'hi' : 'en';
  localStorage.setItem('papercraft_lang', lang);
  document.documentElement.lang = lang;
}
export function t(key) {
  return Dict[lang]?.[key] ?? Dict.en[key] ?? key;
}
