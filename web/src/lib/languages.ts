import type { LanguageInfo, Voice } from './types'

export interface LanguageOption extends LanguageInfo {
  samples: string[]
}

// Bengali first, English next, then the remaining verified codes.
// The interface is English-only: names and sample text are all in English.
export const LANGUAGES: LanguageOption[] = [
  { code: 'bn', name: 'Bengali', samples: ['The weather is beautiful today. Shall we go for a walk?', 'I was glad to hear from you.'] },
  { code: 'en', name: 'English', samples: ['Hello! Let your words come alive today.', 'A small idea can become a beautiful story.'] },
  { code: 'hi', name: 'Hindi', samples: ['The market is busy this evening. Let us finish our shopping soon.', 'Thank you for your kind message.'] },
  { code: 'as', name: 'Assamese', samples: ['The morning light is lovely today.', 'I enjoyed our conversation yesterday.'] },
  { code: 'gu', name: 'Gujarati', samples: ['The train arrives at six in the evening.', 'Your letter made me smile.'] },
  { code: 'kn', name: 'Kannada', samples: ['The garden looks lovely after the rain.', 'I will call you tomorrow morning.'] },
  { code: 'ml', name: 'Malayalam', samples: ['The sea is calm this morning.', 'We should plan the trip soon.'] },
  { code: 'mr', name: 'Marathi', samples: ['The festival starts next week.', 'Please send me the details.'] },
  { code: 'or', name: 'Odia', samples: ['The flowers bloom after the rain.', 'I will meet you at the library.'] },
  { code: 'pa', name: 'Punjabi', samples: ['The road is quiet early in the morning.', 'Let us meet over tea.'] },
  { code: 'ta', name: 'Tamil', samples: ['The book was very interesting.', 'I will write to you soon.'] },
  { code: 'te', name: 'Telugu', samples: ['The sky looks clear tonight.', 'Thank you for coming.'] },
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
  return codes.length ? `Best: ${codes.slice(0, 4).map(languageName).join(' · ')}${codes.length > 4 ? '…' : ''}` : ''
}

export const languageName = (code: string): string =>
  LANGUAGES.find((item) => item.code === code)?.name ?? code.toUpperCase()
