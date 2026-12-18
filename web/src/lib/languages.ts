import type { LanguageInfo, Voice } from './types'

export interface LanguageOption extends LanguageInfo {
  native: string
  samples: string[]
}

// Bengali first, English next, then the remaining verified codes.
// All sample sentences are short, original demo text written for this project.
export const LANGUAGES: LanguageOption[] = [
  { code: 'bn', name: 'Bengali', native: 'বাংলা', samples: ['আজ আবহাওয়া সুন্দর। চলো বাইরে ঘুরে আসি।', 'তোমার কথা শুনে আমার ভালো লাগলো।'] },
  { code: 'en', name: 'English', native: 'English', samples: ['Hello! Let your words come alive today.', 'A small idea can become a beautiful story.'] },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', samples: ['आज मौसम बहुत अच्छा है। चलो बाहर घूमते हैं।', 'आपकी बात सुनकर मुझे खुशी हुई।'] },
  { code: 'as', name: 'Assamese', native: 'অসমীয়া', samples: ['আজিৰ বতৰ বহুত ধুনীয়া।', 'আপোনাৰ কথা শুনি ভাল লাগিল।'] },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', samples: ['આજનું હવામાન ખૂબ સુંદર છે.', 'તમારી વાત સાંભળીને આનંદ થયો.'] },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', samples: ['ಇಂದು ಹವಾಮಾನ ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ.', 'ನಿಮ್ಮ ಮಾತು ಕೇಳಿ ಸಂತೋಷವಾಯಿತು.'] },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', samples: ['ഇന്ന് കാലാവസ്ഥ വളരെ മനോഹരമാണ്.', 'നിങ്ങളുടെ സംസാരം കേട്ട് സന്തോഷമായി.'] },
  { code: 'mr', name: 'Marathi', native: 'मराठी', samples: ['आज हवामान खूप छान आहे.', 'तुमचे बोलणे ऐकून आनंद झाला.'] },
  { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', samples: ['ଆଜି ପାଗ ବହୁତ ସୁନ୍ଦର।', 'ତୁମର କଥା ଶୁଣି ଭଲ ଲାଗିଲା।'] },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', samples: ['ਅੱਜ ਮੌਸਮ ਬਹੁਤ ਵਧੀਆ ਹੈ।', 'ਤੁਹਾਡੀ ਗੱਲ ਸੁਣ ਕੇ ਖੁਸ਼ੀ ਹੋਈ।'] },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', samples: ['இன்று வானிலை மிக அழகாக உள்ளது.', 'உங்கள் பேச்சைக் கேட்டு மகிழ்ச்சி.'] },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', samples: ['ఈ రోజు వాతావరణం చాలా అందంగా ఉంది.', 'మీ మాటలు విని సంతోషించాను.'] },
]

// Verified from the official model card (20 built-in personas).
export const BUILT_IN_VOICES: Voice[] = [
  { name: 'Ahana', profile: 'Young female · bright' },
  { name: 'Vaidehi', profile: 'Adult female · calm' },
  { name: 'Malini', profile: 'Mature female · narrator' },
  { name: 'Charvi', profile: 'Young female · upbeat' },
  { name: 'Jahnavi', profile: 'Adult female · warm' },
  { name: 'Anirban', profile: 'Adult male · narrator' },
  { name: 'Nakul', profile: 'Young male · bright' },
  { name: 'Vasant', profile: 'Mature male · narrator' },
  { name: 'Siddhant', profile: 'Adult male · clear' },
  { name: 'Satvik', profile: 'Young male · warm' },
  { name: 'Abhay', profile: 'Adult male · conversational' },
  { name: 'Nivedita', profile: 'Adult female · conversational' },
  { name: 'Ishwari', profile: 'Adult female · natural' },
  { name: 'Ritvik', profile: 'Adult male · natural' },
  { name: 'Vrinda', profile: 'Young female · natural' },
  { name: 'Sreekar', profile: 'Adult male · natural' },
  { name: 'Kayal', profile: 'Adult female · natural' },
  { name: 'Shaunak', profile: 'Young male · natural' },
  { name: 'Akshat', profile: 'Adult male · natural' },
  { name: 'Tanushree', profile: 'Adult female · natural' },
]

// Voices with at least one hour of training audio per language (model card).
export const VOICE_LANGS: Record<string, string[]> = {
  Ahana: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Vaidehi: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Malini: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Charvi: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Jahnavi: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'ta', 'te'],
  Anirban: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Nakul: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Vasant: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'ta', 'te'],
  Siddhant: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Satvik: ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'or', 'pa', 'ta', 'te'],
  Abhay: ['en', 'hi'], Nivedita: ['en', 'hi'], Ishwari: ['hi'], Ritvik: ['hi'],
  Vrinda: ['hi'], Sreekar: ['en', 'hi', 'te'], Kayal: ['en', 'ta'],
  Shaunak: ['en', 'hi'], Akshat: ['en', 'hi'], Tanushree: ['en', 'hi'],
}

// Best-effort inline tags documented by the model card.
export const EXPRESSIVE_TAGS = ['[laughs]', '[sighs]', '[whispers]', '[excited]', '[sad]']

export function coverageNote(voice: string, langs: string[] | undefined): string {
  const codes = langs ?? VOICE_LANGS[voice] ?? []
  return codes.length ? `Best: ${codes.slice(0, 4).map(languageNative).join(' · ')}${codes.length > 4 ? '…' : ''}` : ''
}

export const languageNative = (code: string): string =>
  LANGUAGES.find((item) => item.code === code)?.native ?? code.toUpperCase()

export const languageName = (code: string): string =>
  LANGUAGES.find((item) => item.code === code)?.name ?? code.toUpperCase()
