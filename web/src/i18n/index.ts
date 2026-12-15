import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import zh from './zh.json'
import en from './en.json'

const STORAGE_KEY = 'filetools_lang'

function detectInitialLang(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch {
    // ignore
  }
  // 跟随系统语言
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'zh'
  return nav.startsWith('zh') ? 'zh' : 'en'
}

const initialLang = detectInitialLang()

i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: zh },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: 'zh',
  interpolation: { escapeValue: false },
})

// 首屏同步 <html lang>（init 阶段不会触发 languageChanged）
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLang === 'en' ? 'en' : 'zh-CN'
}

// 持久化语言选择
i18n.on('languageChanged', (lng) => {
  try {
    localStorage.setItem(STORAGE_KEY, lng)
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng === 'en' ? 'en' : 'zh-CN'
  }
})

export default i18n
