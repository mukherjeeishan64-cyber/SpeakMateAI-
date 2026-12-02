import {ExplainLanguage} from './speakmateTypes.ts';

export interface LanguageMeta {
  id: ExplainLanguage;
  name: string;
  nativeLabel: string;
  speechLang: string;
  quickPrompts: {label: string; nativeText: string}[];
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {
    id: 'BENGALI',
    name: 'Bengali',
    nativeLabel: 'বাংলা (Bengali)',
    speechLang: 'bn-IN',
    quickPrompts: [
      {label: 'সাহায্য চাওয়া', nativeText: 'আপনি কি আমাকে একটু সাহায্য করতে পারবেন?'},
      {label: 'পরিচয় দেওয়া', nativeText: 'আমার নাম আরিফ, আমি ঢাকায় থাকি এবং ইংরেজি শিখছি।'},
      {label: 'অফিসে কথা', nativeText: 'আমি কাল অফিসে একটু দেরিতে আসব।'},
      {label: 'দাম জিজ্ঞাসা', nativeText: 'এটার দাম কত এবং একটু কমানো যাবে কি?'},
    ],
  },
  {
    id: 'HINDI',
    name: 'Hindi',
    nativeLabel: 'हिन्दी (Hindi)',
    speechLang: 'hi-IN',
    quickPrompts: [
      {label: 'मदद माँगना', nativeText: 'क्या आप मेरी थोड़ी मदद कर सकते हैं?'},
      {label: 'परिचय देना', nativeText: 'मेरा नाम राहुल है, मैं दिल्ली से हूँ और अंग्रेज़ी सीख रहा हूँ।'},
      {label: 'ऑफिस में बात', nativeText: 'मैं कल सुबह मीटिंग के लिए समय पर पहुँच जाऊँगा।'},
      {label: 'दाम पूछना', nativeText: 'इसकी कीमत क्या है? क्या थोड़ा कम हो सकता है?'},
    ],
  },
  {
    id: 'ENGLISH',
    name: 'English',
    nativeLabel: 'English (Simple)',
    speechLang: 'en-US',
    quickPrompts: [
      {label: 'Ask politely', nativeText: 'I want to ask someone nicely for directions to the station.'},
      {label: 'Job intro', nativeText: 'How do I introduce myself confidently in a job interview?'},
      {label: 'Small talk', nativeText: 'How do I start a friendly conversation with a coworker?'},
      {label: 'Delay excuse', nativeText: 'How can I politely tell my manager I will be 15 minutes late?'},
    ],
  },
  {
    id: 'URDU',
    name: 'Urdu',
    nativeLabel: 'اردو (Urdu)',
    speechLang: 'ur-PK',
    quickPrompts: [
      {label: 'Madad mangna', nativeText: 'Kya aap meri thori madad kar sakte hain?'},
      {label: 'Taaruf', nativeText: 'Mera naam Ali hai aur main English bolna seekh raha hoon.'},
    ],
  },
  {
    id: 'MARATHI',
    name: 'Marathi',
    nativeLabel: 'मराठी (Marathi)',
    speechLang: 'mr-IN',
    quickPrompts: [
      {label: 'मदत मागणे', nativeText: 'तुम्ही मला थोडी मदत करू शकता का?'},
      {label: 'ओळख', nativeText: 'माझे नाव रोहन आहे आणि मी इंग्रजी बोलायला शिकत आहे.'},
    ],
  },
  {
    id: 'TAMIL',
    name: 'Tamil',
    nativeLabel: 'தமிழ் (Tamil)',
    speechLang: 'ta-IN',
    quickPrompts: [
      {label: 'உதவி கேட்க', nativeText: 'நீங்கள் எனக்கு சிறிது உதவி செய்ய முடியுமா?'},
      {label: 'அறிமுகம்', nativeText: 'என் பெயர் அருண், நான் ஆங்கிலம் பேச கற்றுக்கொண்டிருக்கிறேன்.'},
    ],
  },
  {
    id: 'TELUGU',
    name: 'Telugu',
    nativeLabel: 'తెలుగు (Telugu)',
    speechLang: 'te-IN',
    quickPrompts: [
      {label: 'సహాయం', nativeText: 'మీరు నాకు కొంచెం సహాయం చేయగలరా?'},
      {label: 'పరిచయం', nativeText: 'నా పేరు కిరణ్, నేను ఇంగ్లీష్ మాట్లాడటం నేర్చుకుంటున్నాను.'},
    ],
  },
  {
    id: 'GUJARATI',
    name: 'Gujarati',
    nativeLabel: 'ગુજરાતી (Gujarati)',
    speechLang: 'gu-IN',
    quickPrompts: [
      {label: 'મદદ માટે', nativeText: 'શું તમે મને થોડી મદદ કરી શકો છો?'},
      {label: 'પરિચય', nativeText: 'મારું નામ રાજ છે અને હું અંગ્રેજી બોલતા શીખી રહ્યો છું.'},
    ],
  },
  {
    id: 'PUNJABI',
    name: 'Punjabi',
    nativeLabel: 'ਪੰਜਾਬੀ (Punjabi)',
    speechLang: 'pa-IN',
    quickPrompts: [
      {label: 'ਮਦਦ ਮੰਗਣਾ', nativeText: 'ਕੀ ਤੁਸੀਂ ਮੇਰੀ ਥੋੜ੍ਹੀ ਮਦਦ ਕਰ ਸਕਦੇ ਹੋ?'},
      {label: 'ਜਾਣ-ਪਛਾਣ', nativeText: 'ਮੇਰਾ ਨਾਮ ਅਮਨ ਹੈ ਅਤੇ ਮੈਂ ਅੰਗਰੇਜ਼ੀ ਬੋਲਣਾ ਸਿੱਖ ਰਿਹਾ ਹਾਂ।'},
    ],
  },
  {
    id: 'NEPALI',
    name: 'Nepali',
    nativeLabel: 'नेपाली (Nepali)',
    speechLang: 'ne-NP',
    quickPrompts: [
      {label: 'सहयोग माग्न', nativeText: 'के तपाईं मलाई थोरै मद्दत गर्न सक्नुहुन्छ?'},
      {label: 'परिचय दिन', nativeText: 'मेरो नाम सुमन हो र म अंग्रेजी बोल्न सिक्दै छु।'},
    ],
  },
  {
    id: 'ARABIC',
    name: 'Arabic',
    nativeLabel: 'العربية (Arabic)',
    speechLang: 'ar-SA',
    quickPrompts: [
      {label: 'طلب المساعدة', nativeText: 'هل يمكنك مساعدتي من فضلك؟'},
      {label: 'التعريف بالنفس', nativeText: 'اسمي عمر وأنا أتعلم التحدث باللغة الإنجليزية.'},
    ],
  },
  {
    id: 'INDONESIAN',
    name: 'Indonesian',
    nativeLabel: 'Bahasa Indonesia',
    speechLang: 'id-ID',
    quickPrompts: [
      {label: 'Minta bantuan', nativeText: 'Bisakah Anda membantu saya sebentar?'},
      {label: 'Perkenalan', nativeText: 'Nama saya Budi, saya sedang belajar berbicara bahasa Inggris.'},
    ],
  },
  {
    id: 'SPANISH',
    name: 'Spanish',
    nativeLabel: 'Español (Spanish)',
    speechLang: 'es-ES',
    quickPrompts: [
      {label: 'Pedir ayuda', nativeText: '¿Podrías ayudarme un momento, por favor?'},
      {label: 'Presentación', nativeText: 'Me llamo Carlos y estoy aprendiendo a hablar inglés.'},
    ],
  },
  {
    id: 'FRENCH',
    name: 'French',
    nativeLabel: 'Français (French)',
    speechLang: 'fr-FR',
    quickPrompts: [
      {label: 'Demander de l’aide', nativeText: 'Pouvez-vous m’aider s’il vous plaît ?'},
      {label: 'Se présenter', nativeText: 'Je m’appelle Claire et j’apprends à parler anglais.'},
    ],
  },
];

export const ALL_EXPLAIN_LANGUAGES: ExplainLanguage[] = SUPPORTED_LANGUAGES.map((l) => l.id);

export function getLanguageMeta(lang: string | undefined): LanguageMeta {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.id === lang) ||
    SUPPORTED_LANGUAGES.find((l) => l.id === 'ENGLISH')!
  );
}
