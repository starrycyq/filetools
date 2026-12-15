import { useTranslation } from 'react-i18next'
import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { open } from '@tauri-apps/plugin-shell'
import {
  ArrowLeft,
  BookOpen,
  Download,
  Question,
  ShieldCheck,
  CaretDown,
  CaretUp,
  Terminal,
  Globe,
  CheckCircle,
  WarningCircle,
  Info,
  Copy,
  ArrowSquareOut,
} from '@phosphor-icons/react'
import {
  type TutorialCard,
  type InstallCard,
  type FaqItem,
  tutorialsZh,
  tutorialsEn,
  installGuidesZh,
  installGuidesEn,
  faqItemsZh,
  faqItemsEn,
  privacyZh,
  privacyEn,
} from './helpDocsData'

type Category = 'tutorials' | 'install' | 'faq' | 'privacy'

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className="ml-2 p-1 rounded hover:bg-slate-200 transition-colors"
      title={t('helpDocs.copyCommand')}
    >
      {copied ? (
        <CheckCircle size={14} className="text-green-500" />
      ) : (
        <Copy size={14} className="text-slate-400" />
      )}
    </button>
  )
}

function TutorialCardView({ card, isExpanded, onToggle }: { card: TutorialCard; isExpanded: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  const Icon = card.icon

  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
          <Icon size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-slate-800">{card.title}</h3>
            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">{card.category}</span>
          </div>
          <p className="text-sm text-slate-500">{card.description}</p>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <BookOpen size={16} className="text-blue-500" />
                {t('helpDocs.stepsTitle')}
              </h4>
              <ol className="space-y-2 mb-4">
                {card.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              {card.tips && card.tips.length > 0 && (
                <>
                  <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                    <Info size={16} className="text-amber-500" />
                    {t('helpDocs.tipsTitle')}
                  </h4>
                  <ul className="space-y-1">
                    {card.tips.map((tip, i) => (
                      <li key={i} className="text-sm text-slate-500 flex items-start gap-2">
                        <span className="text-amber-500 mt-1">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function InstallCardView({ card, isExpanded, onToggle }: { card: InstallCard; isExpanded: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  const Icon = card.icon

  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center flex-shrink-0">
          <Icon size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800 mb-1">{card.name}</h3>
          <p className="text-sm text-slate-500">{card.description}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {card.platforms.map((p) => (
              <span key={p} className="px-2 py-0.5 bg-green-50 text-green-600 text-xs rounded">
                {p}
              </span>
            ))}
          </div>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <button
                onClick={() => open(card.downloadUrl)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors mb-4"
              >
                <ArrowSquareOut size={16} />
                {t('helpDocs.goDownload')}
              </button>

              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Download size={16} className="text-green-500" />
                {t('helpDocs.installSteps')}
              </h4>
              <ol className="space-y-2 mb-4">
                {card.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <Terminal size={16} className="text-slate-500" />
                {t('helpDocs.verifyInstall')}
              </h4>
              <div className="bg-slate-900 rounded-lg p-3 flex items-center">
                <code className="text-green-400 text-sm font-mono">{card.verifyCommand}</code>
                <CopyButton text={card.verifyCommand} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function FaqCardView({ item, isExpanded, onToggle }: { item: FaqItem; isExpanded: boolean; onToggle: () => void }) {
  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-violet-500 flex items-center justify-center flex-shrink-0">
          <Question size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800">{item.question}</h3>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600 whitespace-pre-line">{item.answer}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default function HelpDocs() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState<Category>('tutorials')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const isEn = i18n.language === 'en'
  const tutorials = useMemo(() => (isEn ? tutorialsEn : tutorialsZh), [isEn])
  const installGuides = useMemo(() => (isEn ? installGuidesEn : installGuidesZh), [isEn])
  const faqItems = useMemo(() => (isEn ? faqItemsEn : faqItemsZh), [isEn])
  const privacy = useMemo(() => (isEn ? privacyEn : privacyZh), [isEn])

  const categories = [
    { id: 'tutorials' as Category, label: t('helpDocs.categories.tutorials'), icon: BookOpen, color: 'blue' },
    { id: 'install' as Category, label: t('helpDocs.categories.install'), icon: Download, color: 'green' },
    { id: 'faq' as Category, label: t('helpDocs.categories.faq'), icon: Question, color: 'purple' },
    { id: 'privacy' as Category, label: t('helpDocs.categories.privacy'), icon: ShieldCheck, color: 'teal' },
  ]

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id)
  }

  const renderContent = () => {
    switch (activeCategory) {
      case 'tutorials':
        return (
          <div className="space-y-3">
            {tutorials.map((card) => (
              <TutorialCardView
                key={card.id}
                card={card}
                isExpanded={expandedId === card.id}
                onToggle={() => toggleExpand(card.id)}
              />
            ))}
          </div>
        )
      case 'install':
        return (
          <div className="space-y-3">
            {installGuides.map((card) => (
              <InstallCardView
                key={card.id}
                card={card}
                isExpanded={expandedId === card.id}
                onToggle={() => toggleExpand(card.id)}
              />
            ))}
          </div>
        )
      case 'faq':
        return (
          <div className="space-y-3">
            {faqItems.map((item) => (
              <FaqCardView
                key={item.id}
                item={item}
                isExpanded={expandedId === item.id}
                onToggle={() => toggleExpand(item.id)}
              />
            ))}
          </div>
        )
      case 'privacy':
        return (
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center">
                  <ShieldCheck size={24} className="text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">{privacy.heading}</h3>
                  <p className="text-sm text-slate-500">{privacy.subtitle}</p>
                </div>
              </div>

              <div className="space-y-4">
                {privacy.highlights.map((item) => {
                  const isPositive = item.tone === 'positive'
                  return (
                    <div key={item.title} className={`flex items-start gap-3 p-4 rounded-lg ${isPositive ? 'bg-green-50' : 'bg-amber-50'}`}>
                      {isPositive ? (
                        <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <WarningCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h4 className={`font-semibold ${isPositive ? 'text-green-800' : 'text-amber-800'}`}>{item.title}</h4>
                        <p className={`text-sm ${isPositive ? 'text-green-700' : 'text-amber-700'}`}>{item.description}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm"
            >
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Globe size={20} className="text-teal-500" />
                {privacy.techTitle}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {privacy.techDescription}
              </p>
            </motion.div>
          </div>
        )
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <header className="px-6 py-6 border-b border-slate-200 bg-white sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft size={20} className="text-slate-600" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{t('helpDocs.title')}</h1>
            <p className="text-sm text-slate-500">{t('helpDocs.subtitle')}</p>
          </div>
        </div>
      </header>

      <main className="px-6 py-8">
        <div className="max-w-5xl mx-auto">
          {/* 分类标签 */}
          <div className="flex flex-wrap gap-2 mb-8">
            {categories.map((cat) => {
              const Icon = cat.icon
              const isActive = activeCategory === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id)
                    setExpandedId(null)
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-slate-800 text-white shadow-lg'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={16} />
                  {cat.label}
                </button>
              )
            })}
          </div>

          {/* 内容区域 */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeCategory}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
