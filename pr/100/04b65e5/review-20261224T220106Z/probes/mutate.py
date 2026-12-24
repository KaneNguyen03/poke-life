import sys

ROOT = '<scratch>/clone/'
I18N = 'apps/web/src/shared/i18n/i18n.tsx'
BUILDER = 'apps/web/src/features/bowl-builder/BowlBuilderPage.tsx'
HTML = 'apps/web/index.html'
EFFECT = """  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);"""


def edit(path, old, new, count=1):
    p = ROOT + path
    s = open(p).read()
    assert s.count(old) >= 1, (path, old)
    s = s.replace(old, new, count)
    open(p, 'w').write(s)


def m_timeout():
    edit(I18N, EFFECT, """  useLayoutEffect(() => {
    setTimeout(() => {
      document.documentElement.lang = locale;
    }, 0);
  }, [locale]);""")


def m_effect():
    edit(I18N, 'useLayoutEffect,', 'useEffect,')
    edit(I18N, '  useLayoutEffect(() => {', '  useEffect(() => {')


def m_stored_in_effect():
    edit(I18N, 'useLayoutEffect,', 'useEffect,\n  useLayoutEffect,')
    edit(I18N, "() => initialLocale ?? storedLocale() ?? preferredLocale(navigator.languages),",
         "() => initialLocale ?? preferredLocale(navigator.languages),")
    edit(I18N, EFFECT, EFFECT + """

  useEffect(() => {
    const stored = storedLocale();
    if (initialLocale === undefined && stored !== null) setLocaleState(stored);
  }, [initialLocale]);""")


def m_heading_late():
    edit(BUILDER, "  const navigate = useNavigate();\n",
         "  const navigate = useNavigate();\n  const [late, setLate] = useState(false);\n  useEffect(() => {\n    setLate(true);\n  }, []);\n")
    edit(BUILDER, "<h1>{t('bowl.title')}</h1>", "<h1>{late ? t('bowl.title') : 'Build your bowl'}</h1>")
    edit(BUILDER, "import { useReducer } from 'react';", "import { useEffect, useReducer, useState } from 'react';")


def m_constant_vi():
    edit(I18N, 'document.documentElement.lang = locale;', "document.documentElement.lang = 'vi';")


def m_html_vi_effect():
    m_effect()
    edit(HTML, '<html lang="en">', '<html lang="vi">')


def m_raf():
    edit(I18N, EFFECT, """  useLayoutEffect(() => {
    requestAnimationFrame(() => {
      document.documentElement.lang = locale;
    });
  }, [locale]);""")


def m_no_lang():
    edit(I18N, EFFECT + '\n', '')
    edit(I18N, '  useLayoutEffect,\n', '')


def m_browser_lang():
    edit(I18N, 'document.documentElement.lang = locale;',
         'document.documentElement.lang = preferredLocale(navigator.languages);')


def m_deps_empty():
    edit(I18N, "  }, [locale]);", "  }, []);")


MUTANTS = {
    'deps-empty': m_deps_empty,
    'timeout': m_timeout,
    'effect': m_effect,
    'stored-in-effect': m_stored_in_effect,
    'heading-late': m_heading_late,
    'constant-vi': m_constant_vi,
    'html-vi-effect': m_html_vi_effect,
    'raf': m_raf,
    'no-lang': m_no_lang,
    'browser-lang': m_browser_lang,
}

if __name__ == '__main__':
    MUTANTS[sys.argv[1]]()
    print('applied', sys.argv[1])
